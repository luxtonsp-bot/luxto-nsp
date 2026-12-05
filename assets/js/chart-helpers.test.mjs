import assert from 'node:assert/strict';
import {
  CHART_COLORS,
  CHART_DEFAULTS,
  createChart,
  prepareScatterChartData,
  prepareTardinessDistributionChart,
  prepareSaturdayAttendanceChart,
  prepareMonthlyTardanzasChart,
  preparePieChartData,
  prepareHorizontalBarChart,
  getClusterLabel,
  getClusterColor,
  withAlpha
} from './chart-helpers.js';

console.log('🧪 Running chart-helpers tests...\n');

// ═══════════════════════════════════════════════════════════════
// TESTS: Constantes de color
// ═══════════════════════════════════════════════════════════════
{
  console.log('▶ CHART_COLORS');

  assert.equal(CHART_COLORS.amarillo, '#F5C518');
  assert.equal(CHART_COLORS.naranja, '#C4703A');
  assert.equal(CHART_COLORS.azul, '#4A8FA8');
  assert.equal(CHART_COLORS.ok, '#2dba6f');
  assert.equal(CHART_COLORS.err, '#e03c3c');

  // Clusters
  assert.equal(CHART_COLORS.clusters.comprometidos_puntuales, '#2dba6f');
  assert.equal(CHART_COLORS.clusters.comprometidos_tardones, '#F5C518');
  assert.equal(CHART_COLORS.clusters.en_riesgo, '#e03c3c');

  console.log('  ✅ 8 tests passed\n');
}

{
  console.log('▶ CHART_DEFAULTS');

  assert.ok(CHART_DEFAULTS.responsive === true);
  assert.ok(CHART_DEFAULTS.maintainAspectRatio === false);
  assert.ok(CHART_DEFAULTS.animation.duration === 750);
  assert.ok(CHART_DEFAULTS.plugins.legend.display === true);
  assert.ok(CHART_DEFAULTS.scales.x.grid.color === 'rgba(255,255,255,0.04)');

  console.log('  ✅ 5 tests passed\n');
}

// ═══════════════════════════════════════════════════════════════
// TESTS: prepareScatterChartData
// ═══════════════════════════════════════════════════════════════
{
  console.log('▶ prepareScatterChartData');

  const metrics = [
    { memberId: '1', nombre: 'Ana', pctAsistencia: 90, pctTardanzas: 10, totalEvaluables: 10, presentes: 9, tardanzas: 1, minTardanzaPromedio: 5, cluster: 'comprometidos_puntuales' },
    { memberId: '2', nombre: 'Carlos', pctAsistencia: 85, pctTardanzas: 60, totalEvaluables: 10, presentes: 8, tardanzas: 5, minTardanzaPromedio: 15, cluster: 'comprometidos_tardones' },
    { memberId: '3', nombre: 'Beatriz', pctAsistencia: 30, pctTardanzas: 80, totalEvaluables: 10, presentes: 3, tardanzas: 2, minTardanzaPromedio: 20, cluster: 'en_riesgo' },
    { memberId: '4', nombre: 'Diana', pctAsistencia: 90, pctTardanzas: 10, totalEvaluables: 8, presentes: 7, tardanzas: 1, minTardanzaPromedio: 7, cluster: 'comprometidos_puntuales' }
  ];

  const result = prepareScatterChartData(metrics);

  assert.ok(result.datasets);
  assert.equal(result.datasets.length, 3);

  const puntuales = result.datasets.find(d => d.label === '🟢 Comprometidos Puntuales');
  assert.ok(puntuales);
  assert.equal(puntuales.data.length, 2);
  assert.equal(puntuales.data[0].nombre, 'Ana');
  assert.equal(puntuales.data[0].asistencia, 90);
  assert.equal(puntuales.data[0].tardanza, 10);
  assert.equal(puntuales.data[0].x, puntuales.data[1].x);
  assert.equal(puntuales.data[0].y, 5);
  assert.equal(puntuales.data[1].y, 7);
  assert.equal(puntuales.data[1].asistencia, 90);
  const tooltipLines = result.options.plugins.tooltip.callbacks.label({ raw: puntuales.data[0] });
  assert.equal(tooltipLines[2], 'Tardanzas: 10% (1/9 presentes)');
  assert.equal(tooltipLines[3], 'Promedio por llegada tarde: 5 min');
  assert.equal(puntuales.pointRadius, 5);
  assert.equal(puntuales.pointHoverRadius, 8);

  const enRiesgo = result.datasets.find(d => d.label === '🔴 En Riesgo');
  assert.ok(enRiesgo);
  assert.equal(enRiesgo.data[0].nombre, 'Beatriz');

  // Options
  assert.equal(result.options.scales.x.min, -10);
  assert.equal(result.options.scales.x.max, 110);
  assert.equal(result.options.scales.y.title.text, 'Minutos promedio de tardanza');
  assert.equal(result.options.scales.y.min, -5);
  assert.equal(result.options.scales.y.max, 25);
  assert.equal(result.options.scales.x.ticks.callback(-10), '');
  assert.equal(result.options.scales.x.ticks.callback(0), '0%');
  assert.equal(result.options.scales.x.ticks.callback(100), '100%');
  assert.equal(result.options.scales.x.ticks.callback(110), '');
  assert.equal(result.options.scales.y.ticks.callback(-5), '');
  assert.equal(result.options.scales.y.ticks.callback(0), '0 min');
  assert.equal(result.options.scales.y.ticks.callback(20), '20 min');
  assert.equal(result.options.scales.y.ticks.callback(25), '');
  assert.ok(result.options.plugins.tooltip.callbacks.label);
  assert.equal(result.options.plugins.legend.display, false);
  assert.equal(result.plugins.length, 2);

  const coincidentMembers = Array.from({ length: 21 }, (_, index) => ({
    memberId: `inactive-${index}`,
    pctAsistencia: 0,
    pctTardanzas: 0,
    cluster: 'inactivos'
  }));
  const coincidentData = prepareScatterChartData(coincidentMembers);
  const inactivePoints = coincidentData.datasets.find(dataset => dataset.label.includes('Inactivos')).data;
  assert.ok(inactivePoints.every(point => point.x === 0 && point.y === 0));

  const elementsByDataset = coincidentData.datasets.map(dataset => dataset.data.map(() => ({ x: 0, y: 100 })));
  coincidentData.plugins.find(plugin => plugin.id === 'separateCoincidentPoints').afterDatasetsUpdate({
    chartArea: { left: 0, right: 100, top: 0, bottom: 100 },
    scales: {
      x: { getPixelForValue: value => value },
      y: { getPixelForValue: value => 100 - (value / 4) * 100 }
    },
    data: { datasets: coincidentData.datasets },
    getDatasetMeta: index => ({ data: elementsByDataset[index] })
  });
  const inactiveElements = elementsByDataset[0];
  assert.equal(new Set(inactiveElements.map(element => `${element.x},${element.y}`)).size, 21);
  assert.ok(inactiveElements.every(element => element.x >= 10 && element.x <= 58 && element.y >= 42 && element.y <= 90));
  for (let i = 0; i < inactiveElements.length; i++) {
    for (let j = i + 1; j < inactiveElements.length; j++) {
      const distance = Math.hypot(
        inactiveElements[i].x - inactiveElements[j].x,
        inactiveElements[i].y - inactiveElements[j].y
      );
      assert.ok(distance >= 12);
    }
  }

  const boundaryData = prepareScatterChartData([
    { memberId: 'bottom-left', pctAsistencia: 0, pctTardanzas: 0, minTardanzaPromedio: 0, cluster: 'inactivos' },
    { memberId: 'top-right', pctAsistencia: 100, pctTardanzas: 100, minTardanzaPromedio: 20, cluster: 'otros' }
  ]);
  const boundaryElements = boundaryData.datasets.map(dataset => dataset.data.map(point => ({
    x: point.x,
    y: 100 - point.y
  })));
  const pixelForPercent = value => ((value + 10) / 120) * 100;
  const pixelForMinutes = value => 100 - ((value + 5) / 30) * 100;
  boundaryData.plugins.find(plugin => plugin.id === 'separateCoincidentPoints').afterDatasetsUpdate({
    chartArea: { left: 0, right: 100, top: 0, bottom: 100 },
    scales: {
      x: { getPixelForValue: pixelForPercent },
      y: { getPixelForValue: pixelForMinutes }
    },
    data: { datasets: boundaryData.datasets },
    getDatasetMeta: index => ({ data: boundaryElements[index] })
  });
  const xStart = pixelForPercent(0) + 10;
  const xEnd = pixelForPercent(100) - 10;
  const yStart = pixelForMinutes(20) + 10;
  const yEnd = pixelForMinutes(0) - 10;
  assert.ok(Math.abs(boundaryElements[0][0].x - xStart) < 1e-9);
  assert.ok(Math.abs(boundaryElements[0][0].y - yEnd) < 1e-9);
  assert.ok(Math.abs(boundaryElements[1][0].x - xEnd) < 1e-9);
  assert.ok(Math.abs(boundaryElements[1][0].y - yStart) < 1e-9);
  assert.ok(boundaryElements.flat().every(element => (
    element.x >= xStart && element.x <= xEnd && element.y >= yStart && element.y <= yEnd
  )));
  assert.equal(boundaryData.datasets[0].data[0].x, 0);
  assert.equal(boundaryData.datasets[0].data[0].y, 0);

  console.log('  ✅ 15 tests passed\n');
}

// ═══════════════════════════════════════════════════════════════
// TESTS: prepareTardinessDistributionChart
// ═══════════════════════════════════════════════════════════════
{
  console.log('▶ prepareTardinessDistributionChart');

  const result = prepareTardinessDistributionChart({
    labels: ['10–<15 min', '15–<20 min'],
    datasets: [{ label: 'Frecuencia', data: [2, 3] }],
    total: 5
  });

  assert.deepEqual(result.labels, ['10–<15 min', '15–<20 min']);
  assert.deepEqual(result.datasets[0].data, [2, 3]);
  assert.equal(result.total, 5);
  assert.equal(result.options.scales.x.title.text, 'Intervalo de tardanza (minutos)');
  assert.equal(result.options.scales.y.title.text, 'Frecuencia (llegadas tarde)');
  assert.equal(result.options.scales.y.ticks.precision, 0);
  assert.equal(result.options.plugins.legend.display, false);
  assert.equal(result.options.plugins.tooltip.callbacks.label({ raw: 3 }), 'Frecuencia: 3 llegadas tarde');

  console.log('  ✅ 8 tests passed\n');
}

{
  console.log('▶ prepareSaturdayAttendanceChart');
  const result = prepareSaturdayAttendanceChart({
    dates: ['2026-01-03', '2026-01-10'],
    labels: ['03/01', '10/01'],
    counts: [12, 15]
  });

  assert.deepEqual(result.labels, ['03/01', '10/01']);
  assert.deepEqual(result.datasets[0].data, [12, 15]);
  assert.equal(result.options.plugins.tooltip.callbacks.title([{ dataIndex: 1 }]), 'Sábado 10/01/2026');
  assert.equal(result.options.plugins.tooltip.callbacks.label({ raw: 12 }), '12 personas presentes');
  assert.equal(result.options.scales.y.ticks.precision, 0);

  console.log('  ✅ 5 tests passed\n');
}

// ═══════════════════════════════════════════════════════════════
// TESTS: preparePieChartData / prepareHorizontalBarChart
// ═══════════════════════════════════════════════════════════════
{
  console.log('▶ preparePieChartData');

  const result = preparePieChartData(
    ['A', 'B', 'C'],
    [10, 20, 30],
    ['#FF0000', '#00FF00', '#0000FF']
  );

  assert.ok(result.labels);
  assert.deepEqual(result.labels, ['A (16.7%)', 'B (33.3%)', 'C (50.0%)']);
  assert.equal(result.datasets[0].data[0], 10);
  assert.ok(result.datasets[0].backgroundColor[0].includes('CC')); // alpha

  console.log('  ✅ 3 tests passed\n');
}

{
  console.log('▶ prepareHorizontalBarChart');

  const result = prepareHorizontalBarChart(
    ['Ana', 'Carlos'],
    [80, 60],
    ['#FF0000', '#00FF00'],
    [{
      nombre: 'Ana Alfaro',
      tardanzas: 4,
      presentes: 5,
      minutosPromedio: 12,
      mlClusterLabel: 'ML 2 · asistencia alta · tardanzas frecuentes'
    }]
  );

  assert.deepEqual(result.labels, ['Ana', 'Carlos']);
  assert.equal(result.datasets.length, 1);
  assert.ok(result.options.indexAxis === 'y');
  assert.equal(result.options.scales.x.max, 100);
  assert.equal(result.options.scales.y.ticks.callback(0, 0), 'Ana');
  assert.equal(result.options.scales.y.ticks.callback(1, 1), 'Carlos');
  assert.equal(result.options.plugins.tooltip.callbacks.afterLabel({
    dataIndex: 0
  })[0], 'Tardanzas: 4 de 5 asistencias');
  assert.equal(result.options.plugins.tooltip.callbacks.afterLabel({
    dataIndex: 0
  })[2], 'Grupo ML: ML 2 · asistencia alta · tardanzas frecuentes');

  console.log('  ✅ 4 tests passed\n');
}

{
  console.log('▶ prepareMonthlyTardanzasChart uses one count scale');
  const result = prepareMonthlyTardanzasChart({
    labels: ['Ene 26'],
    datasets: [{ label: 'Llegadas tarde', data: [3], type: 'bar', yAxisID: 'y' }]
  });

  assert.equal(result.datasets.length, 1);
  assert.equal(result.datasets[0].type, 'bar');
  assert.equal(result.datasets[0].yAxisID, 'y');
  assert.equal(result.options.scales.y.title.text, 'Llegadas tarde');
  assert.equal(result.options.scales.y.ticks.precision, 0);
  assert.equal(result.options.scales.y1, undefined);

  console.log('  ✅ 6 tests passed\n');
}

// ═══════════════════════════════════════════════════════════════
// TESTS: getClusterLabel / getClusterColor
// ═══════════════════════════════════════════════════════════════
{
  console.log('▶ getClusterLabel / getClusterColor');

  assert.equal(getClusterLabel('comprometidos_puntuales'), '🟢 Comprometidos Puntuales');
  assert.equal(getClusterLabel('comprometidos_tardones'), '🟡 Comprometidos Tardones');
  assert.equal(getClusterLabel('en_riesgo'), '🔴 En Riesgo');
  assert.equal(getClusterLabel('otros'), '⚪ Otros');

  assert.equal(getClusterColor('comprometidos_puntuales'), '#2dba6f');
  assert.equal(getClusterColor('comprometidos_tardones'), '#F5C518');
  assert.equal(getClusterColor('en_riesgo'), '#e03c3c');
  assert.equal(getClusterColor('otros'), '#4A8FA8');

  console.log('  ✅ 8 tests passed\n');
}

// ═══════════════════════════════════════════════════════════════
// TESTS: withAlpha
// ═══════════════════════════════════════════════════════════════
{
  console.log('▶ withAlpha');

  const rgba = withAlpha('#FF0000', 0.5);
  assert.equal(rgba, 'rgba(255, 0, 0, 0.5)');

  // Sin #
  const rgba3 = withAlpha('FF0000', 1);
  assert.equal(rgba3, 'rgba(255, 0, 0, 1)');

  console.log('  ✅ 2 tests passed\n');
}

{
  console.log('▶ createChart preserves labels while normalizing config');
  const charts = new WeakMap();
  globalThis.Chart = class ChartMock {
    static getChart(canvas) {
      return charts.get(canvas);
    }

    constructor(canvas, config) {
      this.canvas = canvas;
      this.config = config;
      charts.set(canvas, this);
    }

    destroy() {
      charts.delete(this.canvas);
    }
  };

  const canvas = { id: 'chart-test', width: 0, height: 0, clientWidth: 320, clientHeight: 240 };
  const plugins = [{ id: 'test-plugin' }];
  const chart = createChart(canvas, {
    type: 'bar',
    labels: ['Ene', 'Feb'],
    datasets: [{ data: [2, 4] }],
    options: { responsive: false },
    plugins
  });

  assert.deepEqual(chart.config.data.labels, ['Ene', 'Feb']);
  assert.deepEqual(chart.config.data.datasets[0].data, [2, 4]);
  assert.equal(chart.config.options.responsive, false);
  assert.deepEqual(chart.config.plugins, plugins);

  const doughnut = createChart({ id: 'doughnut-test', width: 320, height: 240 }, {
    ...preparePieChartData(['Activo'], [1], ['#2dba6f']),
    type: 'doughnut'
  });
  assert.equal(doughnut.config.options.scales, undefined);
  delete globalThis.Chart;
}

console.log('════════════════════════════════════════════════════════════');
console.log('✅  ALL CHART-HELPERS TESTS PASSED');
console.log('════════════════════════════════════════════════════════════');