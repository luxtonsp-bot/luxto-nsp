/**
 * chart-helpers.js — Wrappers Chart.js v4 para Dashboard Métricas
 * Tema consistente (paleta LUXTO), responsive, accesible
 * Uso: import { createChart, CHART_COLORS, CHART_DEFAULTS } from './chart-helpers.js';
 */

// Paleta oficial del proyecto
export const CHART_COLORS = {
  // Colores principales
  amarillo: '#F5C518',
  amarilloDark: '#d4a912',
  naranja: '#C4703A',
  naranjaDark: '#a35a28',
  azul: '#4A8FA8',
  azulDark: '#2f6f87',
  rosa: '#C4869A',
  rosaDark: '#a06b7e',
  ok: '#2dba6f',
  okDark: '#1e8a4f',
  err: '#e03c3c',
  errDark: '#b02a2a',
  warn: '#d4881a',
  warnDark: '#a06814',
  muted: '#8d8478',
  bg: '#16120d',
  bg2: '#1f1a12',
  bg3: '#2a2218',
  cream: '#FBF7EE',
  white: '#ffffff',

  // Gradientes para áreas
  gradients: {
    asistencia: (ctx) => {
      const gradient = ctx.chart.ctx.createLinearGradient(0, 0, 0, ctx.chart.height);
      gradient.addColorStop(0, 'rgba(245,197,24,0.35)');
      gradient.addColorStop(1, 'rgba(245,197,24,0.02)');
      return gradient;
    },
    tardanzas: (ctx) => {
      const gradient = ctx.chart.ctx.createLinearGradient(0, 0, 0, ctx.chart.height);
      gradient.addColorStop(0, 'rgba(224,60,60,0.25)');
      gradient.addColorStop(1, 'rgba(224,60,60,0.02)');
      return gradient;
    },
    presentes: (ctx) => {
      const gradient = ctx.chart.ctx.createLinearGradient(0, 0, 0, ctx.chart.height);
      gradient.addColorStop(0, 'rgba(45,186,111,0.25)');
      gradient.addColorStop(1, 'rgba(45,186,111,0.02)');
      return gradient;
    },
    clusterPuntuales: (ctx) => {
      const gradient = ctx.chart.ctx.createLinearGradient(0, 0, 0, ctx.chart.height);
      gradient.addColorStop(0, 'rgba(45,186,111,0.3)');
      gradient.addColorStop(1, 'rgba(45,186,111,0.05)');
      return gradient;
    },
    clusterTardones: (ctx) => {
      const gradient = ctx.chart.ctx.createLinearGradient(0, 0, 0, ctx.chart.height);
      gradient.addColorStop(0, 'rgba(245,197,24,0.3)');
      gradient.addColorStop(1, 'rgba(245,197,24,0.05)');
      return gradient;
    },
    clusterIntermitentes: (ctx) => {
      const gradient = ctx.chart.ctx.createLinearGradient(0, 0, 0, ctx.chart.height);
      gradient.addColorStop(0, 'rgba(196,112,58,0.3)');
      gradient.addColorStop(1, 'rgba(196,112,58,0.05)');
      return gradient;
    },
    clusterRiesgo: (ctx) => {
      const gradient = ctx.chart.ctx.createLinearGradient(0, 0, 0, ctx.chart.height);
      gradient.addColorStop(0, 'rgba(224,60,60,0.3)');
      gradient.addColorStop(1, 'rgba(224,60,60,0.05)');
      return gradient;
    }
  },

  // Colores para clusters (scatter/pie)
  clusters: {
    comprometidos_puntuales: '#2dba6f',
    comprometidos_tardones: '#F5C518',
    intermitentes_puntuales: '#C4703A',
    en_riesgo: '#e03c3c',
    inactivos: '#8d8478',
    otros: '#4A8FA8'
  }
};

// Configuración base por defecto para todos los gráficos
export const CHART_DEFAULTS = {
  responsive: true,
  maintainAspectRatio: false,
  animation: {
    duration: 750,
    easing: 'easeOutQuart'
  },
  interaction: {
    mode: 'nearest',
    intersect: false,
    axis: 'xy'
  },
  plugins: {
    legend: {
      display: true,
      position: 'top',
      align: 'start',
      labels: {
        color: CHART_COLORS.cream,
        font: { family: 'Outfit', size: 12, weight: 600 },
        padding: 16,
        usePointStyle: true,
        pointStyle: 'circle'
      }
    },
    tooltip: {
      backgroundColor: 'rgba(22,18,13,0.95)',
      titleColor: CHART_COLORS.amarillo,
      bodyColor: CHART_COLORS.cream,
      borderColor: CHART_COLORS.amarillo,
      borderWidth: 1,
      padding: 14,
      cornerRadius: 10,
      displayColors: true,
      titleFont: { family: 'Lora', size: 14, weight: 600 },
      bodyFont: { family: 'Outfit', size: 13 },
      footerFont: { family: 'Outfit', size: 11, style: 'italic' }
    }
  },
  scales: {
    x: {
      grid: {
        color: 'rgba(255,255,255,0.04)',
        drawBorder: false
      },
      ticks: {
        color: CHART_COLORS.muted,
        font: { family: 'Outfit', size: 11 }
      }
    },
    y: {
      grid: {
        color: 'rgba(255,255,255,0.04)',
        drawBorder: false
      },
      ticks: {
        color: CHART_COLORS.muted,
        font: { family: 'Outfit', size: 11 },
        callback: (value) => Number.isInteger(value) ? value : ''
      }
    }
  }
};

/**
 * Crea un gráfico Chart.js con configuración base + overrides
 * @param {HTMLCanvasElement} canvas - Elemento canvas
 * @param {Object} config - Configuración Chart.js (type, data, options)
 * @returns {Chart} Instancia Chart.js
 */
export function createChart(canvas, config) {
  if (!canvas) throw new Error('Canvas element requerido');
  if (typeof Chart === 'undefined') throw new Error('Chart.js no cargado. Incluye <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>');

  // DEBUG: Check canvas dimensions
  console.log('[createChart] Canvas:', canvas.id, 'size:', canvas.width, 'x', canvas.height, 'client:', canvas.clientWidth, 'x', canvas.clientHeight);
  console.log('[createChart] Config data keys:', Object.keys(config.data || {}), 'datasets:', config.data?.datasets?.length);
  if (config.data?.datasets?.[0]?.data) {
    console.log('[createChart] First dataset data length:', config.data.datasets[0].data.length, 'sample:', config.data.datasets[0].data.slice(0, 3));
  }

  // Ensure canvas has proper dimensions for Chart.js
  if (canvas.width === 0 || canvas.height === 0) {
    canvas.width = canvas.clientWidth || canvas.offsetWidth || 400;
    canvas.height = canvas.clientHeight || canvas.offsetHeight || 300;
    console.log('[createChart] Fixed canvas size to:', canvas.width, 'x', canvas.height);
  }

  // NORMALIZE CHART CONFIG: Handle both {datasets, options} and {data: {datasets}, options} formats
  let chartConfig = { ...config };
  if (chartConfig.datasets && !chartConfig.data) {
    // Convert {datasets, options} -> {data: {datasets}, options}
    // Preserve type and other top-level properties
    const { datasets, labels, options, ...rest } = chartConfig;
    chartConfig = {
      ...rest,
      data: { ...(labels ? { labels } : {}), datasets },
      options
    };
    console.log('[createChart] Normalized config format');
  }

  // Destruir instancia previa si existe
  const existing = Chart.getChart(canvas);
  if (existing) existing.destroy();

  const baseOptions = { ...CHART_DEFAULTS };
  if (['pie', 'doughnut'].includes(chartConfig.type)) delete baseOptions.scales;
  const mergedOptions = deepMerge(baseOptions, chartConfig.options || {});

  return new Chart(canvas, {
    type: chartConfig.type,
    data: chartConfig.data,
    options: mergedOptions,
    plugins: chartConfig.plugins || []
  });
}

/**
 * Merge profundo de objetos (para opciones Chart.js)
 */
function deepMerge(target, source) {
  const result = { ...target };
  for (const key of Object.keys(source)) {
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      result[key] = deepMerge(target[key] || {}, source[key]);
    } else {
      result[key] = source[key];
    }
  }
  return result;
}

/**
 * Genera datos para gráfico de dispersión (scatter) de clusters
 * @param {Array} clusteredMetrics - Resultado de computeClusters()
 * @returns {Object} { datasets, options } listo para Chart.js
 */
export function prepareScatterChartData(clusteredMetrics) {
  const maxAverageMinutes = clusteredMetrics.reduce((max, member) => (
    Number.isFinite(member.minTardanzaPromedio)
      ? Math.max(max, member.minTardanzaPromedio)
      : max
  ), 0);
  const tickStep = maxAverageMinutes <= 10 ? 2 : maxAverageMinutes <= 30 ? 5 : 10;
  const yDomainMax = Math.max(tickStep * 2, Math.ceil(maxAverageMinutes / tickStep) * tickStep);
  const yAxisMin = -tickStep;
  const yAxisMax = yDomainMax + tickStep;
  const clusters = [...new Set(clusteredMetrics.map(m => m.mlCluster || m.cluster))];
  clusters.sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true }));

  const datasets = clusters.map(cluster => {
    const members = clusteredMetrics.filter(m => (m.mlCluster || m.cluster) === cluster);
    const firstMember = members[0];
    const color = firstMember.mlClusterColor || CHART_COLORS.clusters[cluster] || CHART_COLORS.azul;
    return {
      label: firstMember.mlClusterLabel || getClusterLabel(cluster),
      data: members.map(m => {
        const averageMinutes = Number.isFinite(m.minTardanzaPromedio)
          ? Math.max(0, m.minTardanzaPromedio)
          : 0;
        return {
          x: m.pctAsistencia,
          y: averageMinutes,
          asistencia: m.pctAsistencia,
          tardanza: m.pctTardanzas,
          memberId: m.memberId,
          nombre: m.nombre,
          presentes: m.presentes,
          tardanzas: m.tardanzas,
          evaluables: m.totalEvaluables || 0,
          minProm: averageMinutes,
          cluster: m.mlClusterLabel || getClusterLabel(cluster),
          ruleCluster: m.clusterLabel || getClusterLabel(m.cluster),
          clusterProfile: m.mlClusterProfile
        };
      }),
      backgroundColor: color + 'AA',
      borderColor: color,
      borderWidth: 1,
      pointStyle: 'circle',
      pointRadius: 5,
      pointBorderWidth: 1,
      pointHoverRadius: 8,
      pointHoverBorderWidth: 3
    };
  });

  // Cluster thresholds use separate cutoffs for attendance and punctuality.
  const quadrantLines = {
    id: 'quadrantLines',
    beforeDraw: (chart) => {
      const { ctx, chartArea: { left, right, top, bottom } } = chart;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);

      for (const threshold of [40, 80]) {
        const x = chart.scales.x.getPixelForValue(threshold);
        ctx.beginPath();
        ctx.moveTo(x, top);
        ctx.lineTo(x, bottom);
        ctx.stroke();
      }

      ctx.restore();
    }
  };

  const separateCoincidentPoints = {
    id: 'separateCoincidentPoints',
    afterDatasetsUpdate: (chart) => {
      if (!chart.chartArea) return;

      // Keep rendered markers inside the plotted metric ranges; raw values stay exact.
      const groups = new Map();
      chart.data.datasets.forEach((dataset, datasetIndex) => {
        const elements = chart.getDatasetMeta(datasetIndex).data;
        dataset.data.forEach((point, index) => {
          if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return;
          const key = `${point.x}:${point.y}`;
          const group = groups.get(key) || [];
          group.push({ element: elements[index], point });
          groups.set(key, group);
        });
      });

      const edgeInset = 10;
      const clamp = (value, min, max) => min > max
        ? (min + max) / 2
        : Math.max(min, Math.min(max, value));
      const xMin = Math.min(chart.scales.x.getPixelForValue(0), chart.scales.x.getPixelForValue(100));
      const xMax = Math.max(chart.scales.x.getPixelForValue(0), chart.scales.x.getPixelForValue(100));
      const yMin = Math.min(chart.scales.y.getPixelForValue(0), chart.scales.y.getPixelForValue(yDomainMax));
      const yMax = Math.max(chart.scales.y.getPixelForValue(0), chart.scales.y.getPixelForValue(yDomainMax));

      for (const group of groups.values()) {
        group.sort((a, b) => String(a.point.memberId).localeCompare(String(b.point.memberId)));

        const columns = Math.ceil(Math.sqrt(group.length));
        const rows = Math.ceil(group.length / columns);
        const availableWidth = Math.max(0, xMax - xMin - edgeInset * 2);
        const availableHeight = Math.max(0, yMax - yMin - edgeInset * 2);
        const spacing = Math.max(0, Math.min(
          12,
          columns > 1 ? availableWidth / (columns - 1) : 12,
          rows > 1 ? availableHeight / (rows - 1) : 12
        ));
        const halfWidth = ((columns - 1) * spacing) / 2;
        const halfHeight = ((rows - 1) * spacing) / 2;
        const baseX = chart.scales.x.getPixelForValue(group[0].point.x);
        const baseY = chart.scales.y.getPixelForValue(group[0].point.y);
        const centerX = clamp(baseX, xMin + edgeInset + halfWidth, xMax - edgeInset - halfWidth);
        const centerY = clamp(baseY, yMin + edgeInset + halfHeight, yMax - edgeInset - halfHeight);

        group.forEach(({ element }, index) => {
          if (!element) return;
          const column = index % columns;
          const row = Math.floor(index / columns);
          element.x = centerX + (column - (columns - 1) / 2) * spacing;
          element.y = centerY + (row - (rows - 1) / 2) * spacing;
        });
      }
    }
  };

  return {
    datasets,
    plugins: [quadrantLines, separateCoincidentPoints],
    options: {
      ...CHART_DEFAULTS,
      scales: {
        x: {
          ...CHART_DEFAULTS.scales.x,
          title: { display: true, text: '% Asistencia', color: CHART_COLORS.cream, font: { family: 'Outfit', size: 12, weight: 600 } },
          min: -10,
          max: 110,
          ticks: {
            ...CHART_DEFAULTS.scales.x.ticks,
            stepSize: 10,
            maxTicksLimit: 13,
            callback: value => value >= 0 && value <= 100 ? `${value}%` : ''
          },
          grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false }
        },
        y: {
          ...CHART_DEFAULTS.scales.y,
          title: { display: true, text: 'Minutos promedio de tardanza', color: CHART_COLORS.cream, font: { family: 'Outfit', size: 12, weight: 600 } },
          min: yAxisMin,
          max: yAxisMax,
          ticks: {
            ...CHART_DEFAULTS.scales.y.ticks,
            stepSize: tickStep,
            maxTicksLimit: 13,
            callback: value => value >= 0 && value <= yDomainMax ? `${value} min` : ''
          },
          grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false }
        }
      },
      plugins: {
        ...CHART_DEFAULTS.plugins,
        legend: { display: false },
        tooltip: {
          ...CHART_DEFAULTS.plugins.tooltip,
          callbacks: {
            label: (ctx) => {
              const d = ctx.raw;
              return [
                `${d.nombre}`,
                `Asistencia: ${d.asistencia}% (${d.presentes}/${d.evaluables} evaluables)`,
                `Tardanzas: ${d.tardanza}% (${d.tardanzas}/${d.presentes} presentes)`,
                `Promedio por llegada tarde: ${d.minProm} min`,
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

/**
 * Configura un histograma de frecuencias agrupado en intervalos de cinco minutos.
 * @param {Object} data - Histograma calculado por metrics-engine.
 */
export function prepareTardinessDistributionChart(data) {
  const labels = data.labels || [];
  return {
    labels,
    datasets: (data.datasets || []).map(dataset => ({
      ...dataset,
      backgroundColor: `${CHART_COLORS.azul}CC`,
      borderColor: CHART_COLORS.azul,
      borderWidth: 1,
      borderRadius: 4,
      maxBarThickness: 32
    })),
    total: data.total || 0,
    options: {
      ...CHART_DEFAULTS,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        ...CHART_DEFAULTS.plugins,
        legend: { display: false },
        tooltip: {
          ...CHART_DEFAULTS.plugins.tooltip,
          callbacks: {
            title: items => labels[items[0]?.dataIndex] || '',
            label: ctx => `Frecuencia: ${ctx.raw} llegadas tarde`
          }
        }
      },
      scales: {
        x: {
          ...CHART_DEFAULTS.scales.x,
          title: { display: true, text: 'Intervalo de tardanza (minutos)', color: CHART_COLORS.cream, font: { family: 'Outfit', size: 12, weight: 600 } },
          ticks: { ...CHART_DEFAULTS.scales.x.ticks, maxTicksLimit: 8, maxRotation: 0 }
        },
        y: {
          ...CHART_DEFAULTS.scales.y,
          beginAtZero: true,
          title: { display: true, text: 'Frecuencia (llegadas tarde)', color: CHART_COLORS.cream, font: { family: 'Outfit', size: 12, weight: 600 } },
          ticks: { ...CHART_DEFAULTS.scales.y.ticks, precision: 0 },
          grid: { color: 'rgba(255,255,255,0.08)', drawBorder: false }
        }
      }
    }
  };
}

/**
 * Configura la asistencia registrada en cada sábado con asamblea.
 * @param {Object} data - Fechas, etiquetas cortas y recuentos de asistencia.
 */
export function prepareSaturdayAttendanceChart(data) {
  const labels = data.labels || [];
  const dates = data.dates || [];
  return {
    labels,
    datasets: [{
      label: 'Personas presentes',
      data: data.counts || [],
      borderColor: CHART_COLORS.azul,
      backgroundColor: `${CHART_COLORS.azul}33`,
      borderWidth: 2,
      fill: true,
      tension: 0.25,
      pointRadius: labels.length > 35 ? 2 : 3,
      pointHoverRadius: 6
    }],
    options: {
      ...CHART_DEFAULTS,
      interaction: { mode: 'nearest', intersect: false },
      plugins: {
        ...CHART_DEFAULTS.plugins,
        legend: { display: false },
        tooltip: {
          ...CHART_DEFAULTS.plugins.tooltip,
          callbacks: {
            title: items => {
              const date = dates[items[0]?.dataIndex];
              if (!date) return 'Sábado';
              const [year, month, day] = date.split('-');
              return `Sábado ${day}/${month}/${year}`;
            },
            label: ctx => `${ctx.raw} personas presentes`
          }
        }
      },
      scales: {
        x: {
          ...CHART_DEFAULTS.scales.x,
          title: { display: true, text: 'Fecha del sábado', color: CHART_COLORS.cream, font: { family: 'Outfit', size: 12, weight: 600 } },
          ticks: { ...CHART_DEFAULTS.scales.x.ticks, autoSkip: true, maxTicksLimit: 8, maxRotation: 0 }
        },
        y: {
          ...CHART_DEFAULTS.scales.y,
          beginAtZero: true,
          title: { display: true, text: 'Personas presentes', color: CHART_COLORS.cream, font: { family: 'Outfit', size: 12, weight: 600 } },
          ticks: { ...CHART_DEFAULTS.scales.y.ticks, precision: 0 },
          grid: { color: 'rgba(255,255,255,0.08)', drawBorder: false }
        }
      }
    }
  };
}

/**
 * Gráfico de barras: cantidad de llegadas tarde por mes.
 */
export function prepareMonthlyTardanzasChart(data) {
  return {
    labels: data.labels,
    datasets: data.datasets.map(ds => ({
      ...ds,
      type: 'bar',
      borderColor: ds.borderColor || CHART_COLORS.azul,
      backgroundColor: ds.backgroundColor || `${CHART_COLORS.azul}66`,
      borderRadius: 4,
      maxBarThickness: 36,
      yAxisID: 'y'
    })),
    options: {
      ...CHART_DEFAULTS,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        ...CHART_DEFAULTS.plugins,
        legend: { display: false },
        tooltip: {
          ...CHART_DEFAULTS.plugins.tooltip,
          callbacks: {
            label: ctx => `${ctx.raw} llegadas tarde`
          }
        }
      },
      scales: {
        x: {
          ...CHART_DEFAULTS.scales.x,
          grid: { display: false }
        },
        y: {
          ...CHART_DEFAULTS.scales.y,
          beginAtZero: true,
          title: { display: true, text: 'Llegadas tarde', color: CHART_COLORS.cream, font: { family: 'Outfit', size: 12, weight: 600 } },
          ticks: { ...CHART_DEFAULTS.scales.y.ticks, precision: 0 },
          grid: { color: 'rgba(255,255,255,0.08)', drawBorder: false }
        }
      }
    }
  };
}

/**
 * Gráfico de torta/dona genérico
 */
export function preparePieChartData(labels, values, colors) {
  const total = values.reduce((a, b) => a + b, 0);
  const options = { ...CHART_DEFAULTS };
  delete options.scales;

  return {
    labels: labels.map((l, i) => `${l} (${total > 0 ? ((values[i] / total) * 100).toFixed(1) : 0}%)`),
    datasets: [{
      data: values,
      backgroundColor: colors.map(c => c + 'CC'),
      borderColor: colors,
      borderWidth: 3,
      borderRadius: 8,
      spacing: 3,
      offset: 5
    }],
    options: {
      ...options,
      cutout: '60%',
      plugins: {
        ...CHART_DEFAULTS.plugins,
        legend: {
          ...CHART_DEFAULTS.plugins.legend,
          position: 'bottom',
          align: 'center',
          labels: {
            ...CHART_DEFAULTS.plugins.legend.labels,
            usePointStyle: true,
            pointStyle: 'circle',
            padding: 10,
            font: { family: 'Outfit', size: 10 }
          }
        },
        tooltip: {
          ...CHART_DEFAULTS.plugins.tooltip,
          callbacks: {
            label: (ctx) => {
              const value = ctx.raw;
              return [`${ctx.label}: ${value} miembros`];
            }
          }
        }
      }
    }
  };
}

/**
 * Gráfico de barras horizontales para comparar tasas de tardanzas
 */
export function prepareHorizontalBarChart(labels, data, colors, details = []) {
  return {
    labels,
    datasets: [{
      label: '% de asistencias con tardanza',
      data,
      backgroundColor: colors.map(color => `${color}CC`),
      borderColor: colors,
      borderWidth: 1,
      borderRadius: 6,
      maxBarThickness: 24
    }],
    options: {
      ...CHART_DEFAULTS,
      indexAxis: 'y',
      plugins: {
        ...CHART_DEFAULTS.plugins,
        legend: { display: false },
        tooltip: {
          ...CHART_DEFAULTS.plugins.tooltip,
          callbacks: {
            title: items => details[items[0]?.dataIndex]?.nombre || items[0]?.label || '',
            label: ctx => [`${ctx.raw}% de sus asistencias`],
            afterLabel: ctx => {
              const detail = details[ctx.dataIndex];
              if (!detail) return [];
              return [
                `Tardanzas: ${detail.tardanzas} de ${detail.presentes} asistencias`,
                `Promedio: ${detail.minutosPromedio} min`,
                ...(detail.mlClusterLabel ? [`Grupo ML: ${detail.mlClusterLabel}`] : [])
              ];
            }
          }
        }
      },
      scales: {
        x: {
          ...CHART_DEFAULTS.scales.x,
          title: { display: true, text: 'Tardanzas sobre asistencias', color: CHART_COLORS.cream, font: { family: 'Outfit', size: 12, weight: 600 } },
          min: 0, max: 100,
          ticks: { ...CHART_DEFAULTS.scales.x.ticks, callback: value => `${value}%` },
          grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false }
        },
        y: {
          ...CHART_DEFAULTS.scales.y,
          ticks: {
            ...CHART_DEFAULTS.scales.y.ticks,
            callback: (_value, index) => labels[index] || ''
          },
          grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false }
        }
      }
    }
  };
}

/**
 * Heatmap (usando matriz de datos + plugin chartjs-chart-matrix o simulado con barras)
 * Para simplicidad, devolvemos datos para renderizado custom
 */
export function prepareHeatmapData(matrix, xLabels, yLabels, colors) {
  // matrix: [y][x] = valor
  // Retorna estructura para renderizado custom en canvas o con plugin
  return {
    matrix,
    xLabels,
    yLabels,
    colors,
    maxValue: Math.max(...matrix.flat())
  };
}

/**
 * Sparkline data para tabla maestra (últimos 6 meses)
 * Retorna array de { asistencia: [], tardanzas: [], months: [] } por memberId
 */
export function prepareSparklinesData(sparklines) {
  return sparklines; // Ya viene en formato correcto de metrics-engine
}

/**
 * Utilidad: Formatear tooltip para valores nulos en sparklines
 */
export function sparklineTooltipLabel(context) {
  const value = context.raw;
  return value === null ? 'Sin datos' : `${value}%`;
}

/**
 * Utilidad: Colores con opacidad
 */
export function withAlpha(color, alpha) {
  // color en hex #RRGGBB o #RRGGBBAA
  const hex = color.replace('#', '');
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Utilidad: Registrar plugin global para anotaciones (ej. línea de meta)
 */
export function registerAnnotationPlugin() {
  if (typeof Chart !== 'undefined' && !Chart.registry.plugins.has('annotation')) {
    // Chart.js 4 incluye annotation plugin si se importa
    // Si se usa UMD build, viene incluido
  }
}

/**
 * Limpia todos los gráficos registrados en un contenedor
 */
export function destroyChartsInContainer(container) {
  if (typeof Chart === 'undefined') return;
  const canvases = container.querySelectorAll('canvas');
  canvases.forEach(canvas => {
    const chart = Chart.getChart(canvas);
    if (chart) chart.destroy();
  });
}

/**
 * Helpers para labels de clusters (re-export desde metrics-engine)
 */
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
  return CHART_COLORS.clusters[cluster] || CHART_COLORS.clusters.otros;
}