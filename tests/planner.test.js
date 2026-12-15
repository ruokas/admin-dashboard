import test from 'node:test';
import assert from 'node:assert/strict';
import {
  monthGrid,
  nextDue,
  transition,
  stageOf,
  calendarFile,
  shiftMonth,
} from '../planner.js';

test('Dienų ir savaičių skaičiavimas per metų bei laiko juostos pokyčius', () => {
  assert.equal(nextDue('2026-12-31', 'daily'), '2027-01-01');
  assert.equal(nextDue('2026-03-28', 'weekly'), '2026-04-04');
  assert.equal(nextDue('2026-02-29', 'weekly'), null);
  assert.equal(nextDue('2026-02-28', 'none'), null);
});

test('Mėnesio pabaiga išlaiko pradinę dieną net po vasario', () => {
  for (const [year, last] of [
    [2024, 29],
    [2025, 28],
  ]) {
    const first = {
      title: 'Suvestinė',
      period: 'monthly',
      due: year + '-01-31',
    };
    const tasks = [first];
    const feb = transition(tasks, first, 'done', () => 'feb');
    assert.equal(feb.due, year + '-02-' + last);
    const march = transition(tasks, feb, 'done', () => 'mar');
    assert.equal(march.due, year + '-03-31');
  }
});

test('Pakartotinis užbaigimas nedubliuoja kito darbo', () => {
  const task = {
    done: false,
    title: 'Patikra',
    due: '2026-10-10',
    period: 'daily',
  };
  const tasks = [task];
  for (const stage of ['doing', 'done', 'todo', 'done']) {
    transition(tasks, task, stage, () => 'next');
    assert.equal(stageOf(task), stage);
  }
  assert.equal(tasks.length, 2);
  assert.equal(tasks[1].due, '2026-10-11');
  assert.equal(stageOf(tasks[1]), 'todo');
  assert.equal(stageOf({ done: true }), 'done');
});

test('Mėnesio tinklelis nuo pirmadienio iki sekmadienio', () => {
  const days = monthGrid('2026-03-31');
  assert.equal(days.length, 42);
  assert.equal(days[0], '2026-02-23');
  assert.equal(days.at(-1), '2026-04-05');
  assert.equal(shiftMonth('2026-01-31', -1), '2025-12-01');
});

test('ICS failas saugo tik aktyvius terminus ir tinkamai koduoja tekstą', () => {
  const data = calendarFile(
    [
      {
        id: '1',
        title: 'Ataskaita, a;b\n' + 'ą'.repeat(100),
        due: '2026-12-01',
      },
      { id: '2', title: 'Atlikta', done: true, due: '2026-12-02' },
    ],
    'main',
    new Date('2026-11-01T10:00:00Z'),
  );
  assert.ok(data.includes('DTSTART;VALUE=DATE:20261201'));
  assert.ok(!data.includes('Atlikta'));
  assert.ok(data.includes('DTSTAMP:20261101T100000Z'));
  assert.ok(
    data
      .replaceAll('\r\n ', '')
      .includes('Ataskaita\\, a\\;b\\n' + 'ą'.repeat(100)),
  );
  assert.ok(
    data
      .split('\r\n')
      .every((line) => new TextEncoder().encode(line).length <= 75),
  );
});

test('Pakartotinis darbas paveldi susietą sistemą', () => {
  const task = {
    title: 'Bandymas',
    due: '2026-12-15',
    period: 'daily',
    systemId: 's',
  };
  const tasks = [task];
  transition(tasks, task, 'done', () => 'next');
  assert.equal(tasks[1].systemId, 's');
});
