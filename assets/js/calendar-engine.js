/**
 * calendar-engine.js — Calendario estilo Notion para planificación de asambleas
 * Funciones puras (sin UI) para renderizado, sincronía con Firestore, y sync con planificacion.html
 *
 * Arquitectura:
 * - Lee: asambleas/{fecha} (origen de verdad = planificacion.html)
 * - Escribe: planificacion_sugerencias/{fecha} (borrador/temas futuros)
 * - UI: Grid mensual + modal día + notificaciones en planificación
 */

import { db, fsTS } from './firebase-init.js';
import { collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, query, where, orderBy, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const MESES_ESP = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
export const DIAS_SEMANA = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];

/* ═══════════════════════════════════════════════════════════════
   1. UTILIDADES DE FECHA
   ═══════════════════════════════════════════════════════════════ */

export function getLimaDateStr(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(date);
}

export function parseFecha(fechaStr) {
  const [y, m, d] = fechaStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatFechaLima(fechaStr) {
  const date = parseFecha(fechaStr);
  return date.toLocaleDateString('es-ES', {
    timeZone: 'America/Lima',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

export function getMonthKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric', month: '2-digit'
  }).format(date);
}

export function addMonths(monthKey, delta) {
  const [y, m] = monthKey.split('-').map(Number);
  let newMonth = m + delta;
  let newYear = y;
  while (newMonth > 12) { newMonth -= 12; newYear++; }
  while (newMonth < 1) { newMonth += 12; newYear--; }
  return `${newYear}-${String(newMonth).padStart(2, '0')}`;
}

/* ═══════════════════════════════════════════════════════════════
   2. GENERACIÓN DE GRID MENSUAL (Datos puros para UI)
   ═══════════════════════════════════════════════════════════════ */

/**
 * Genera estructura de semanas para un mes
 * @param {string} monthKey - 'YYYY-MM' en zona Lima
 * @returns {Object} { monthKey, monthLabel, weeks: Array<{days: Array<DayObject>}> }
 */
export function generateMonthGrid(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);

  // Primer día del mes en UTC (medianoche)
  const firstDay = new Date(Date.UTC(year, month - 1, 1));
  const lastDay = new Date(Date.UTC(year, month, 0));

  // Día de semana del primer día (0=Dom...6=Sáb) en zona Lima
  const firstDayOfWeek = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Lima',
    weekday: 'short'
  }).format(firstDay);
  const dayMap = { 'Sun': 0, 'Mon': 1, 'Tue': 2, 'Wed': 3, 'Thu': 4, 'Fri': 5, 'Sat': 6 };
  const startOffset = dayMap[firstDayOfWeek];

  const daysInMonth = lastDay.getUTCDate();
  const totalCells = startOffset + daysInMonth;
  const weeksCount = Math.ceil(totalCells / 7);

  const weeks = [];
  let dayNum = 1;

  for (let w = 0; w < weeksCount; w++) {
    const week = { days: [] };
    for (let d = 0; d < 7; d++) {
      const cellIndex = w * 7 + d;
      if (cellIndex < startOffset || dayNum > daysInMonth) {
        week.days.push({ empty: true, date: null, day: null });
      } else {
        const dateStr = `${monthKey}-${String(dayNum).padStart(2, '0')}`;
        week.days.push({
          empty: false,
          date: dateStr,
          day: dayNum,
          isToday: dateStr === getLimaDateStr(),
          isPast: dateStr < getLimaDateStr(),
          isFuture: dateStr > getLimaDateStr()
        });
        dayNum++;
      }
    }
    weeks.push(week);
  }

  return {
    monthKey,
    monthLabel: `${MESES_ESP[month - 1]} ${year}`,
    weeks,
    daysInMonth,
    firstDayOfWeek: startOffset
  };
}

/* ═══════════════════════════════════════════════════════════════
   3. SUGERENCIAS — CRUD + LISTENERS (Firestore)
   ═══════════════════════════════════════════════════════════════ */

const SUGGESTIONS_COLLECTION = 'planificacion_sugerencias';

/**
 * Estructura de documento en planificacion_sugerencias/{fecha}:
 * {
 *   fecha: '2026-05-15',
 *   temas: ['Tema 1', 'Tema 2'],
 *   notas: 'Notas adicionales',
 *   creadaPor: 'authUid',
 *   creadaEn: serverTimestamp(),
 *   actualizadaEn: serverTimestamp(),
 *   estado: 'sugerida' | 'confirmada' | 'archivada'
 * }
 */

/**
 * Guarda o actualiza sugerencia para una fecha
 */
export async function saveSuggestion(fecha, { temas = [], notas = '', estado = 'sugerida' } = {}) {
  const ref = doc(db, SUGGESTIONS_COLLECTION, fecha);
  const existing = await getDoc(ref);

  const data = {
    fecha,
    temas,
    notas,
    estado,
    actualizadaEn: fsTS()
  };

  if (!existing.exists()) {
    data.creadaPor = (await import('./firebase-init.js')).auth.currentUser?.uid || 'unknown';
    data.creadaEn = fsTS();
    await setDoc(ref, data);
  } else {
    await updateDoc(ref, data);
  }

  return { fecha, ...data };
}

/**
 * Elimina sugerencia de una fecha
 */
export async function deleteSuggestion(fecha) {
  await deleteDoc(doc(db, SUGGESTIONS_COLLECTION, fecha));
  return { fecha, deleted: true };
}

/**
 * Obtiene sugerencia de una fecha específica
 */
export async function getSuggestion(fecha) {
  const snap = await getDoc(doc(db, SUGGESTIONS_COLLECTION, fecha));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

/**
 * Obtiene todas las sugerencias de un mes (para pintar dots en calendario)
 */
export async function getSuggestionsForMonth(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const startDate = `${monthKey}-01`;
  const endDate = `${monthKey}-${new Date(Date.UTC(year, month, 0)).getUTCDate()}`;

  const q = query(
    collection(db, SUGGESTIONS_COLLECTION),
    where('fecha', '>=', startDate),
    where('fecha', '<=', endDate),
    orderBy('fecha')
  );

  const snap = await getDocs(q);
  const suggestions = {};
  snap.forEach(doc => {
    const data = doc.data();
    suggestions[data.fecha] = { id: doc.id, ...data };
  });
  return suggestions;
}

/**
 * Listener en tiempo real para sugerencias de un mes
 * @returns {Function} unsubscribe
 */
export function onSuggestionsMonth(monthKey, callback) {
  const [year, month] = monthKey.split('-').map(Number);
  const startDate = `${monthKey}-01`;
  const endDate = `${monthKey}-${new Date(Date.UTC(year, month, 0)).getUTCDate()}`;

  const q = query(
    collection(db, SUGGESTIONS_COLLECTION),
    where('fecha', '>=', startDate),
    where('fecha', '<=', endDate),
    orderBy('fecha')
  );

  return onSnapshot(q, (snap) => {
    const suggestions = {};
    snap.forEach(doc => {
      const data = doc.data();
      suggestions[data.fecha] = { id: doc.id, ...data };
    });
    callback(suggestions);
  });
}

/* ═══════════════════════════════════════════════════════════════
   4. SINCRONÍA CON ASAMBLEAS (Planificación = origen de verdad)
   ══════════════════════════════════════════════════════════════ */

/**
 * Obtiene asambleas confirmadas de un mes (hayAsamblea = true)
 */
export async function getAssembliesForMonth(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const startDate = `${monthKey}-01`;
  const endDate = `${monthKey}-${new Date(Date.UTC(year, month, 0)).getUTCDate()}`;

  const q = query(
    collection(db, 'asambleas'),
    where('fecha', '>=', startDate),
    where('fecha', '<=', endDate),
    where('hayAsamblea', '==', true),
    orderBy('fecha')
  );

  const snap = await getDocs(q);
  const assemblies = {};
  snap.forEach(doc => {
    const data = doc.data();
    assemblies[data.fecha] = { id: doc.id, ...data };
  });
  return assemblies;
}

/**
 * Listener en tiempo real para asambleas de un mes
 */
export function onAssembliesMonth(monthKey, callback) {
  const [year, month] = monthKey.split('-').map(Number);
  const startDate = `${monthKey}-01`;
  const endDate = `${monthKey}-${new Date(Date.UTC(year, month, 0)).getUTCDate()}`;

  const q = query(
    collection(db, 'asambleas'),
    where('fecha', '>=', startDate),
    where('fecha', '<=', endDate),
    where('hayAsamblea', '==', true),
    orderBy('fecha')
  );

  return onSnapshot(q, (snap) => {
    const assemblies = {};
    snap.forEach(doc => {
      const data = doc.data();
      assemblies[data.fecha] = { id: doc.id, ...data };
    });
    callback(assemblies);
  });
}

/* ═══════════════════════════════════════════════════════════════
   5. MERGE: Sugerencias + Asambleas = Vista unificada del calendario
   ═══════════════════════════════════════════════════════════════ */

/**
 * Combina sugerencias + asambleas para renderizado del grid
 * @returns {Object} { days: Map<fecha, DayInfo> }
 */
export function mergeCalendarData(suggestions, assemblies) {
  const days = new Map();
  const allDates = new Set([...Object.keys(suggestions), ...Object.keys(assemblies)]);

  for (const fecha of allDates) {
    const sug = suggestions[fecha];
    const asm = assemblies[fecha];

    let tipo = 'libre';
    let color = null;
    let label = '';
    let detalle = null;

    if (asm) {
      tipo = 'confirmada';
      color = '#2dba6f'; // verde ok
      label = asm.tema?.titulo || 'Asamblea';
      detalle = {
        tipo: 'asamblea',
        tema: asm.tema?.titulo,
        categoria: asm.tema?.categoria,
        hora: asm.horaInicio,
        ponentes: asm.ponentes,
        esquema: asm.esquema
      };
    } else if (sug) {
      if (sug.estado === 'confirmada') {
        tipo = 'sugerida_confirmada';
        color = '#F5C518'; // amarillo
      } else if (sug.estado === 'archivada') {
        tipo = 'archivada';
        color = '#8d8478'; // gris
      } else {
        tipo = 'sugerida';
        color = '#C4703A'; // naranja
      }
      label = sug.temas?.join(', ') || 'Sugerencia';
      detalle = {
        tipo: 'sugerencia',
        temas: sug.temas,
        notas: sug.notas,
        estado: sug.estado,
        creadaPor: sug.creadaPor
      };
    }

    days.set(fecha, { fecha, tipo, color, label, detalle, isPast: fecha < getLimaDateStr() });
  }

  return { days };
}

/* ═══════════════════════════════════════════════════════════════
   6. NOTIFICACIONES PARA PLANIFICACIÓN.HTML
   ══════════════════════════════════════════════════════════════ */

/**
 * Verifica si una fecha tiene sugerencias pendientes al cargar planificacion.html
 * @returns {Object|null} { fecha, temas, mensaje } o null
 */
export async function getPlanificacionNotification(fecha) {
  const sug = await getSuggestion(fecha);
  if (!sug || sug.estado === 'archivada') return null;

  return {
    fecha,
    temas: sug.temas || [],
    notas: sug.notas,
    estado: sug.estado,
    mensaje: sug.temas?.length
      ? `💡 Esta fecha tiene ${sug.temas.length} tema(s) sugerido(s) en el calendario: "${sug.temas.join(', ')}"`
      : '💡 Esta fecha tiene una sugerencia en el calendario'
  };
}

/**
 * Marca sugerencia como "usada en planificación" (cambia estado a confirmada)
 */
export async function markSuggestionUsedInPlanificacion(fecha) {
  return updateDoc(doc(db, SUGGESTIONS_COLLECTION, fecha), {
    estado: 'confirmada',
    actualizadaEn: fsTS(),
    usadaEnPlanificacion: true,
    usadaEnPlanificacionEn: fsTS()
  });
}

/* ═══════════════════════════════════════════════════════════════
   7. PIPELINE COMPLETO PARA UI (Calendar View)
   ═══════════════════════════════════════════════════════════════ */

/**
 * Carga todo lo necesario para renderizar un mes en el calendario
 * @returns {Object} { grid, mergedData, suggestions, assemblies }
 */
export async function loadCalendarMonth(monthKey) {
  const [grid, suggestions, assemblies] = await Promise.all([
    Promise.resolve(generateMonthGrid(monthKey)),
    getSuggestionsForMonth(monthKey),
    getAssembliesForMonth(monthKey)
  ]);

  const mergedData = mergeCalendarData(suggestions, assemblies);

  return { grid, mergedData, suggestions, assemblies };
}

/**
 * Configura listeners en tiempo real para un mes
 * @returns {Function} cleanup function para remover listeners
 */
export function setupCalendarListeners(monthKey, onUpdate) {
  const unsubSuggestions = onSuggestionsMonth(monthKey, (suggestions) => {
    // Re-obtener asambleas y mergear
    getAssembliesForMonth(monthKey).then(assemblies => {
      const mergedData = mergeCalendarData(suggestions, assemblies);
      onUpdate({ suggestions, assemblies, mergedData });
    });
  });

  const unsubAssemblies = onAssembliesMonth(monthKey, (assemblies) => {
    getSuggestionsForMonth(monthKey).then(suggestions => {
      const mergedData = mergeCalendarData(suggestions, assemblies);
      onUpdate({ suggestions, assemblies, mergedData });
    });
  });

  return () => {
    unsubSuggestions();
    unsubAssemblies();
  };
}

/* ═══════════════════════════════════════════════════════════════
   8. EXPORTACIONES PARA UI (Helpers de renderizado)
   ═══════════════════════════════════════════════════════════════ */

/**
 * Genera HTML de un día para el grid (para usar en template)
 */
export function renderDayCell(day, mergedDays) {
  if (day.empty) return '<div class="cal-day empty"></div>';

  const info = mergedDays.days.get(day.date);
  const todayClass = day.isToday ? ' today' : '';
  const pastClass = day.isPast ? ' past' : '';
  const futureClass = day.isFuture ? ' future' : '';

  let dotHtml = '';
  if (info) {
    const dotColor = info.color || '#8d8478';
    const tipoIcon = info.tipo === 'confirmada' ? '✅' :
                     info.tipo === 'sugerida' ? '💡' :
                     info.tipo === 'sugerida_confirmada' ? '✨' : '📌';
    dotHtml = `<span class="cal-dot" style="background:${dotColor}" title="${info.label}">${tipoIcon}</span>`;
  }

  return `
    <div class="cal-day${todayClass}${pastClass}${futureClass}" data-fecha="${day.date}">
      <span class="cal-day-number">${day.day}</span>
      ${dotHtml}
    </div>
  `;
}

/**
 * Genera contenido del modal al hacer click en un día
 */
export function renderDayModal(fecha, mergedDays) {
  const info = mergedDays.days.get(fecha);
  if (!info) {
    return {
      title: formatFechaLima(fecha),
      content: '<p class="cal-modal-empty">Sin actividades programadas</p>',
      actions: [
        { label: '+ Agregar sugerencia', action: 'add-suggestion', primary: true },
        { label: 'Ver en Planificación', action: 'open-planificacion', primary: false }
      ]
    };
  }

  const isPast = info.isPast;
  const tipoLabels = {
    confirmada: '✅ Asamblea confirmada',
    sugerida: '💡 Sugerencia pendiente',
    sugerida_confirmada: '✨ Sugerencia confirmada',
    archivada: '📦 Sugerencia archivada'
  };

  let content = `<div class="cal-modal-header">
    <span class="cal-modal-tipo" style="color:${info.color}">${tipoLabels[info.tipo] || info.tipo}</span>
    <span class="cal-modal-fecha">${formatFechaLima(fecha)}</span>
  </div>`;

  if (info.tipo === 'confirmada' && info.detalle) {
    const d = info.detalle;
    content += `
      <div class="cal-modal-detalle">
        ${d.tema ? `<div><strong>Tema:</strong> ${d.tema}</div>` : ''}
        ${d.categoria ? `<div><strong>Categoría:</strong> ${d.categoria}</div>` : ''}
        ${d.hora ? `<div><strong>Hora:</strong> ${d.hora}</div>` : ''}
        ${d.ponentes ? `<div><strong>Ponentes:</strong> ${Array.isArray(d.ponentes) ? d.ponentes.join(', ') : d.ponentes}</div>` : ''}
      </div>
    `;
  } else if (info.detalle) {
    const d = info.detalle;
    content += `
      <div class="cal-modal-detalle">
        ${d.temas?.length ? `<div><strong>Temas:</strong><ul>${d.temas.map(t => `<li>${t}</li>`).join('')}</ul></div>` : ''}
        ${d.notas ? `<div><strong>Notas:</strong> ${d.notas}</div>` : ''}
        ${d.estado ? `<div><strong>Estado:</strong> ${d.estado}</div>` : ''}
      </div>
    `;
  }

  const actions = [];
  if (!isPast) {
    if (info.tipo === 'sugerida') {
      actions.push({ label: '✅ Confirmar en Planificación', action: 'confirm-in-planificacion', primary: true });
      actions.push({ label: '✏️ Editar sugerencia', action: 'edit-suggestion', primary: false });
      actions.push({ label: '🗑️ Archivar', action: 'archive-suggestion', primary: false });
    } else if (info.tipo === 'confirmada') {
      actions.push({ label: '📝 Ver/Editar en Planificación', action: 'open-planificacion', primary: true });
    } else {
      actions.push({ label: '+ Agregar sugerencia', action: 'add-suggestion', primary: true });
    }
  } else {
    actions.push({ label: '📖 Solo lectura (fecha pasada)', action: null, primary: false, disabled: true });
  }

  return { title: info.label || formatFechaLima(fecha), content, actions };
}

/* ═══════════════════════════════════════════════════════════════
   9. HOOK PARA PLANIFICACIÓN.HTML (Integración simple)
   ═══════════════════════════════════════════════════════════════ */

/**
 * Función para llamar desde planificacion.html al cargar un sábado
 * Muestra notificación si hay sugerencias
 */
export async function checkAndShowPlanificacionNotification(fecha, showToast) {
  const notification = await getPlanificacionNotification(fecha);
  if (notification && showToast) {
    showToast(notification.mensaje, 'info');
  }
  return notification;
}

/**
 * Función para llamar desde planificacion.html al guardar
 * Marca sugerencias como usadas
 */
export async function markSuggestionsUsedOnSave(fecha) {
  const notification = await getPlanificacionNotification(fecha);
  if (notification) {
    await markSuggestionUsedInPlanificacion(fecha);
  }
}