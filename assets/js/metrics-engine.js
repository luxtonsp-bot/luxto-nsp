/**
 * metrics-engine.js — Núcleo de datos para Dashboard Métricas
 * Funciones puras (sin UI) para ETL, cálculos, clusters, predicciones y snapshot anual
 * Compatible con arquitectura de ciclo anual: asistencia/{anio}/... + historico/{anio}/metricas_dashboard
 */

import {
  getAnnualEvaluationAssemblies
} from './attendance-scoring.js';

import {
  calculateMembershipDuration,
  getTenureMilestones
} from './member-tenure.js';

  // Helper: resolver UID a memberId usando uid_map
async function resolveUidToMemberId(db, uid, firestoreApi) {
    if (!uid) return uid;
    try {
      const snap = await firestoreApi.getDoc(firestoreApi.doc(db, 'uid_map', uid));
      if (snap.exists() && snap.data().memberId) {
        return snap.data().memberId;
      }
    } catch (e) {
      console.warn('resolveUidToMemberId error:', e.message);
    }
    // Fallback: uid legacy (Auth UID como document ID)
    return uid;
  }

const TOLERANCIA_TARDANZA_MIN = 10;
const MESES_ESP = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];

async function readMetricsSnapshot(path, read) {
  try {
    return await read();
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`No se pudo leer ${path} en Firestore: ${detail}`, { cause: error });
  }
}

/* ═══════════════════════════════════════════════════════════════
   1. ETL — EXTRACCIÓN Y NORMALIZACIÓN DE DATOS
   ═══════════════════════════════════════════════════════════════ */

/**
 * Carga todos los datos necesarios para métricas de un año dado
 * @param {Object} params
 * @param {Object} params.db - Modular Firestore instance
 * @param {Object} params.firestoreApi - Modular Firestore operations
 * @param {number} params.year - Año a procesar (ej. 2026)
 * @param {string} params.asOfDate - Fecha corte ISO (ej. '2026-06-15'), default hoy Lima
 * @returns {Promise<Object>} { members, assemblies, attendanceMap, kahootHistory, rankingGlobal }
 */
/**
 * Carga todos los datos necesarios para métricas de un año dado
 * OPTIMIZADO: Queries en paralelo + batch de asistencia
 */
export async function loadMetricsData({ db, firestoreApi, year, asOfDate = getLimaDateStr() }) {
  const yearStr = String(year);
  const todayStr = asOfDate;
  const { collection, getDocs, query, where } = firestoreApi;

  // 1-5. Queries en PARALELO (miembros, asambleas, kahoot, rankingGlobal)
  const [membersSnap, assembliesSnap, kahootSnap, rankingSnap] = await Promise.all([
    readMetricsSnapshot('members', () => getDocs(collection(db, 'members'))),

    // 2. Asambleas del año (hasta hoy)
    readMetricsSnapshot(`asambleas (${yearStr})`, () => getDocs(query(
      collection(db, 'asambleas'),
      where('fecha', '>=', `${yearStr}-01-01`),
      where('fecha', '<=', todayStr)
    ))),

    // 4. Histórico KAHOOT del año
    readMetricsSnapshot(`historico/${yearStr}/asambleas_kahoot`, () => getDocs(
      collection(db, 'historico', yearStr, 'asambleas_kahoot')
    )),

    // 5. Ranking Global (acumulado histórico, no se resetea)
    readMetricsSnapshot('rankingGlobal', () => getDocs(collection(db, 'rankingGlobal')))
  ]);

  const assemblies = getMetricsAssemblies(assembliesSnap);
  const attendanceSnapshots = new Map();

  try {
    const snapshotEntries = await Promise.all(assemblies.map(async (assembly) => {
      const attendanceYear = assembly.fecha.slice(0, 4);
      const path = `asistencia/${attendanceYear}/${assembly.fecha}`;
      const snapshot = await readMetricsSnapshot(path, () => getDocs(
        collection(db, 'asistencia', attendanceYear, assembly.fecha)
      ));
      return [assembly.fecha, snapshot];
    }));

    snapshotEntries.forEach(([fecha, snapshot]) => attendanceSnapshots.set(fecha, snapshot));
  } catch (error) {
    console.error('Error cargando asistencia:', error);
    throw new Error('No se pudieron cargar los registros de asistencia.', { cause: error });
  }

  return buildMetricsData({
    db,
    firestoreApi,
    yearStr,
    asOfDate: todayStr,
    membersSnap,
    assembliesSnap,
    kahootSnap,
    rankingSnap,
    attendanceSnapshots
  });
}

function getMetricsAssemblies(snapshot) {
  const assemblies = [];
  snapshot.forEach(doc => {
    const data = doc.data();
    if (data.hayAsamblea) {
      assemblies.push({ ...data, fecha: data.fecha || doc.id });
    }
  });
  return assemblies.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

async function buildMetricsData({
  db,
  firestoreApi,
  yearStr,
  asOfDate,
  membersSnap,
  assembliesSnap,
  kahootSnap,
  rankingSnap,
  attendanceSnapshots,
  resolvedUidCache = new Map()
}) {
  const members = [];
  const memberIdByUid = new Map();
  membersSnap.forEach(doc => {
    const data = doc.data();
    const member = { ...data, memberId: doc.id };
    members.push(member);
    if (member.uid) memberIdByUid.set(member.uid, member.memberId);
  });

  const assemblies = getMetricsAssemblies(assembliesSnap);

  const kahootHistory = [];
  kahootSnap.forEach(doc => {
    const data = doc.data();
    kahootHistory.push({ sessionId: doc.id, ...data });
  });

  const rankingGlobal = {};
  rankingSnap.forEach(doc => {
    rankingGlobal[doc.id] = doc.data();
  });

  // 3. Asistencia del año - estructura real: asistencia/{year}/{fecha}/{uid}
  const attendanceMap = new Map(); // memberId -> Map<fecha, record>
  const resolveAttendanceMemberId = uid => {
    if (memberIdByUid.has(uid)) return Promise.resolve(memberIdByUid.get(uid));
    if (!resolvedUidCache.has(uid)) {
      resolvedUidCache.set(uid, resolveUidToMemberId(db, uid, firestoreApi));
    }
    return resolvedUidCache.get(uid);
  };

  await Promise.all([...attendanceSnapshots].map(async ([fecha, docsSnap]) => {
    await Promise.all(docsSnap.docs.map(async doc => {
      const uid = doc.id;
      const memberId = await resolveAttendanceMemberId(uid);
      const data = doc.data();
      if (!attendanceMap.has(memberId)) attendanceMap.set(memberId, new Map());
      attendanceMap.get(memberId).set(fecha, { fecha, uid, ...data });
    }));
  }));

  return { members, assemblies, attendanceMap, kahootHistory, rankingGlobal, yearStr, asOfDate };
}

/**
 * Subscribes to metric source collections and recalculates a debounced snapshot on changes.
 * The returned function releases every Firestore listener.
 */
export function subscribeMetricsPipeline({
  db,
  firestoreApi,
  year,
  asOfDate = getLimaDateStr(),
  onData,
  onError
}) {
  const { collection, query, where, onSnapshot } = firestoreApi;
  if (typeof onSnapshot !== 'function') throw new Error('Firestore onSnapshot API requerido');
  if (typeof onData !== 'function' || typeof onError !== 'function') {
    throw new Error('Callbacks onData y onError requeridos');
  }

  const yearStr = String(year);
  const sourceSnapshots = {};
  const attendanceSnapshots = new Map();
  const attendanceUnsubscribes = new Map();
  const pendingAttendanceDates = new Set();
  const resolvedUidCache = new Map();
  const sourceUnsubscribes = [];
  let stopped = false;
  let updateTimer = null;
  let requestedUpdate = 0;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    clearTimeout(updateTimer);
    sourceUnsubscribes.forEach(unsubscribe => unsubscribe());
    attendanceUnsubscribes.forEach(unsubscribe => unsubscribe());
    sourceUnsubscribes.length = 0;
    attendanceUnsubscribes.clear();
    pendingAttendanceDates.clear();
  };

  const fail = (path, error) => {
    if (stopped) return;
    const detail = error instanceof Error ? error.message : String(error);
    stop();
    onError(new Error(`No se pudo escuchar ${path} en Firestore: ${detail}`, { cause: error }));
  };

  const ready = () => (
    ['members', 'assemblies', 'kahoot', 'ranking'].every(key => sourceSnapshots[key])
    && pendingAttendanceDates.size === 0
  );

  const scheduleUpdate = () => {
    if (stopped || !ready()) return;
    const updateId = ++requestedUpdate;
    clearTimeout(updateTimer);
    updateTimer = setTimeout(async () => {
      updateTimer = null;
      try {
        const data = await buildMetricsData({
          db,
          firestoreApi,
          yearStr,
          asOfDate,
          membersSnap: sourceSnapshots.members,
          assembliesSnap: sourceSnapshots.assemblies,
          kahootSnap: sourceSnapshots.kahoot,
          rankingSnap: sourceSnapshots.ranking,
          attendanceSnapshots,
          resolvedUidCache
        });
        if (!stopped && updateId === requestedUpdate) {
          onData(runMetricsPipelineFromData(data, year));
        }
      } catch (error) {
        if (!stopped && updateId === requestedUpdate) onError(error);
      }
    }, 75);
  };

  const syncAttendanceListeners = assembliesSnap => {
    const dates = new Set(getMetricsAssemblies(assembliesSnap).map(assembly => assembly.fecha));

    for (const [fecha, unsubscribe] of attendanceUnsubscribes) {
      if (dates.has(fecha)) continue;
      unsubscribe();
      attendanceUnsubscribes.delete(fecha);
      attendanceSnapshots.delete(fecha);
      pendingAttendanceDates.delete(fecha);
    }

    for (const fecha of dates) {
      if (attendanceUnsubscribes.has(fecha)) continue;
      const attendanceYear = fecha.slice(0, 4);
      const path = `asistencia/${attendanceYear}/${fecha}`;
      pendingAttendanceDates.add(fecha);
      try {
        const unsubscribe = onSnapshot(
          collection(db, 'asistencia', attendanceYear, fecha),
          snapshot => {
            if (stopped || !attendanceUnsubscribes.has(fecha)) return;
            attendanceSnapshots.set(fecha, snapshot);
            pendingAttendanceDates.delete(fecha);
            scheduleUpdate();
          },
          error => fail(path, error)
        );
        attendanceUnsubscribes.set(fecha, unsubscribe);
      } catch (error) {
        fail(path, error);
        return;
      }
    }
    scheduleUpdate();
  };

  const watch = (key, reference, path) => {
    if (stopped) return;
    try {
      const unsubscribe = onSnapshot(
        reference,
        snapshot => {
          if (stopped) return;
          sourceSnapshots[key] = snapshot;
          if (key === 'assemblies') syncAttendanceListeners(snapshot);
          else scheduleUpdate();
        },
        error => fail(path, error)
      );
      sourceUnsubscribes.push(unsubscribe);
    } catch (error) {
      fail(path, error);
    }
  };

  watch('members', collection(db, 'members'), 'members');
  watch('assemblies', query(
    collection(db, 'asambleas'),
    where('fecha', '>=', `${yearStr}-01-01`),
    where('fecha', '<=', asOfDate)
  ), `asambleas (${yearStr})`);
  watch('kahoot', collection(db, 'historico', yearStr, 'asambleas_kahoot'), `historico/${yearStr}/asambleas_kahoot`);
  watch('ranking', collection(db, 'rankingGlobal'), 'rankingGlobal');

  return stop;
}

/* ═══════════════════════════════════════════════════════════════
   2. UTILIDADES DE FECHA / TIEMPO (Zona Lima UTC-5)
   ═══════════════════════════════════════════════════════════════ */

export function getLimaDateStr(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(date);
}

function getEvaluationDateForYear(year, asOfDate = getLimaDateStr()) {
  const yearStr = String(year);
  const yearStart = `${yearStr}-01-01`;
  const yearEnd = `${yearStr}-12-31`;
  const cutoffDate = asOfDate.slice(0, 10);
  const evaluationDate = cutoffDate < yearStart || cutoffDate > yearEnd
    ? yearEnd
    : cutoffDate;
  return new Date(`${evaluationDate}T12:00:00.000Z`);
}

export function getLimaMonthStr(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric', month: '2-digit'
  }).format(date);
}

function parseFecha(fechaStr) {
  const [y, m, d] = fechaStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function monthKeyFromFecha(fechaStr) {
  return fechaStr.slice(0, 7); // YYYY-MM
}

/* ════════════════════════════════════════════════════════════════
   3. MÉTRICAS POR MIEMBRO (CORE)
   ═══════════════════════════════════════════════════════════════ */

/**
 * Calcula métricas completas de un miembro para el año
 * @param {Object} member - Documento de members/{memberId}
 * @param {Array} assemblies - Asambleas del año [{fecha, horaInicio, tema...}]
 * @param {Map} attendanceMap - memberId -> Map<fecha, record>
 * @param {Array} kahootHistory - Histórico KAHOOT del año
 * @param {Object} rankingGlobal - rankingGlobal/{uid}
 * @param {Date} evaluationDate - Fecha de corte del año evaluado
 * @returns {Object} Métricas completas del miembro
 */
export function computeMemberMetrics(member, assemblies, attendanceMap, kahootHistory, rankingGlobal, evaluationDate = new Date()) {
  const memberId = member.memberId;
  const memberAttendance = attendanceMap.get(memberId) || new Map();

  // Asambleas evaluables para este miembro (reutiliza attendance-scoring.js)
  const evaluableAssemblies = getAnnualEvaluationAssemblies(
    assemblies,
    memberAttendance,
    member.fechaPrimeraAsamblea || member.fechaIngresoGrupo,
    evaluationDate
  );

  const evaluableFechas = new Set(evaluableAssemblies.map(a => a.fecha));
  const totalEvaluables = evaluableFechas.size;

  // Asistencia básica
  let presentes = 0, ausentes = 0, tardanzas = 0;
  let sumTardanzaMinutos = 0, maxTardanza = 0;
  const tardanzaRecords = [];
  const monthlyTardanzas = {};
  const monthlyPresentes = {};
  const monthlyEvaluables = {};

  for (const fecha of evaluableFechas) {
    const monthKey = monthKeyFromFecha(fecha);
    monthlyEvaluables[monthKey] = (monthlyEvaluables[monthKey] || 0) + 1;

    const record = memberAttendance.get(fecha);
    if (record?.presente) {
      presentes++;
      monthlyPresentes[monthKey] = (monthlyPresentes[monthKey] || 0) + 1;

      if (record.esTardanza) {
        tardanzas++;
        const mins = record.tardanzaMinutos || 0;
        sumTardanzaMinutos += mins;
        maxTardanza = Math.max(maxTardanza, mins);
        tardanzaRecords.push({ fecha, mins, timestamp: record.timestamp });
        monthlyTardanzas[monthKey] = (monthlyTardanzas[monthKey] || 0) + 1;
      }
    } else {
      ausentes++;
    }
  }

  const pctAsistencia = totalEvaluables > 0 ? Math.round((presentes / totalEvaluables) * 100) : 0;
  const pctTardanzas = presentes > 0 ? Math.round((tardanzas / presentes) * 100) : 0;
  const minTardanzaPromedio = tardanzas > 0 ? Math.round(sumTardanzaMinutos / tardanzas) : 0;

  // Rachas (últimas 5 asambleas evaluables ordenadas descendente)
  const sortedFechas = [...evaluableFechas].sort().reverse();
  let rachaPresentes = 0, rachaAusentes = 0;
  for (const fecha of sortedFechas) {
    const record = memberAttendance.get(fecha);
    if (record?.presente) {
      if (rachaAusentes === 0) rachaPresentes++;
      else break;
    } else {
      if (rachaPresentes === 0) rachaAusentes++;
      else break;
    }
  }

  // Tendencia tardanzas (últimas 5 tardanzas)
  const tendenciaTardanza = computeTrend(
    tardanzaRecords.slice(-5).map(r => r.mins)
  );

  // Perfil puntualidad
  const perfilPuntualidad = classifyPuntualidad(presentes, tardanzas, minTardanzaPromedio);

  // KAHOOT
  const kahootMetrics = computeKahootMetrics(memberId, kahootHistory, rankingGlobal);

  // Antigüedad y pines
  const tenure = calculateMembershipDuration(
    member.fechaPrimeraAsamblea || member.fechaIngresoGrupo,
    evaluationDate
  );
  const pines = getTenureMilestones(tenure?.totalMonths || 0);

  // Risk Score
  const riskScore = computeRiskScore({
    pctAsistencia,
    pctTardanzas,
    rachaAusentes,
    mesesSinAsistir: computeMesesSinAsistir(sortedFechas, memberAttendance),
    tardanzasRecientes: tardanzaRecords.slice(-3).length
  });
  const riskLevel = getRiskLevel(riskScore);

  // Última asistencia
  const ultimaAsistencia = sortedFechas.find(fecha => memberAttendance.get(fecha)?.presente) || null;

  return {
    memberId,
    nombre: member.nombre,
    email: member.email,
    rol: member.rol || 'miembro',
    estadoAnioActual: member.estadoAnioActual || 'activo',
    fotoThumb: member.fotoThumb,
    fotoDriveId: member.fotoDriveId,
    fotoUrl: member.fotoUrl,

    // Asistencia
    totalEvaluables,
    presentes,
    ausentes,
    pctAsistencia,

    // Tardanzas
    tardanzas,
    pctTardanzas,
    minTardanzaPromedio,
    maxTardanza,
    perfilPuntualidad,
    tendenciaTardanza: tendenciaTardanza > 0 ? 'empeora' : tendenciaTardanza < 0 ? 'mejora' : 'estable',

    // Rachas
    rachaPresentes,
    rachaAusentes,

    // Mensual (para gráficos)
    monthlyPresentes,
    monthlyTardanzas,
    monthlyEvaluables,

    // KAHOOT
    ...kahootMetrics,

    // Antigüedad
    antigüedadMeses: tenure?.totalMonths || 0,
    antigüedadTexto: tenure ? `${tenure.years}a ${tenure.months}m` : 'Sin fecha',
    pines: pines.map(p => p.id),

    // Riesgo
    riskScore,
    riskLevel,

    // Meta
    ultimaAsistencia,
    fechaIngreso: member.fechaIngresoGrupo,
    fechaPrimeraAsamblea: member.fechaPrimeraAsamblea
  };
}

/* ════════════════════════════════════════════════════════════════
   4. TARDANZAS — CLASIFICACIÓN Y TENDENCIAS
   ═══════════════════════════════════════════════════════════════ */

export function classifyPuntualidad(presentes, tardanzas, minPromedio) {
  if (presentes === 0) return 'SIN_DATOS';
  if (tardanzas === 0) return 'PUNTUAL';

  const pct = (tardanzas / presentes) * 100;

  if (pct <= 20 && minPromedio <= 15) return 'OCASIONAL';
  if (pct <= 50) return 'TARDÓN_MODERADO';
  return 'CRÓNICO';
}

export function computeTrend(values) {
  if (values.length < 2) return 0;
  // Pendiente simple (regresión lineal simple)
  const n = values.length;
  const sumX = (n - 1) * n / 2; // 0+1+2+...
  const sumY = values.reduce((a, b) => a + b, 0);
  const sumXY = values.reduce((sum, y, x) => sum + x * y, 0);
  const sumXX = values.reduce((sum, _, x) => sum + x * x, 0);

  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
  return slope; // >0 empeora, <0 mejora
}

function computeMesesSinAsistir(sortedFechas, memberAttendance) {
  if (sortedFechas.length === 0) return 99;
  const lastFecha = sortedFechas[0];
  const lastRecord = memberAttendance.get(lastFecha);
  if (lastRecord?.presente) return 0;

  // Contar meses consecutivos sin asistencia al final
  let meses = 0;
  let currentMonth = monthKeyFromFecha(lastFecha);
  for (const fecha of sortedFechas) {
    const record = memberAttendance.get(fecha);
    if (record?.presente) break;
    const mKey = monthKeyFromFecha(fecha);
    if (mKey !== currentMonth) {
      meses++;
      currentMonth = mKey;
    }
  }
  return meses;
}

/* ════════════════════════════════════════════════════════════════
   5. KAHOOT MÉTRICAS
   ═══════════════════════════════════════════════════════════════ */

function computeKahootMetrics(memberId, kahootHistory, rankingGlobal) {
  let totalPreguntas = 0, correctas = 0, totalPuntos = 0;
  const sesionesParticipadas = [];

  for (const session of kahootHistory) {
    const historial = session.resultados?.historialPorParticipante?.[memberId];
    if (historial) {
      totalPreguntas += session.preguntas?.length || 0;
      correctas += historial.correctas || 0;
      totalPuntos += historial.totalPts || 0;
      sesionesParticipadas.push({
        sessionId: session.id,
        titulo: session.titulo,
        fecha: session.fechaAsamblea,
        puntos: historial.totalPts,
        correctas: historial.correctas,
        incorrectas: historial.incorrectas,
        totalPreguntas: historial.preguntas?.length || 0
      });
    }
  }

  const pctAciertos = totalPreguntas > 0 ? Math.round((correctas / totalPreguntas) * 100) : 0;
  const rankingData = rankingGlobal[memberId] || {};
  const rankingGlobalPts = rankingData.pts || 0;
  const rankingGlobalPos = computeRankingPosition(rankingGlobal, memberId);

  return {
    kahootSesiones: sesionesParticipadas.length,
    kahootTotalPreguntas: totalPreguntas,
    kahootCorrectas: correctas,
    kahootPctAciertos: pctAciertos,
    kahootPuntosTotales: totalPuntos,
    kahootPuntosAnuales: totalPuntos, // mismo en snapshot anual
    rankingGlobalPts,
    rankingGlobalPos,
    rankingGlobalNombre: rankingData.nombre
  };
}

function computeRankingPosition(rankingGlobal, memberId) {
  const entries = Object.entries(rankingGlobal)
    .map(([uid, v]) => ({ uid, pts: v.pts || 0 }))
    .sort((a, b) => b.pts - a.pts);
  const idx = entries.findIndex(e => e.uid === memberId);
  return idx >= 0 ? idx + 1 : null;
}

/* ════════════════════════════════════════════════════════════════
   6. RIESGO — SCORE Y NIVEL
   ═══════════════════════════════════════════════════════════════ */

export function computeRiskScore({ pctAsistencia, pctTardanzas, rachaAusentes, mesesSinAsistir, tardanzasRecientes }) {
  let score = 0;
  score += (100 - pctAsistencia) * 0.6;        // 0-60 pts por asistencia
  score += pctTardanzas * 0.3;                  // 0-30 pts por tardanzas
  score += rachaAusentes * 8;                   // 8 pts por falta consecutiva
  score += mesesSinAsistir * 10;                // 10 pts por mes sin venir
  score += tardanzasRecientes * 5;              // 5 pts por tardanza reciente
  return Math.min(100, Math.round(score));
}

export function getRiskLevel(score) {
  if (score >= 70) return 'ALTO';
  if (score >= 40) return 'MEDIO';
  if (score >= 20) return 'BAJO';
  return 'ESTABLE';
}

/* ════════════════════════════════════════════════════════════════
   7. CLUSTERS — ASISTENCIA vs TARDANZAS (4 Grupos)
   ═══════════════════════════════════════════════════════════════ */

export function assignCluster(pctAsistencia, pctTardanzas) {
  if (pctAsistencia >= 80 && pctTardanzas < 20) return 'comprometidos_puntuales';
  if (pctAsistencia >= 80 && pctTardanzas >= 50) return 'comprometidos_tardones';
  if (pctAsistencia >= 40 && pctAsistencia < 80 && pctTardanzas < 20) return 'intermitentes_puntuales';
  if (pctAsistencia < 40 && pctTardanzas >= 50) return 'en_riesgo';
  if (pctAsistencia < 40) return 'inactivos';
  return 'otros';
}

export function getClusterLabel(cluster) {
  const labels = {
    'comprometidos_puntuales': '🟢 Comprometidos Puntuales',
    'comprometidos_tardones': '🟡 Comprometidos Tardones',
    'intermitentes_puntuales': '🟠 Intermitentes Puntuales',
    'en_riesgo': '🔴 En Riesgo',
    'inactivos': '⚫ Inactivos',
    'otros': '⚪ Otros'
  };
  return labels[cluster] || cluster;
}

export function getClusterColor(cluster) {
  const colors = {
    'comprometidos_puntuales': '#2dba6f',
    'comprometidos_tardones': '#F5C518',
    'intermitentes_puntuales': '#C4703A',
    'en_riesgo': '#e03c3c',
    'inactivos': '#8d8478',
    'otros': '#4A8FA8'
  };
  return colors[cluster] || '#4A8FA8';
}

const ML_CLUSTER_LIMIT = 4;
const ML_CLUSTER_COLORS = {
  1: ['#4A8FA8'],
  2: ['#e03c3c', '#2dba6f'],
  3: ['#e03c3c', '#F5C518', '#2dba6f'],
  4: ['#e03c3c', '#C4703A', '#F5C518', '#2dba6f']
};
const ML_NO_DATA_COLOR = '#8d8478';

function squaredDistance(a, b) {
  return a.reduce((sum, value, index) => sum + (value - b[index]) ** 2, 0);
}

function meanVector(points) {
  return points[0].map((_, index) => (
    points.reduce((sum, point) => sum + point[index], 0) / points.length
  ));
}

// Deterministic K-means over attendance, late-arrival frequency, and log-scaled average minutes.
function assignBehaviorClusters(memberMetrics) {
  const result = Array(memberMetrics.length);
  const eligible = memberMetrics
    .map((metric, index) => ({ metric, index }))
    .filter(({ metric }) => Number.isFinite(metric.totalEvaluables) && metric.totalEvaluables > 0);

  memberMetrics.forEach((metric, index) => {
    if (Number.isFinite(metric.totalEvaluables) && metric.totalEvaluables > 0) return;
    result[index] = {
      mlCluster: 'ml_sin_datos',
      mlClusterLabel: 'Sin datos evaluables',
      mlClusterColor: ML_NO_DATA_COLOR,
      mlClusterProfile: null
    };
  });
  if (!eligible.length) return result;

  const points = eligible.map(({ metric, index }) => {
    const raw = [
      Number.isFinite(metric.pctAsistencia) ? metric.pctAsistencia : 0,
      Number.isFinite(metric.pctTardanzas) ? metric.pctTardanzas : 0,
      Math.log1p(Number.isFinite(metric.minTardanzaPromedio)
        ? Math.max(0, metric.minTardanzaPromedio)
        : 0)
    ];
    return {
      index,
      metric,
      raw: [
        raw[0],
        raw[1],
        Number.isFinite(metric.minTardanzaPromedio)
          ? Math.max(0, metric.minTardanzaPromedio)
          : 0
      ],
      features: raw
    };
  });

  const means = points[0].features.map((_, index) => (
    points.reduce((sum, point) => sum + point.features[index], 0) / points.length
  ));
  const deviations = points[0].features.map((_, index) => {
    const variance = points.reduce(
      (sum, point) => sum + (point.features[index] - means[index]) ** 2,
      0
    ) / points.length;
    return Math.sqrt(variance);
  });
  points.forEach(point => {
    point.vector = point.features.map((value, index) => (
      deviations[index] > 0 ? (value - means[index]) / deviations[index] : 0
    ));
  });

  const stablePoints = [...points].sort((a, b) => (
    a.metric.pctAsistencia - b.metric.pctAsistencia
    || b.metric.pctTardanzas - a.metric.pctTardanzas
    || String(a.metric.memberId).localeCompare(String(b.metric.memberId))
  ));
  const uniquePoints = [...new Map(
    stablePoints.map(point => [point.vector.map(value => value.toFixed(8)).join('|'), point])
  ).values()];
  const clusterCount = Math.min(ML_CLUSTER_LIMIT, uniquePoints.length);
  const centroids = [uniquePoints[0].vector];

  while (centroids.length < clusterCount) {
    let farthestPoint = null;
    let farthestDistance = -1;
    for (const point of uniquePoints) {
      const nearestDistance = Math.min(...centroids.map(center => squaredDistance(point.vector, center)));
      if (nearestDistance > farthestDistance) {
        farthestPoint = point;
        farthestDistance = nearestDistance;
      }
    }
    centroids.push(farthestPoint.vector);
  }

  let finalGroups = [];
  for (let iteration = 0; iteration < 50; iteration++) {
    const groups = centroids.map(() => []);
    for (const point of points) {
      let closest = 0;
      let closestDistance = squaredDistance(point.vector, centroids[0]);
      for (let index = 1; index < centroids.length; index++) {
        const distance = squaredDistance(point.vector, centroids[index]);
        if (distance < closestDistance) {
          closest = index;
          closestDistance = distance;
        }
      }
      groups[closest].push(point);
    }

    const nonEmptyGroups = groups.filter(group => group.length > 0);
    const nextCentroids = nonEmptyGroups.map(group => meanVector(group.map(point => point.vector)));
    const converged = nextCentroids.length === centroids.length
      && nextCentroids.every((center, index) => squaredDistance(center, centroids[index]) < 1e-10);
    finalGroups = nonEmptyGroups;
    centroids.splice(0, centroids.length, ...nextCentroids);
    if (converged) break;
  }

  const profiles = finalGroups.map(group => {
    const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
    return {
      group,
      attendance: mean(group.map(point => point.raw[0])),
      tardiness: mean(group.map(point => point.raw[1])),
      averageMinutes: mean(group.map(point => point.raw[2])),
      firstMemberId: group.map(point => String(point.metric.memberId)).sort()[0]
    };
  }).sort((a, b) => (
    a.attendance - b.attendance
    || b.tardiness - a.tardiness
    || b.averageMinutes - a.averageMinutes
    || a.firstMemberId.localeCompare(b.firstMemberId)
  ));
  const colors = ML_CLUSTER_COLORS[profiles.length] || ML_CLUSTER_COLORS[4];

  profiles.forEach((profile, clusterIndex) => {
    const attendanceLabel = profile.attendance >= 80
      ? 'asistencia alta'
      : profile.attendance >= 40 ? 'asistencia media' : 'asistencia baja';
    const tardinessLabel = profile.tardiness >= 50
      ? 'tardanzas frecuentes'
      : profile.tardiness >= 20 ? 'tardanzas ocasionales' : 'pocas tardanzas';
    const mlCluster = `ml_${clusterIndex + 1}`;
    const mlClusterLabel = `ML ${clusterIndex + 1} · ${attendanceLabel} · ${tardinessLabel}`;
    const mlClusterProfile = {
      asistenciaPromedio: Math.round(profile.attendance),
      tardanzasPromedio: Math.round(profile.tardiness),
      minutosTardanzaPromedio: Math.round(profile.averageMinutes)
    };

    profile.group.forEach(point => {
      result[point.index] = {
        mlCluster,
        mlClusterLabel,
        mlClusterColor: colors[clusterIndex],
        mlClusterProfile
      };
    });
  });

  return result;
}

export function computeClusters(memberMetrics) {
  const behaviorClusters = assignBehaviorClusters(memberMetrics);
  return memberMetrics.map((m, index) => {
    const cluster = assignCluster(m.pctAsistencia, m.pctTardanzas);
    return {
      ...m,
      ...behaviorClusters[index],
      cluster,
      clusterLabel: getClusterLabel(cluster),
      clusterColor: getClusterColor(cluster)
    };
  });
}

/* ════════════════════════════════════════════════════════════════
   8. KPIs GLOBALES
   ═══════════════════════════════════════════════════════════════ */

export function computeGlobalKPIs(memberMetrics, assemblies) {
  const totalMiembros = memberMetrics.length;
  const totalAsambleas = assemblies.length;

  const avgAsistencia = totalMiembros > 0
    ? Math.round(memberMetrics.reduce((s, m) => s + m.pctAsistencia, 0) / totalMiembros)
    : 0;

  const totalTardanzas = memberMetrics.reduce((s, m) => s + m.tardanzas, 0);
  const totalPresentes = memberMetrics.reduce((s, m) => s + m.presentes, 0);
  const avgTardanzas = totalPresentes > 0
    ? Math.round((totalTardanzas / totalPresentes) * 100)
    : 0;

  const distribution = {
    activos: memberMetrics.filter(m => m.estadoAnioActual === 'activo').length,
    perseverantes: memberMetrics.filter(m => m.estadoAnioActual === 'perseverante').length,
    riesgo: memberMetrics.filter(m => m.riskLevel === 'ALTO' || m.riskLevel === 'MEDIO').length,
    inactivos: memberMetrics.filter(m => m.estadoAnioActual === 'inactivo').length
  };

  const clustersDist = {};
  const mlClustersDist = {};
  for (const m of memberMetrics) {
    clustersDist[m.cluster] = (clustersDist[m.cluster] || 0) + 1;
    mlClustersDist[m.mlCluster] = (mlClustersDist[m.mlCluster] || 0) + 1;
  }

  // Top / Bottom performers
  const sortedByAsistencia = [...memberMetrics].sort((a, b) => b.pctAsistencia - a.pctAsistencia);
  const sortedByTardanzas = [...memberMetrics].filter(m => m.presentes > 0)
    .sort((a, b) => b.pctTardanzas - a.pctTardanzas);

  return {
    totalMiembros,
    totalAsambleas,
    avgAsistencia,
    avgTardanzas,
    totalPresentes,
    totalTardanzas,
    distribution,
    clustersDist,
    mlClustersDist,
    topAsistencia: sortedByAsistencia.slice(0, 5).map(m => ({
      memberId: m.memberId, nombre: m.nombre, pct: m.pctAsistencia
    })),
    bottomAsistencia: sortedByAsistencia.slice(-5).map(m => ({
      memberId: m.memberId, nombre: m.nombre, pct: m.pctAsistencia
    })),
    topTardones: sortedByTardanzas.slice(0, 5).map(m => ({
      memberId: m.memberId, nombre: m.nombre, pctTardanzas: m.pctTardanzas, minProm: m.minTardanzaPromedio
    })),
    alertas: generateAlertas(memberMetrics)
  };
}

function generateAlertas(memberMetrics) {
  const alertas = [];

  // Riesgo alto
  const altoRiesgo = memberMetrics.filter(m => m.riskLevel === 'ALTO');
  if (altoRiesgo.length > 0) {
    alertas.push({
      tipo: 'riesgo_alto',
      prioridad: 'alta',
      mensaje: `${altoRiesgo.length} asambleísta(s) en ALTO RIESGO de inactividad`,
      miembros: altoRiesgo.map(m => m.memberId)
    });
  }

  // 3+ faltas consecutivas
  const racha3 = memberMetrics.filter(m => m.rachaAusentes >= 3);
  if (racha3.length > 0) {
    alertas.push({
      tipo: 'racha_faltas',
      prioridad: 'alta',
      mensaje: `${racha3.length} asambleísta(s) con 3+ faltas consecutivas`,
      miembros: racha3.map(m => m.memberId)
    });
  }

  // Tardones crónicos
  const cronicos = memberMetrics.filter(m => m.perfilPuntualidad === 'CRÓNICO');
  if (cronicos.length > 0) {
    alertas.push({
      tipo: 'tardanzas_cronicas',
      prioridad: 'media',
      mensaje: `${cronicos.length} asambleísta(s) con patrón de tardanzas crónico (>50%)`,
      miembros: cronicos.map(m => m.memberId)
    });
  }

  // Sin asistencia reciente (2+ meses)
  const sinVenir = memberMetrics.filter(m => m.mesesSinAsistir >= 2);
  if (sinVenir.length > 0) {
    alertas.push({
      tipo: 'sin_asistencia_reciente',
      prioridad: 'media',
      mensaje: `${sinVenir.length} asambleísta(s) sin asistir 2+ meses`,
      miembros: sinVenir.map(m => m.memberId)
    });
  }

  return alertas;
}

/* ════════════════════════════════════════════════════════════════
   9. DATOS PARA GRÁFICOS (Chart.js ready)
   ═══════════════════════════════════════════════════════════════ */

export function prepareChartData(memberMetrics, assemblies, attendanceMap = new Map()) {
  const alreadyClustered = memberMetrics.length > 0
    && memberMetrics.every(member => member.cluster && member.mlCluster);
  const clustered = alreadyClustered ? memberMetrics : computeClusters(memberMetrics);

  return {
    // 1. Scatter: Asistencia vs tardanza promedio, grouped by ML behavior cluster
    scatterAsistenciaTardanzas: prepareScatterData(clustered),

    // 2. Histograma de tardanzas
    histogramTardanzas: prepareHistogramTardanzas(attendanceMap),

    // 3. Asistencia por sábado con asamblea
    saturdayAttendance: prepareSaturdayAttendance(assemblies, attendanceMap),

    // 4. Tardanzas por mes
    monthlyTardanzas: prepareMonthlyTardanzas(clustered, assemblies),

    // 5. Distribución de estados (torta)
    pieEstados: preparePieEstados(clustered),

    // 6. Distribución de grupos ML (torta)
    pieClusters: preparePieClusters(clustered),

    // 7. Evolución asistencia mensual (línea)
    lineAsistenciaMensual: prepareLineAsistenciaMensual(clustered, assemblies),

    // 8. Top 10 tardones (barras horizontales)
    barTopTardones: prepareBarTopTardones(clustered),

    // 9. Heatmap mensual por grupo ML
    heatmapClusterMes: prepareHeatmapClusterMes(clustered, assemblies),

    // 10. Sparkline data para tabla maestra
    sparklines: prepareSparklines(clustered, assemblies)
  };
}

function prepareScatterData(clustered) {
  const datasets = {};
  const maxAverageMinutes = clustered.reduce((max, member) => (
    Number.isFinite(member.minTardanzaPromedio)
      ? Math.max(max, member.minTardanzaPromedio)
      : max
  ), 0);
  const tickStep = maxAverageMinutes <= 10 ? 2 : maxAverageMinutes <= 30 ? 5 : 10;
  const yDomainMax = Math.max(tickStep * 2, Math.ceil(maxAverageMinutes / tickStep) * tickStep);

  for (const m of clustered) {
    const cluster = m.mlCluster || m.cluster;
    if (!datasets[cluster]) {
      datasets[cluster] = {
        label: m.mlClusterLabel || m.clusterLabel || getClusterLabel(cluster),
        backgroundColor: `${m.mlClusterColor || getClusterColor(cluster)}CC`,
        borderColor: m.mlClusterColor || getClusterColor(cluster),
        borderWidth: 1,
        pointRadius: context => context.raw.r,
        pointHoverRadius: context => context.raw.r + 2,
        data: []
      };
    }
    const averageMinutes = Number.isFinite(m.minTardanzaPromedio)
      ? Math.max(0, m.minTardanzaPromedio)
      : 0;
    datasets[cluster].data.push({
      x: m.pctAsistencia,
      y: averageMinutes,
      r: Math.max(6, Math.min(20, 6 + m.totalEvaluables * 0.5)), // tamaño por evaluables
      memberId: m.memberId,
      nombre: m.nombre,
      presentes: m.presentes,
      tardanzas: m.tardanzas,
      pctTardanzas: m.pctTardanzas,
      totalEvaluables: m.totalEvaluables,
      minProm: averageMinutes,
      cluster: m.mlClusterLabel || m.clusterLabel,
      ruleCluster: m.clusterLabel,
      clusterProfile: m.mlClusterProfile
    });
  }

  return {
    datasets: Object.values(datasets),
    options: {
      scales: {
        x: {
          title: { display: true, text: '% Asistencia' },
          min: -10,
          max: 110,
          ticks: { stepSize: 10, maxTicksLimit: 13, callback: value => value >= 0 && value <= 100 ? `${value}%` : '' }
        },
        y: {
          title: { display: true, text: 'Minutos promedio de tardanza' },
          min: -tickStep,
          max: yDomainMax + tickStep,
          ticks: { stepSize: tickStep, maxTicksLimit: 13, callback: value => value >= 0 && value <= yDomainMax ? `${value} min` : '' }
        }
      },
      plugins: {
        tooltip: {
          callbacks: {
            label: ctx => {
              const d = ctx.raw;
              return [
                `${d.nombre}`,
                `Asistencia: ${d.x}% (${d.presentes}/${d.totalEvaluables} evaluables)`,
                `Tardanzas: ${d.pctTardanzas}% (${d.tardanzas}/${d.presentes})`,
                `Min promedio: ${d.minProm} min`,
                `Grupo ML: ${d.cluster}`,
                `Centro ML: asistencia ${d.clusterProfile?.asistenciaPromedio ?? '—'}%, tardanzas ${d.clusterProfile?.tardanzasPromedio ?? '—'}%`,
                `Minutos promedio del grupo: ${d.clusterProfile?.minutosTardanzaPromedio ?? '—'} min`,
                `Perfil por reglas: ${d.ruleCluster}`
              ];
            }
          }
        }
      }
    }
  };
}

export function prepareHistogramTardanzas(attendanceMap = new Map()) {
  const minutes = [];
  let minMinutes = Infinity;
  let maxMinutes = -Infinity;

  for (const dateMap of attendanceMap.values()) {
    for (const record of dateMap.values()) {
      if (record.presente !== true || record.esTardanza !== true || record.tardanzaMinutos == null) continue;
      if (typeof record.tardanzaMinutos !== 'number' && typeof record.tardanzaMinutos !== 'string') continue;
      if (typeof record.tardanzaMinutos === 'string' && !record.tardanzaMinutos.trim()) continue;
      const value = Number(record.tardanzaMinutos);
      if (!Number.isFinite(value) || value < 0) continue;
      minutes.push(value);
      minMinutes = Math.min(minMinutes, value);
      maxMinutes = Math.max(maxMinutes, value);
    }
  }

  const binWidth = 5;
  if (!minutes.length) {
    return { labels: [], datasets: [{ label: 'Frecuencia', data: [] }], total: 0 };
  }

  const firstBin = Math.floor(minMinutes / binWidth);
  const lastBin = Math.floor(maxMinutes / binWidth);
  const counts = Array(lastBin - firstBin + 1).fill(0);
  for (const value of minutes) {
    counts[Math.floor(value / binWidth) - firstBin]++;
  }

  return {
    labels: counts.map((_, index) => {
      const start = (firstBin + index) * binWidth;
      return `${start}–<${start + binWidth} min`;
    }),
    datasets: [{ label: 'Frecuencia', data: counts }],
    total: minutes.length
  };
}

function prepareSaturdayAttendance(assemblies, attendanceMap) {
  const saturdays = assemblies.filter(assembly => {
    if (typeof assembly.fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(assembly.fecha)) return false;
    const [year, month, day] = assembly.fecha.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year
      && date.getUTCMonth() === month - 1
      && date.getUTCDate() === day
      && date.getUTCDay() === 6;
  }).sort((a, b) => a.fecha.localeCompare(b.fecha));

  return {
    dates: saturdays.map(assembly => assembly.fecha),
    labels: saturdays.map(assembly => `${assembly.fecha.slice(8, 10)}/${assembly.fecha.slice(5, 7)}`),
    counts: saturdays.map(assembly => {
      let total = 0;
      for (const memberAttendance of attendanceMap.values()) {
        if (memberAttendance.get(assembly.fecha)?.presente === true) total++;
      }
      return total;
    })
  };
}

function prepareMonthlyTardanzas(clustered, assemblies) {
  const months = getMonthsInRange(assemblies);

  const dataTardanzas = {};

  for (const m of clustered) {
    for (const [monthKey, count] of Object.entries(m.monthlyTardanzas || {})) {
      dataTardanzas[monthKey] = (dataTardanzas[monthKey] || 0) + count;
    }
  }

  const labels = months.map(m => MESES_ESP[parseInt(m.split('-')[1]) - 1] + ' ' + m.split('-')[0].slice(2));

  return {
    labels,
    datasets: [
      {
        label: 'Llegadas tarde',
        data: months.map(m => dataTardanzas[m] || 0),
        type: 'bar',
        backgroundColor: 'rgba(74,143,168,0.4)',
        borderColor: '#4A8FA8',
        borderWidth: 1,
        yAxisID: 'y',
        order: 1
      }
    ]
  };
}

function preparePieEstados(clustered) {
  const counts = { activo: 0, perseverante: 0, riesgo: 0, inactivo: 0 };
  for (const m of clustered) {
    const estado = m.estadoAnioActual;
    if (estado === 'inactivo') counts.inactivo++;
    else if (m.riskLevel === 'ALTO' || m.riskLevel === 'MEDIO') counts.riesgo++;
    else if (estado === 'perseverante') counts.perseverante++;
    else counts.activo++;
  }

  return {
    labels: ['Activos', 'Perseverantes', 'En Riesgo', 'Inactivos'],
    datasets: [{
      data: [counts.activo, counts.perseverante, counts.riesgo, counts.inactivo],
      backgroundColor: ['#2dba6f', '#4A8FA8', '#e03c3c', '#8d8478'],
      borderColor: ['#2dba6f', '#4A8FA8', '#e03c3c', '#8d8478'],
      borderWidth: 2
    }]
  };
}

function preparePieClusters(clustered) {
  const groups = getBehaviorGroups(clustered);

  return {
    labels: groups.map(group => group.label),
    datasets: [{
      data: groups.map(group => group.count),
      backgroundColor: groups.map(group => group.color),
      borderColor: groups.map(group => group.color),
      borderWidth: 2
    }]
  };
}

function getBehaviorGroups(clustered) {
  const groups = new Map();
  for (const member of clustered) {
    if (!member.mlCluster) continue;
    if (!groups.has(member.mlCluster)) {
      groups.set(member.mlCluster, {
        key: member.mlCluster,
        label: member.mlClusterLabel || member.mlCluster,
        color: member.mlClusterColor || getClusterColor(member.cluster),
        count: 0
      });
    }
    groups.get(member.mlCluster).count++;
  }

  return [...groups.values()].sort((a, b) => (
    a.key.localeCompare(b.key, undefined, { numeric: true })
  ));
}

function prepareLineAsistenciaMensual(clustered, assemblies) {
  const months = getMonthsInRange(assemblies);

  const dataPct = {};
  const dataTotal = {};

  for (const m of clustered) {
    for (const monthKey of months) {
      const presentes = m.monthlyPresentes?.[monthKey] || 0;
      const evaluables = m.monthlyEvaluables?.[monthKey] || 0;
      if (!dataTotal[monthKey]) dataTotal[monthKey] = 0;
      if (!dataPct[monthKey]) dataPct[monthKey] = { sum: 0, count: 0 };
      dataTotal[monthKey] += evaluables;
      if (evaluables > 0) {
        dataPct[monthKey].sum += (presentes / evaluables) * 100;
        dataPct[monthKey].count++;
      }
    }
  }

  const labels = months.map(m => MESES_ESP[parseInt(m.split('-')[1]) - 1] + ' ' + m.split('-')[0].slice(2));

  return {
    labels,
    datasets: [{
      label: '% Asistencia Promedio',
      data: months.map(m => dataPct[m]?.count ? Math.round(dataPct[m].sum / dataPct[m].count) : null),
      borderColor: '#F5C518',
      backgroundColor: 'rgba(245,197,24,0.15)',
      fill: true,
      tension: 0.3,
      borderWidth: 3,
      pointRadius: 5,
      pointHoverRadius: 7,
      spanGaps: false
    }]
  };
}

function prepareBarTopTardones(clustered) {
  const topTardones = clustered
    .filter(m => m.presentes > 0 && m.tardanzas > 0)
    .sort((a, b) => b.pctTardanzas - a.pctTardanzas)
    .slice(0, 10);

  return {
    labels: topTardones.map(m => (m.nombre || 'Asambleísta').trim().split(/\s+/).slice(0, 2).join(' ')),
    datasets: [{
      label: '% de asistencias con tardanza',
      data: topTardones.map(m => m.pctTardanzas),
      backgroundColor: topTardones.map(m => m.mlClusterColor || getClusterColor(m.cluster)),
      borderColor: topTardones.map(m => m.mlClusterColor || getClusterColor(m.cluster)),
      borderWidth: 1,
      details: topTardones.map(m => ({
        nombre: m.nombre,
        tardanzas: m.tardanzas,
        presentes: m.presentes,
        minutosPromedio: m.minTardanzaPromedio,
        mlClusterLabel: m.mlClusterLabel || 'Sin grupo ML'
      }))
    }]
  };
}

function prepareHeatmapClusterMes(clustered, assemblies) {
  const months = getMonthsInRange(assemblies);
  const groups = getBehaviorGroups(clustered)
    .filter(group => group.key !== 'ml_sin_datos');

  const matrix = groups.map(group => months.map(month => {
    let presentes = 0;
    let evaluables = 0;
    for (const m of clustered) {
      if (m.mlCluster !== group.key) continue;
      presentes += m.monthlyPresentes?.[month] || 0;
      evaluables += m.monthlyEvaluables?.[month] || 0;
    }
    return evaluables > 0 ? Math.round((presentes / evaluables) * 100) : null;
  }));

  return {
    xLabels: months.map(m => MESES_ESP[parseInt(m.split('-')[1]) - 1]),
    yLabels: groups.map(group => group.key.replace(/^ml_/, 'ML ')),
    data: matrix,
    colors: groups.map(group => group.color),
    maxValue: 100
  };
}

function prepareSparklines(clustered, assemblies) {
  const months = getMonthsInRange(assemblies).slice(-6); // últimos 6 meses

  const sparklines = {};
  for (const m of clustered) {
    const asistencia = months.map(month => {
      const evaluables = m.monthlyEvaluables?.[month] || 0;
      const presentes = m.monthlyPresentes?.[month] || 0;
      return evaluables > 0 ? Math.round((presentes / evaluables) * 100) : null;
    });
    const tardanzas = months.map(month => m.monthlyTardanzas?.[month] || 0);

    sparklines[m.memberId] = { asistencia, tardanzas, months };
  }
  return sparklines;
}

export function getMonthsInRange(assemblies) {
  if (assemblies.length === 0) return [];
  const first = assemblies[0].fecha.slice(0, 7);
  const last = assemblies[assemblies.length - 1].fecha.slice(0, 7);

  const months = [];
  let current = first;
  while (current <= last) {
    months.push(current);
    const [y, m] = current.split('-').map(Number);
    const nextMonth = m === 12 ? 1 : m + 1;
    const nextYear = m === 12 ? y + 1 : y;
    current = `${nextYear}-${String(nextMonth).padStart(2, '0')}`;
  }
  return months;
}

/* ════════════════════════════════════════════════════════════════
   10. SNAPSHOT ANUAL PARA HISTÓRICO
   ════════════════════════════════════════════════════════════════ */

/**
 * Genera snapshot completo de métricas para archivar en historico/{anio}/metricas_dashboard/snapshot
 * @param {number} year
 * @param {Object} db - Modular Firestore instance
 * @param {Object} firestoreApi - Modular Firestore operations
 * @returns {Promise<Object>} Snapshot serializable
 */
export async function generateAnnualMetricsSnapshot(year, db, firestoreApi) {
  const { members, assemblies, attendanceMap, kahootHistory, rankingGlobal }
    = await loadMetricsData({ db, firestoreApi, year });

  const evaluationDate = getEvaluationDateForYear(year);
  const memberMetrics = members.map(m => computeMemberMetrics(
    m, assemblies, attendanceMap, kahootHistory, rankingGlobal, evaluationDate
  ));

  const clustered = computeClusters(memberMetrics);
  const globalKPIs = computeGlobalKPIs(clustered, assemblies);
  const chartData = prepareChartData(clustered, assemblies, attendanceMap);

  // Tabla maestra serializada (solo campos esenciales)
  const tablaMaestra = clustered.map(m => ({
    memberId: m.memberId,
    nombre: m.nombre,
    rol: m.rol,
    estado: m.estadoAnioActual,
    antigüedadMeses: m.antigüedadMeses,
    pines: m.pines,
    totalEvaluables: m.totalEvaluables,
    presentes: m.presentes,
    ausentes: m.ausentes,
    pctAsistencia: m.pctAsistencia,
    tardanzas: m.tardanzas,
    pctTardanzas: m.pctTardanzas,
    minTardanzaPromedio: m.minTardanzaPromedio,
    maxTardanza: m.maxTardanza,
    perfilPuntualidad: m.perfilPuntualidad,
    tendenciaTardanza: m.tendenciaTardanza,
    rachaPresentes: m.rachaPresentes,
    rachaAusentes: m.rachaAusentes,
    kahootSesiones: m.kahootSesiones,
    kahootPctAciertos: m.kahootPctAciertos,
    kahootPuntosAnuales: m.kahootPuntosAnuales,
    rankingGlobalPos: m.rankingGlobalPos,
    rankingGlobalPts: m.rankingGlobalPts,
    riskScore: m.riskScore,
    riskLevel: m.riskLevel,
    cluster: m.cluster,
    clusterLabel: m.clusterLabel,
    mlCluster: m.mlCluster,
    mlClusterLabel: m.mlClusterLabel,
    mlClusterColor: m.mlClusterColor,
    mlClusterProfile: m.mlClusterProfile,
    ultimaAsistencia: m.ultimaAsistencia
  }));

  // Clusters para análisis
  const clusters = {};
  for (const c of [
    'comprometidos_puntuales',
    'comprometidos_tardones',
    'intermitentes_puntuales',
    'en_riesgo',
    'inactivos',
    'otros'
  ]) {
    const membersInCluster = clustered.filter(m => m.cluster === c);
    clusters[c] = {
      label: getClusterLabel(c),
      color: getClusterColor(c),
      count: membersInCluster.length,
      avgAsistencia: membersInCluster.length
        ? Math.round(membersInCluster.reduce((s, m) => s + m.pctAsistencia, 0) / membersInCluster.length)
        : 0,
      avgTardanzas: membersInCluster.length
        ? Math.round(membersInCluster.reduce((s, m) => s + m.pctTardanzas, 0) / membersInCluster.length)
        : 0,
      miembros: membersInCluster.map(m => ({
        memberId: m.memberId,
        nombre: m.nombre,
        pctAsistencia: m.pctAsistencia,
        pctTardanzas: m.pctTardanzas
      }))
    };
  }

  const mlClusters = {};
  for (const m of clustered) {
    if (!mlClusters[m.mlCluster]) {
      mlClusters[m.mlCluster] = {
        label: m.mlClusterLabel,
        color: m.mlClusterColor,
        count: 0,
        profile: m.mlClusterProfile
      };
    }
    mlClusters[m.mlCluster].count++;
  }

  return {
    anio: year,
    generadoEn: new Date().toISOString(),
    version: 1,
    kpisGlobales: globalKPIs,
    tablaMaestra,
    clusters,
    mlClusters,
    chartData: {
      // Solo datos serializables (sin funciones)
      scatterAsistenciaTardanzas: chartData.scatterAsistenciaTardanzas,
      histogramTardanzas: chartData.histogramTardanzas,
      saturdayAttendance: chartData.saturdayAttendance,
      monthlyTardanzas: chartData.monthlyTardanzas,
      pieEstados: chartData.pieEstados,
      pieClusters: chartData.pieClusters,
      lineAsistenciaMensual: chartData.lineAsistenciaMensual,
      barTopTardones: chartData.barTopTardones,
      heatmapClusterMes: chartData.heatmapClusterMes
    },
    metadata: {
      totalMiembros: members.length,
      totalAsambleas: assemblies.length,
      fechaCorte: getLimaDateStr(),
      assembledAt: new Date().toISOString()
    }
  };
}

/* ════════════════════════════════════════════════════════════════
   11. PIPELINE COMPLETO (Para usar en metricas.html)
   ═══════════════════════════════════════════════════════════════ */

/**
 * Pipeline completo: carga datos → calcula todo → retorna objeto listo para UI
 * @param {Object} params - { db, year?, asOfDate? }
 * @returns {Promise<Object>} { memberMetrics, globalKPIs, chartData, alerts }
 */
export async function runMetricsPipeline({ db, firestoreApi, year = new Date().getFullYear(), asOfDate }) {
  const data = await loadMetricsData({ db, firestoreApi, year, asOfDate });
  return runMetricsPipelineFromData(data, year);
}

export function runMetricsPipelineFromData(data, year = Number(data.yearStr)) {
  const evaluationDate = getEvaluationDateForYear(year, data.asOfDate);
  const memberMetrics = data.members.map(m => computeMemberMetrics(
    m, data.assemblies, data.attendanceMap, data.kahootHistory, data.rankingGlobal, evaluationDate
  ));

  const clustered = computeClusters(memberMetrics);
  const globalKPIs = computeGlobalKPIs(clustered, data.assemblies);
  const chartData = prepareChartData(clustered, data.assemblies, data.attendanceMap);

  // Flatten attendanceMap for histogram chart (raw tardanza records)
  const attendanceRecords = [];
  data.attendanceMap.forEach((fechaMap, memberId) => {
    fechaMap.forEach(record => {
      if (record.presente === true && record.esTardanza === true) {
        attendanceRecords.push({
          memberId,
          fecha: record.fecha,
          tardanzaMinutos: record.tardanzaMinutos ?? null,
          esTardanza: true
        });
      }
    });
  });

  return {
    year: data.yearStr,
    memberMetrics: clustered,
    globalKPIs,
    chartData,
    attendanceRecords,
    alerts: globalKPIs.alertas,
    metadata: {
      totalMiembros: data.members.length,
      totalAsambleas: data.assemblies.length,
      generatedAt: new Date().toISOString()
    }
  };
}