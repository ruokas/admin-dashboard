import test from 'node:test';
import assert from 'node:assert/strict';
import { schedule, shiftDay } from '../timeline.js';
const projects = [{ id: 'a' }, { id: 'empty' }],
  today = '2026-12-15';
const task = (due, id = 'a') => ({ projectId: id, due });
test('Laiko juosta išsaugo sutampančius terminus, nepriskirtų darbų neįtraukia', () => {
  const tasks = [task('2026-12-16'), task('2026-12-16'), task(today, 'other')];
  const { rows, days } = schedule(projects, tasks, today, null, 10);
  assert.equal(days[0], '2026-12-16');
  assert.equal(days.at(-1), '2026-12-25');
  assert.deepEqual(rows[0].days.get('2026-12-16'), tasks.slice(0, 2));
  assert.equal(rows[1].items.length, 0);
});
test('Telefone rodoma penkių dienų atkarpa, galima grįžti į šiandieną', () => {
  const tasks = [task('2026-11-02')];
  assert.equal(schedule(projects, tasks, today, null, 5).days[0], '2026-10-29');
  assert.equal(
    schedule(projects, tasks, today, today, 5).days.at(-1),
    '2026-12-19',
  );
  assert.equal(schedule(projects, [], today, null, 10).days[0], today);
});
test('Kalendorinės dienos nepriklauso nuo vasaros laiko ir metų ribos', () => {
  assert.equal(shiftDay('2026-03-29', 1), '2026-03-30');
  assert.equal(shiftDay('2027-01-01', -1), '2026-12-31');
  assert.equal(shiftDay('2028-02-28', 1), '2028-02-29');
});
