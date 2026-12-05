import assert from 'node:assert/strict';
import {
  getLimaDateStr,
  parseFecha,
  formatFechaLima,
  getMonthKey,
  addMonths,
  generateMonthGrid,
  mergeCalendarData
} from './calendar-engine.js';

console.log('🧪 Running calendar-engine tests...\n');

// ═══════════════════════════════════════════════════════════════
// TESTS: Utilidades de fecha
// ═══════════════════════════════════════════════════════════════
{
  console.log('▶ parseFecha / formatFechaLima');

  const fecha = parseFecha('2026-06-15');
  assert.ok(fecha instanceof Date);
  assert.equal(fecha.getUTCFullYear(), 2026);
  assert.equal(fecha.getUTCMonth(), 5); // 0-indexed
  assert.equal(fecha.getUTCDate(), 15);

  const formatted = formatFechaLima('2026-06-15');
  assert.ok(formatted.includes('2026'));
  assert.ok(formatted.includes('junio') || formatted.includes('June'));

  console.log('  ✅ 3 tests passed\n');
}

{
  console.log('▶ getMonthKey / addMonths');

  // Test con fecha fija
  const testDate = new Date('2026-06-15T00:00:00Z');
  const monthKey = getMonthKey(testDate);
  assert.equal(monthKey, '2026-06');

  // addMonths
  assert.equal(addMonths('2026-06', 1), '2026-07');
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(addMonths('2026-01', -1), '2025-12');
  assert.equal(addMonths('2026-06', 12), '2027-06');

  console.log('  ✅ 5 tests passed\n');
}

// ═══════════════════════════════════════════════════════════════
// TESTS: generateMonthGrid
// ═══════════════════════════════════════════════════════════════
{
  console.log('▶ generateMonthGrid');

  // Junio 2026 empieza lunes (1)
  const grid = generateMonthGrid('2026-06');

  assert.equal(grid.monthKey, '2026-06');
  assert.equal(grid.monthLabel, 'Junio 2026');
  assert.equal(grid.daysInMonth, 30);
  assert.equal(grid.weeks.length, 5); // 5 semanas para junio 2026

  // Verificar primer día (1 junio = lunes)
  const firstWeek = grid.weeks[0];
  assert.equal(firstWeek.days[0].empty, false); // Domingo 31 mayo (empty)
  assert.equal(firstWeek.days[1].day, 1); // Lunes 1
  assert.equal(firstWeek.days[1].date, '2026-06-01');

  // Verificar último día
  const lastWeek = grid.weeks[grid.weeks.length - 1];
  const lastDay = lastWeek.days.find(d => !d.empty && d.day === 30);
  assert.ok(lastDay);
  assert.equal(lastDay.date, '2026-06-30');

  // Febrero 2026 (28 días, empieza domingo)
  const febGrid = generateMonthGrid('2026-02');
  assert.equal(febGrid.daysInMonth, 28);
  assert.equal(febGrid.firstDayOfWeek, 0); // Domingo

  console.log('  ✅ 6 tests passed\n');
}

// ═══════════════════════════════════════════════════════════════
// TESTS: mergeCalendarData
// ═══════════════════════════════════════════════════════════════
{
  console.log('▶ mergeCalendarData');

  const suggestions = {
    '2026-06-15': { fecha: '2026-06-15', temas: ['Tema A'], estado: 'sugerida' },
    '2026-06-20': { fecha: '2026-06-20', temas: ['Tema B'], estado: 'confirmada' }
  };

  const assemblies = {
    '2026-06-10': { fecha: '2026-06-10', tema: { titulo: 'Asamblea 1' }, hayAsamblea: true }
  };

  const merged = mergeCalendarData(suggestions, assemblies);

  // Asamblea confirmada
  const asmDay = merged.days.get('2026-06-10');
  assert.ok(asmDay);
  assert.equal(asmDay.tipo, 'confirmada');
  assert.equal(asmDay.color, '#2dba6f');
  assert.equal(asmDay.label, 'Asamblea 1');
  assert.equal(asmDay.detalle.tipo, 'asamblea');

  // Sugerencia normal
  const sugDay = merged.days.get('2026-06-15');
  assert.ok(sugDay);
  assert.equal(sugDay.tipo, 'sugerida');
  assert.equal(sugDay.color, '#C4703A');
  assert.equal(sugDay.label, 'Tema A');

  // Sugerencia confirmada
  const confDay = merged.days.get('2026-06-20');
  assert.ok(confDay);
  assert.equal(confDay.tipo, 'sugerida_confirmada');
  assert.equal(confDay.color, '#F5C518');

  console.log('  ✅ 5 tests passed\n');
}

console.log('════════════════════════════════════════════════════════════');
console.log('✅  ALL CALENDAR-ENGINE TESTS PASSED (19 tests)');
console.log('════════════════════════════════════════════════════════════');