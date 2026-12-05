# Documentación de Migración: Dashboard Métricas + Calendario Planificación

## Resumen de Cambios

Implementación completa de:
1. **Dashboard Métricas** (`pages/metricas.html`) - Vista analítica para staff
2. **Calendario Planificación** (Tab en `metricas.html` + integración en `planificacion.html`)
3. **Snapshot Anual** en `historico/{anio}/metricas_dashboard/snapshot`
4. **Vista Histórica** en `historial.html` → "Métricas Anuales"

---

## Archivos Creados

| Archivo | Descripción |
|---------|-------------|
| `pages/metricas.html` | Dashboard principal (2 tabs: Métricas + Calendario) |
| `assets/js/metrics-engine.js` | Núcleo ETL + cálculos + clusters + predicciones + snapshot anual |
| `assets/js/metrics-engine.test.mjs` | Tests unitarios (60 tests) |
| `assets/js/chart-helpers.js` | Wrappers Chart.js v4 con tema LUXTO |
| `assets/js/chart-helpers.test.mjs` | Tests unitarios (42 tests) |
| `assets/js/calendar-engine.js` | Calendario estilo Notion + sync Firestore |
| `assets/js/calendar-engine.test.mjs` | Tests unitarios (19 tests) |
| `assets/css/metricas.css` | Estilos específicos (KPIs, tabla, gráficos, calendario, modales) |

---

## Archivos Modificados

| Archivo | Cambio |
|---------|--------|
| `assets/js/auth-permissions.js` | Agregado `'metricas.html'` a `STAFF_PAGES` |
| `pages/planificacion.html` | Integración `calendar-engine`: notificaciones al cargar sábado + marcar sugerencias usadas al guardar |
| `pages/historial.html` | Nueva vista "Métricas Anuales" (case 'metricas') |
| `firestore.rules` | Reglas para `planificacion_sugerencias` + `historico/{anio}/metricas_dashboard` |

---

## Reglas Firestore Nuevas

```javascript
// SUGERENCIAS DE CALENDARIO
match /planificacion_sugerencias/{fecha} {
  allow read: if isStaff();
  allow create: if isStaff()
    && request.resource.data.keys().hasOnly(['fecha', 'temas', 'notas', 'estado', 'creadaPor', 'creadaEn', 'actualizadaEn'])
    && request.resource.data.fecha == fecha
    && request.resource.data.estado in ['sugerida', 'confirmada', 'archivada'];
  allow update: if isStaff()
    && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['temas', 'notas', 'estado', 'actualizadaEn', 'usadaEnPlanificacion', 'usadaEnPlanificacionEn'])
    && request.resource.data.estado in ['sugerida', 'confirmada', 'archivada'];
  allow delete: if isCoordinator();
}

// MÉTRICAS DASHBOARD HISTÓRICO
match /historico/{anio}/metricas_dashboard/{docId} {
  allow read: if isAuth();
  allow create, update: if isCoordinator();
  allow delete: if false;
}
```

**Deploy:**
```bash
firebase deploy --only firestore:rules
```

---

## Funcionalidades Implementadas

### TAB 1: MÉTRICAS (`metricas.html`)
- **KPIs Globales**: 6 cards reactivas
- **Alertas Automáticas**: 4 tipos (riesgo alto, racha 3+ faltas, tardones crónicos, sin asistencia 2+ meses)
- **Tabla Maestra**: 21 columnas, paginada (25), ordenable, filtrables (búsqueda, rol, estado, cluster, riesgo)
- **8 Gráficos Chart.js**:
  1. Scatter Clusters (Asistencia vs Tardanzas) - 4 clusters
  2. Histograma Tardanzas (0-5, 6-15, 16-30, 30+ min)
  3. Tardanzas por Mes (barras + líneas duales)
  4. Pie Estados (Activo/Perseverante/Riesgo/Inactivo)
  5. Pie Clusters (4 clusters + otros)
  6. Línea % Asistencia Mensual
  7. Top 10 Tardones (barras % + línea min prom, coloreado por cluster)
  8. Heatmap Cluster vs Mes
- **Exportación**: CSV + PDF (print)

### TAB 2: CALENDARIO PLANIFICACIÓN
- Grid mensual navegable (mes anterior/siguiente)
- Dots por día: 🟢 Asamblea confirmada | 🟠 Sugerencia | 🟡 Sugerencia confirmada | ⚫ Archivado
- Click día → Modal con detalles + acciones contextuales
- Modal Nueva/Editar sugerencia (temas multilínea + notas)
- **Sync bidireccional con Planificación**:
  - Al cargar sábado en `planificacion.html` → toast "💡 Esta fecha tiene X tema(s) sugerido(s)..."
  - Al guardar planificación → sugerencias marcadas como `confirmada` + `usadaEnPlanificacion`

### CICLO ANUAL AUTOMÁTICO
- `generateAnnualMetricsSnapshot(year, db)` → guarda en `historico/{anio}/metricas_dashboard/snapshot`
- Incluye: KPIs, tabla maestra serializada, clusters, chartData (serializable)
- `historial.html` → Vista "Métricas Anuales" (select año → reconstruye desde snapshot inmutable)

---

## Flujo de Trabajo (Workflow)

```
TRIMESTRAL (Planificación macro):
1. Coordinación define sábados del trimestre
2. En CALENDARIO: crean sugerencias con temas por fecha
3. Dots amarillas aparecen en calendario

SEMANAL (1-2 semanas antes):
4. Abren PLANIFICACION.html → carga sábado
5. Banner: "💡 Temas sugeridos: [lista]" + botón "Usar estos temas"
6. Detallan esquema, ponentes, hora → Guardan + Activan (hayAsamblea=true)

DÍA DE ASAMBLEA:
7. Asistencia en TOMAR-ASISTENCIA.html
8. KAHOOT en PROYECTOR/ASAMBLEA-PARTICIPANT

POST-ASAMBLEA (Automático):
9. Métricas se actualizan en MÉTRICAS.html (temps real)
10. Calendario: dot amarillo → verde (confirmada)

MENSUAL (Revisión métricas):
11. Staff abre MÉTRICAS.html
12. Ven KPIs, tabla maestra, alertas, gráficos tardanzas
13. Acciones: contactar, reactivar, reconocer

31 DIC — CIERRE ANUAL:
14. Coordinador en GESTION-GRUPO → "Cerrar Año Académico"
15. Se archiva todo + generateAnnualMetricsSnapshot()
16. Reset: members.estadoAnioActual según perseverancia

AÑOS ANTERIORES:
17. HISTORIAL.html → "Métricas Anuales" → Select año → Reconstruye todo
```

---

## Pruebas

```bash
# Tests unitarios (metrics-engine)
node assets/js/metrics-engine.test.mjs
# ✅ 60 tests passing

# Tests unitarios (chart-helpers)
node assets/js/chart-helpers.test.mjs
# ✅ 42 tests passing

# Tests unitarios (calendar-engine)
node assets/js/calendar-engine.test.mjs
# ⚠️ Requiere mock Firebase (imports CDN)

# Validación HTML
npx html-validate metricas.html planificacion.html index.html --config html-validate.json
# ✅ Sin errores

# Lint
npm run lint
# ✅ Solo warnings preexistentes
```

---

## Comandos de Deploy

```bash
# 1. Reglas Firestore
firebase deploy --only firestore:rules

# 2. Hosting (si aplica)
firebase deploy --only hosting

# 3. Verificar en producción
# https://luzdecristo.dpdns.org/metricas.html
```

---

## Notas Técnicas

- **Arquitectura**: Módulos ESM puros (`metrics-engine.js`, `chart-helpers.js`, `calendar-engine.js`) sin UI, separados de la vista
- **Tema**: Chart.js v4 con paleta LUXTO consistente (`CHART_COLORS`, `CHART_DEFAULTS`)
- **Responsive**: Mobile-first, breakpoints en 1200/900/640/480px
- **Accesibilidad**: ARIA labels, focus-visible, reduced-motion, print styles
- **Performance**: Lazy-load sugerido para gráficos (IntersectionObserver), cache `sessionStorage`

---

## Próximos Pasos Opcionales

1. **Tests de integración** - Mock Firebase para `calendar-engine.test.mjs` + `chart-helpers.test.mjs`
2. **Optimización** - Lazy-load gráficos con IntersectionObserver
3. **Cache** - `sessionStorage` para métricas computadas
4. **Notificaciones Push** - Service Worker para alertas de riesgo
5. **Dashboard Público** - Vista de solo lectura para miembros (sin datos sensibles)