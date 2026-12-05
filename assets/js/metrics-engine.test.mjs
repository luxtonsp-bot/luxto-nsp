import assert from 'node:assert/strict';
import {
  classifyPuntualidad,
  computeTrend,
  assignCluster,
  getClusterLabel,
  getClusterColor,
  computeClusters,
  computeRiskScore,
  getRiskLevel,
  getMonthsInRange,
  computeMemberMetrics,
  loadMetricsData,
  subscribeMetricsPipeline,
  prepareChartData,
  prepareHistogramTardanzas
} from './metrics-engine.js';

console.log('🧪 Running metrics-engine tests...\n');

function createFirestoreApi(snapshots) {
  const createReference = (...path) => ({ path });
  let getDocCalls = 0;
  return {
    get getDocCalls() { return getDocCalls; },
    collection: (_db, ...path) => createReference(...path),
    doc: (_db, ...path) => createReference(...path),
    query: (reference, ...constraints) => ({ ...reference, constraints }),
    where: (...constraint) => constraint,
    getDocs: async (reference) => {
      const result = snapshots[reference.path.join('/')];
      if (result instanceof Error) throw result;
      return result;
    },
    getDoc: async () => {
      getDocCalls++;
      return { exists: () => false, data: () => ({}) };
    }
  };
}

function createSnapshot(entries = []) {
  const docs = entries.map(({ id, data }) => ({ id, data: () => data }));
  return {
    docs,
    forEach(callback) {
      docs.forEach(callback);
    }
  };
}

// ═══════════════════════════════════════════════════════════════
// TESTS: classifyPuntualidad
// ═══════════════════════════════════════════════════════════════
{
  console.log('▶ classifyPuntualidad');

  // Sin datos
  assert.equal(classifyPuntualidad(0, 0, 0), 'SIN_DATOS', '0 presentes → SIN_DATOS');

  // Puntual
  assert.equal(classifyPuntualidad(10, 0, 0), 'PUNTUAL', '10 presentes, 0 tardanzas → PUNTUAL');

  // Ocasional (≤20% tardanzas, ≤15 min prom)
  assert.equal(classifyPuntualidad(10, 1, 10), 'OCASIONAL', '10% tardanzas, 10 min → OCASIONAL');
  assert.equal(classifyPuntualidad(10, 2, 15), 'OCASIONAL', '20% tardanzas, 15 min → OCASIONAL');

  // Tardón moderado (≤50% tardanzas)
  assert.equal(classifyPuntualidad(10, 3, 10), 'TARDÓN_MODERADO', '30% tardanzas → TARDÓN_MODERADO');
  assert.equal(classifyPuntualidad(10, 5, 20), 'TARDÓN_MODERADO', '50% tardanzas → TARDÓN_MODERADO');

  // Crónico (>50% tardanzas)
  assert.equal(classifyPuntualidad(10, 6, 10), 'CRÓNICO', '60% tardanzas → CRÓNICO');
  assert.equal(classifyPuntualidad(10, 8, 5), 'CRÓNICO', '80% tardanzas → CRÓNICO');

  // Edge: min promedio alto pero % bajo
  assert.equal(classifyPuntualidad(10, 2, 25), 'TARDÓN_MODERADO', '20% tardanzas pero 25 min prom → TARDÓN_MODERADO');

  console.log('  ✅ 9 tests passed\n');
}

// ═══════════════════════════════════════════════════════════════
// TESTS: computeTrend
// ═══════════════════════════════════════════════════════════════
{
  console.log('▶ computeTrend');

  // Insuficientes datos
  assert.equal(computeTrend([]), 0, 'empty → 0');
  assert.equal(computeTrend([5]), 0, 'single value → 0');

  // Mejora (pendiente negativa)
  const improving = computeTrend([20, 18, 15, 12, 10]);
  assert.ok(improving < 0, 'decreasing values → negative slope');

  // Empeora (pendiente positiva)
  const worsening = computeTrend([5, 8, 12, 18, 25]);
  assert.ok(worsening > 0, 'increasing values → positive slope');

  // Estable
  const stable = computeTrend([10, 10, 10, 10, 10]);
  assert.equal(stable, 0, 'constant values → 0 slope');

  console.log('  ✅ 5 tests passed\n');
}

// ═══════════════════════════════════════════════════════════════
// TESTS: assignCluster (4 Clusters principales)
// ═══════════════════════════════════════════════════════════════
{
  console.log('▶ assignCluster');

  // 🟢 Comprometidos Puntuales: alta asistencia, bajas tardanzas
  assert.equal(assignCluster(90, 10), 'comprometidos_puntuales');
  assert.equal(assignCluster(80, 0), 'comprometidos_puntuales');
  assert.equal(assignCluster(85, 19), 'comprometidos_puntuales');

  // 🟡 Comprometidos Tardones: alta asistencia, altas tardanzas
  assert.equal(assignCluster(90, 50), 'comprometidos_tardones');
  assert.equal(assignCluster(80, 60), 'comprometidos_tardones');
  assert.equal(assignCluster(95, 80), 'comprometidos_tardones');

  // 🟠 Intermitentes Puntuales: media asistencia, bajas tardanzas
  assert.equal(assignCluster(60, 10), 'intermitentes_puntuales');
  assert.equal(assignCluster(40, 5), 'intermitentes_puntuales');
  assert.equal(assignCluster(75, 19), 'intermitentes_puntuales');

  // 🔴 En Riesgo: baja asistencia, altas tardanzas
  assert.equal(assignCluster(30, 80), 'en_riesgo');
  assert.equal(assignCluster(20, 50), 'en_riesgo');
  assert.equal(assignCluster(39, 50), 'en_riesgo');

  // ⚫ Inactivos: muy baja asistencia
  assert.equal(assignCluster(20, 10), 'inactivos');
  assert.equal(assignCluster(0, 0), 'inactivos');
  assert.equal(assignCluster(35, 15), 'inactivos');

  // Otros (casos borde)
  assert.equal(assignCluster(50, 30), 'otros');

  console.log('  ✅ 16 tests passed\n');
}

// ═══════════════════════════════════════════════════════════════
// TESTS: getClusterLabel / getClusterColor
// ═══════════════════════════════════════════════════════════════
{
  console.log('▶ getClusterLabel / getClusterColor');

  assert.equal(getClusterLabel('comprometidos_puntuales'), '🟢 Comprometidos Puntuales');
  assert.equal(getClusterLabel('comprometidos_tardones'), '🟡 Comprometidos Tardones');
  assert.equal(getClusterLabel('intermitentes_puntuales'), '🟠 Intermitentes Puntuales');
  assert.equal(getClusterLabel('en_riesgo'), '🔴 En Riesgo');
  assert.equal(getClusterLabel('inactivos'), '⚫ Inactivos');
  assert.equal(getClusterLabel('otros'), '⚪ Otros');

  assert.equal(getClusterColor('comprometidos_puntuales'), '#2dba6f');
  assert.equal(getClusterColor('comprometidos_tardones'), '#F5C518');
  assert.equal(getClusterColor('intermitentes_puntuales'), '#C4703A');
  assert.equal(getClusterColor('en_riesgo'), '#e03c3c');
  assert.equal(getClusterColor('inactivos'), '#8d8478');

  console.log('  ✅ 11 tests passed\n');
}

// ═══════════════════════════════════════════════════════════════
// TESTS: computeClusters
// ═══════════════════════════════════════════════════════════════
{
  console.log('▶ computeClusters');

  const metrics = [
    { memberId: '1', nombre: 'Ana', pctAsistencia: 90, pctTardanzas: 10 },
    { memberId: '2', nombre: 'Carlos', pctAsistencia: 85, pctTardanzas: 60 },
    { memberId: '3', nombre: 'Beatriz', pctAsistencia: 60, pctTardanzas: 10 },
    { memberId: '4', nombre: 'David', pctAsistencia: 30, pctTardanzas: 80 },
    { memberId: '5', nombre: 'Elena', pctAsistencia: 20, pctTardanzas: 5 },
    { memberId: '6', nombre: 'Felipe', pctAsistencia: 50, pctTardanzas: 30 } // otros
  ];

  const clustered = computeClusters(metrics);

  assert.equal(clustered[0].cluster, 'comprometidos_puntuales');
  assert.equal(clustered[0].clusterLabel, '🟢 Comprometidos Puntuales');
  assert.equal(clustered[0].clusterColor, '#2dba6f');

  assert.equal(clustered[1].cluster, 'comprometidos_tardones');
  assert.equal(clustered[1].clusterLabel, '🟡 Comprometidos Tardones');

  assert.equal(clustered[2].cluster, 'intermitentes_puntuales');

  assert.equal(clustered[3].cluster, 'en_riesgo');
  assert.equal(clustered[3].clusterLabel, '🔴 En Riesgo');

  assert.equal(clustered[4].cluster, 'inactivos');

  assert.equal(clustered[5].cluster, 'otros');

  // Verificar que no muta el original
  assert.equal(metrics[0].cluster, undefined);

  console.log('  ✅ 9 tests passed\n');
}

{
  console.log('▶ K-means behavior groups are deterministic and separate no-data members');
  const metrics = [
    { memberId: 'low-a', totalEvaluables: 10, pctAsistencia: 10, pctTardanzas: 0, minTardanzaPromedio: 0 },
    { memberId: 'low-b', totalEvaluables: 10, pctAsistencia: 15, pctTardanzas: 0, minTardanzaPromedio: 0 },
    { memberId: 'mid-a', totalEvaluables: 10, pctAsistencia: 50, pctTardanzas: 20, minTardanzaPromedio: 5 },
    { memberId: 'mid-b', totalEvaluables: 10, pctAsistencia: 55, pctTardanzas: 20, minTardanzaPromedio: 5 },
    { memberId: 'high-punctual-a', totalEvaluables: 10, pctAsistencia: 90, pctTardanzas: 5, minTardanzaPromedio: 1 },
    { memberId: 'high-punctual-b', totalEvaluables: 10, pctAsistencia: 95, pctTardanzas: 0, minTardanzaPromedio: 2 },
    { memberId: 'high-late-a', totalEvaluables: 10, pctAsistencia: 90, pctTardanzas: 70, minTardanzaPromedio: 20 },
    { memberId: 'high-late-b', totalEvaluables: 10, pctAsistencia: 85, pctTardanzas: 65, minTardanzaPromedio: 15 },
    { memberId: 'new-member', totalEvaluables: 0, pctAsistencia: 0, pctTardanzas: 0, minTardanzaPromedio: 0 }
  ];

  const clustered = computeClusters(metrics);
  const byId = new Map(clustered.map(member => [member.memberId, member]));
  const modelGroups = new Set(clustered
    .filter(member => member.memberId !== 'new-member')
    .map(member => member.mlCluster));

  assert.equal(modelGroups.size, 4);
  assert.equal(byId.get('low-a').mlCluster, byId.get('low-b').mlCluster);
  assert.equal(byId.get('mid-a').mlCluster, byId.get('mid-b').mlCluster);
  assert.equal(byId.get('high-punctual-a').mlCluster, byId.get('high-punctual-b').mlCluster);
  assert.equal(byId.get('high-late-a').mlCluster, byId.get('high-late-b').mlCluster);
  assert.equal(byId.get('new-member').mlCluster, 'ml_sin_datos');
  assert.match(byId.get('high-late-a').mlClusterLabel, /^ML \d+ · /);

  const reversed = computeClusters([...metrics].reverse());
  const reversedById = new Map(reversed.map(member => [member.memberId, member]));
  assert.deepEqual(
    [...byId].map(([memberId, member]) => [memberId, member.mlCluster]).sort(),
    [...reversedById].map(([memberId, member]) => [memberId, member.mlCluster]).sort()
  );
}

// ═══════════════════════════════════════════════════════════════
// TESTS: computeRiskScore / getRiskLevel
// ═══════════════════════════════════════════════════════════════
{
  console.log('▶ computeRiskScore / getRiskLevel');

  // Caso estable: 100% asistencia, 0% tardanzas, sin rachas
  const estable = computeRiskScore({ pctAsistencia: 100, pctTardanzas: 0, rachaAusentes: 0, mesesSinAsistir: 0, tardanzasRecientes: 0 });
  assert.equal(estable, 0);
  assert.equal(getRiskLevel(estable), 'ESTABLE');

  // Caso bajo: 60% asistencia, 30% tardanzas
  const bajo = computeRiskScore({ pctAsistencia: 60, pctTardanzas: 30, rachaAusentes: 0, mesesSinAsistir: 0, tardanzasRecientes: 0 });
  assert.ok(bajo > 0 && bajo < 40);
  assert.equal(getRiskLevel(bajo), 'BAJO');

  // Caso medio: 50% asistencia, 40% tardanzas, 1 racha
  const medio = computeRiskScore({ pctAsistencia: 50, pctTardanzas: 40, rachaAusentes: 1, mesesSinAsistir: 0, tardanzasRecientes: 1 });
  assert.ok(medio >= 20 && medio < 70);
  assert.equal(getRiskLevel(medio), 'MEDIO');

  // Caso alto: 30% asistencia, 60% tardanzas, 3 rachas, 1 mes sin venir
  const alto = computeRiskScore({ pctAsistencia: 30, pctTardanzas: 60, rachaAusentes: 3, mesesSinAsistir: 1, tardanzasRecientes: 2 });
  assert.ok(alto >= 70);
  assert.equal(getRiskLevel(alto), 'ALTO');

  // Cap a 100
  const maxed = computeRiskScore({ pctAsistencia: 0, pctTardanzas: 100, rachaAusentes: 10, mesesSinAsistir: 5, tardanzasRecientes: 10 });
  assert.equal(maxed, 100);

  console.log('  ✅ 6 tests passed\n');
}

// ═══════════════════════════════════════════════════════════════
// TESTS: getMonthsInRange
// ═══════════════════════════════════════════════════════════════
{
  console.log('▶ getMonthsInRange');

  const assemblies = [
    { fecha: '2026-01-10' },
    { fecha: '2026-02-14' },
    { fecha: '2026-03-07' },
    { fecha: '2026-04-11' }
  ];

  const months = getMonthsInRange(assemblies);
  assert.deepEqual(months, ['2026-01', '2026-02', '2026-03', '2026-04']);

  // Año nuevo
  const assemblies2 = [
    { fecha: '2026-12-01' },
    { fecha: '2027-01-15' },
    { fecha: '2027-02-20' }
  ];
  const months2 = getMonthsInRange(assemblies2);
  assert.deepEqual(months2, ['2026-12', '2027-01', '2027-02']);

  // Vacío
  assert.deepEqual(getMonthsInRange([]), []);

  console.log('  ✅ 3 tests passed\n');
}

{
  console.log('▶ selected historical year');
  const memberAttendance = new Map([
    ['2025-03-15', { presente: true, esTardanza: false }]
  ]);
  const metrics = computeMemberMetrics(
    {
      memberId: 'member-2025',
      fechaPrimeraAsamblea: '2025-01-01',
      ultimaAsistencia: '2026-02-01'
    },
    [{ fecha: '2025-03-15' }],
    new Map([['member-2025', memberAttendance]]),
    [],
    {},
    new Date('2025-12-31T12:00:00.000Z')
  );

  assert.equal(metrics.totalEvaluables, 1);
  assert.equal(metrics.presentes, 1);
  assert.equal(metrics.pctAsistencia, 100);
  assert.equal(metrics.ultimaAsistencia, '2025-03-15');
}

{
  console.log('▶ scatter chart uses learned cluster colors');
  const { scatterAsistenciaTardanzas } = prepareChartData(
    [{
      memberId: 'member-1',
      nombre: 'Ana',
      pctAsistencia: 90,
      pctTardanzas: 10,
      totalEvaluables: 4,
      minTardanzaPromedio: 12,
      presentes: 4,
      tardanzas: 1
    }],
    [{ fecha: '2026-01-15' }]
  );
  const dataset = scatterAsistenciaTardanzas.datasets[0];
  assert.equal(dataset.backgroundColor, '#4A8FA8CC');
  assert.equal(dataset.borderColor, '#4A8FA8');
  assert.equal(dataset.data[0].r, 8);
  assert.equal(dataset.data[0].totalEvaluables, 4);
  assert.equal(dataset.data[0].y, 12);
  assert.equal(scatterAsistenciaTardanzas.options.scales.y.title.text, 'Minutos promedio de tardanza');
  assert.equal(scatterAsistenciaTardanzas.options.scales.y.ticks.callback(10), '10 min');
}

{
  console.log('▶ monthly tardiness charts contain monthly counts');
  const { monthlyTardanzas, barTopTardones, heatmapClusterMes } = prepareChartData(
    [{
      memberId: 'member-1',
      nombre: 'Ana Alfaro',
      pctAsistencia: 90,
      pctTardanzas: 50,
      totalEvaluables: 5,
      presentes: 4,
      tardanzas: 2,
      minTardanzaPromedio: 12,
      monthlyPresentes: { '2026-01': 4 },
      monthlyTardanzas: { '2026-01': 2 },
      monthlyEvaluables: { '2026-01': 5 }
    }],
    [{ fecha: '2026-01-15' }]
  );

  assert.deepEqual(monthlyTardanzas.datasets[0].data, [2]);
  assert.equal(monthlyTardanzas.datasets.length, 1);
  assert.equal(monthlyTardanzas.datasets[0].type, 'bar');
  const topTardyDetails = barTopTardones.datasets[0].details[0];
  assert.equal(topTardyDetails.nombre, 'Ana Alfaro');
  assert.equal(topTardyDetails.tardanzas, 2);
  assert.equal(topTardyDetails.presentes, 4);
  assert.equal(topTardyDetails.minutosPromedio, 12);
  assert.match(topTardyDetails.mlClusterLabel, /^ML \d+ · /);
  assert.equal(barTopTardones.datasets[0].backgroundColor[0], '#4A8FA8');
  assert.equal(heatmapClusterMes.yLabels.length, 1);
  assert.match(heatmapClusterMes.yLabels[0], /^ML \d+$/);
  assert.equal(heatmapClusterMes.data[0][0], 80);
  assert.equal(heatmapClusterMes.maxValue, 100);
}

{
  console.log('▶ tardiness histogram and attendance by Saturday');
  const attendanceMap = new Map([
    ['member-1', new Map([
      ['2026-01-03', { presente: true, esTardanza: true, tardanzaMinutos: 11 }],
      ['2026-01-10', { presente: true, esTardanza: true, tardanzaMinutos: 15 }],
      ['2026-01-17', { presente: true, esTardanza: true, tardanzaMinutos: 24 }],
      ['2026-01-24', { presente: false, esTardanza: true, tardanzaMinutos: 50 }],
      ['2026-01-31', { presente: true, esTardanza: false, tardanzaMinutos: 8 }],
      ['2026-02-01', { presente: true, esTardanza: true, tardanzaMinutos: -2 }],
      ['2026-02-02', { presente: true, esTardanza: true, tardanzaMinutos: '' }]
    ])],
    ['member-2', new Map([
      ['2026-01-03', { presente: true, esTardanza: false, tardanzaMinutos: 0 }],
      ['2026-01-10', { presente: false, esTardanza: false, tardanzaMinutos: null }],
      ['2026-01-17', { presente: true, esTardanza: false, tardanzaMinutos: 0 }],
      ['2026-01-24', { presente: true, esTardanza: false, tardanzaMinutos: 0 }]
    ])]
  ]);
  const histogram = prepareHistogramTardanzas(attendanceMap);

  assert.deepEqual(histogram.labels, ['10–<15 min', '15–<20 min', '20–<25 min']);
  assert.deepEqual(histogram.datasets[0].data, [1, 1, 1]);
  assert.equal(histogram.total, 3);
  assert.deepEqual(prepareHistogramTardanzas(new Map()), {
    labels: [],
    datasets: [{ label: 'Frecuencia', data: [] }],
    total: 0
  });

  const chartData = prepareChartData([], [
    { fecha: '2026-01-03' },
    { fecha: '2026-01-10' },
    { fecha: '2026-01-17' },
    { fecha: '2026-01-24' },
    { fecha: '2026-01-31' },
    { fecha: '2026-02-01' }
  ], attendanceMap);
  assert.deepEqual(chartData.saturdayAttendance.dates, [
    '2026-01-03', '2026-01-10', '2026-01-17', '2026-01-24', '2026-01-31'
  ]);
  assert.deepEqual(chartData.saturdayAttendance.counts, [2, 1, 2, 1, 1]);
}

{
  console.log('▶ behavior charts follow ML groups and exclude no-data members from the heatmap');
  const behaviorMembers = [
    {
      memberId: 'active-risk', estadoAnioActual: 'activo', riskLevel: 'ALTO',
      totalEvaluables: 10, pctAsistencia: 95, pctTardanzas: 0, minTardanzaPromedio: 1,
      monthlyPresentes: { '2026-01': 9 }, monthlyEvaluables: { '2026-01': 10 }
    },
    {
      memberId: 'perseverant', estadoAnioActual: 'perseverante', riskLevel: 'ESTABLE',
      totalEvaluables: 10, pctAsistencia: 75, pctTardanzas: 60, minTardanzaPromedio: 30,
      monthlyPresentes: { '2026-01': 7 }, monthlyEvaluables: { '2026-01': 10 }
    },
    {
      memberId: 'inactive', estadoAnioActual: 'inactivo', riskLevel: 'ALTO',
      totalEvaluables: 10, pctAsistencia: 35, pctTardanzas: 10, minTardanzaPromedio: 2,
      monthlyPresentes: { '2026-01': 3 }, monthlyEvaluables: { '2026-01': 10 }
    },
    {
      memberId: 'active', estadoAnioActual: 'activo', riskLevel: 'ESTABLE',
      totalEvaluables: 10, pctAsistencia: 50, pctTardanzas: 35, minTardanzaPromedio: 12,
      monthlyPresentes: { '2026-01': 5 }, monthlyEvaluables: { '2026-01': 10 }
    },
    {
      memberId: 'new', estadoAnioActual: 'inactivo', riskLevel: 'ESTABLE',
      totalEvaluables: 0, pctAsistencia: 0, pctTardanzas: 0, minTardanzaPromedio: 0
    }
  ];
  const clusteredMembers = computeClusters(behaviorMembers);
  const { pieEstados, pieClusters, heatmapClusterMes } = prepareChartData(
    clusteredMembers,
    [{ fecha: '2026-01-15' }]
  );
  const mlGroups = [...new Map(clusteredMembers.map(member => [
    member.mlCluster,
    { key: member.mlCluster, label: member.mlClusterLabel, color: member.mlClusterColor }
  ])).values()].sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }));
  const heatmapGroups = mlGroups.filter(group => group.key !== 'ml_sin_datos');

  assert.deepEqual(pieEstados.datasets[0].data, [1, 1, 1, 2]);
  assert.deepEqual(pieClusters.labels, mlGroups.map(group => group.label));
  assert.deepEqual(pieClusters.datasets[0].data, mlGroups.map(group => (
    clusteredMembers.filter(member => member.mlCluster === group.key).length
  )));
  assert.deepEqual(pieClusters.datasets[0].backgroundColor, mlGroups.map(group => group.color));
  assert.ok(pieClusters.labels.some(label => label === 'Sin datos evaluables'));
  assert.deepEqual(heatmapClusterMes.yLabels, heatmapGroups.map(group => group.key.replace(/^ml_/, 'ML ')));
  assert.deepEqual(heatmapClusterMes.colors, heatmapGroups.map(group => group.color));
  assert.deepEqual(heatmapClusterMes.data, heatmapGroups.map(group => {
    const members = clusteredMembers.filter(member => member.mlCluster === group.key);
    const presentCount = members.reduce((sum, member) => sum + (member.monthlyPresentes?.['2026-01'] || 0), 0);
    const evaluableCount = members.reduce((sum, member) => sum + (member.monthlyEvaluables?.['2026-01'] || 0), 0);
    return [Math.round((presentCount / evaluableCount) * 100)];
  }));
}

{
  console.log('▶ inactive members are included in metric extraction');
  const memberSnapshot = {
    forEach(callback) {
      callback({ id: 'inactive-member', data: () => ({ estadoAnioActual: 'inactivo' }) });
    }
  };
  const emptySnapshot = { forEach() {}, docs: [] };
  const firestoreApi = createFirestoreApi({
    members: memberSnapshot,
    asambleas: emptySnapshot,
    'historico/2025/asambleas_kahoot': emptySnapshot,
    rankingGlobal: emptySnapshot
  });

  const data = await loadMetricsData({
    db: {},
    firestoreApi,
    year: 2025,
    asOfDate: '2025-12-31'
  });
  assert.equal(data.members.length, 1);
  assert.equal(data.members[0].estadoAnioActual, 'inactivo');
}

{
  console.log('▶ attendance UID mapping avoids redundant Firestore reads');
  const date = '2025-01-04';
  const firestoreApi = createFirestoreApi({
    members: createSnapshot([{
      id: 'member-1',
      data: { uid: 'auth-1', fechaIngresoGrupo: '2024-01-01' }
    }]),
    asambleas: createSnapshot([{ id: date, data: { fecha: date, hayAsamblea: true } }]),
    'historico/2025/asambleas_kahoot': createSnapshot(),
    rankingGlobal: createSnapshot(),
    [`asistencia/2025/${date}`]: createSnapshot([{
      id: 'auth-1',
      data: { presente: true, esTardanza: false }
    }])
  });

  const data = await loadMetricsData({
    db: {},
    firestoreApi,
    year: 2025,
    asOfDate: '2025-12-31'
  });

  assert.equal(firestoreApi.getDocCalls, 0);
  assert.equal(data.attendanceMap.get('member-1').get(date).presente, true);
}

{
  console.log('▶ live metrics recalculate on attendance changes and release listeners');
  const date = '2025-01-04';
  const emptySnapshot = createSnapshot();
  const snapshots = {
    members: createSnapshot([{
      id: 'member-1',
      data: { uid: 'auth-1', nombre: 'Ana', fechaIngresoGrupo: '2024-01-01' }
    }]),
    asambleas: createSnapshot([{ id: date, data: { fecha: date, hayAsamblea: true } }]),
    'historico/2025/asambleas_kahoot': emptySnapshot,
    rankingGlobal: emptySnapshot,
    [`asistencia/2025/${date}`]: createSnapshot([{
      id: 'auth-1',
      data: { presente: true, esTardanza: false }
    }])
  };
  const listeners = new Map();
  const firestoreApi = {
    collection: (_db, ...path) => ({ path }),
    doc: (_db, ...path) => ({ path }),
    query: (reference, ...constraints) => ({ ...reference, constraints }),
    where: (...constraint) => constraint,
    getDoc: async () => ({ exists: () => false, data: () => ({}) }),
    onSnapshot(reference, onNext) {
      const key = reference.path.join('/');
      listeners.set(key, onNext);
      queueMicrotask(() => onNext(snapshots[key] || emptySnapshot));
      return () => listeners.delete(key);
    }
  };

  let resolveNextResult;
  let rejectNextResult;
  const waitForNextResult = () => new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Timed out waiting for live metrics')), 2000);
    resolveNextResult = result => {
      clearTimeout(timeout);
      resolve(result);
    };
    rejectNextResult = error => {
      clearTimeout(timeout);
      reject(error);
    };
  });
  const stop = subscribeMetricsPipeline({
    db: {},
    firestoreApi,
    year: 2025,
    asOfDate: '2025-12-31',
    onData: result => {
      if (!resolveNextResult) return;
      const resolve = resolveNextResult;
      resolveNextResult = null;
      rejectNextResult = null;
      resolve(result);
    },
    onError: error => {
      if (!rejectNextResult) throw error;
      const reject = rejectNextResult;
      resolveNextResult = null;
      rejectNextResult = null;
      reject(error);
    }
  });

  const initialResult = await waitForNextResult();
  assert.equal(initialResult.memberMetrics[0].presentes, 1);
  assert.ok(listeners.has(`asistencia/2025/${date}`));

  const updatedResultPromise = waitForNextResult();
  listeners.get(`asistencia/2025/${date}`)(createSnapshot([{
    id: 'auth-1',
    data: { presente: false, esTardanza: false }
  }]));
  const updatedResult = await updatedResultPromise;
  assert.equal(updatedResult.memberMetrics[0].presentes, 0);

  stop();
  assert.equal(listeners.size, 0);
}

{
  console.log('▶ Firestore read errors identify the denied collection');
  const emptySnapshot = { forEach() {}, docs: [] };
  const firestoreApi = createFirestoreApi({
    members: emptySnapshot,
    asambleas: emptySnapshot,
    'historico/2025/asambleas_kahoot': emptySnapshot,
    rankingGlobal: new Error('Missing or insufficient permissions.')
  });

  await assert.rejects(
    loadMetricsData({ db: {}, firestoreApi, year: 2025, asOfDate: '2025-12-31' }),
    error => {
      assert.match(error.message, /rankingGlobal/);
      assert.match(error.cause.message, /Missing or insufficient permissions/);
      return true;
    }
  );
}

console.log('════════════════════════════════════════════════════════════');
console.log('✅  ALL TESTS PASSED');
console.log('════════════════════════════════════════════════════════════');