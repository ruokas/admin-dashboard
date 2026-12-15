import { stageOf } from './planner.js';
import { states, href } from './project-model.js';
const symbols = { idea: '·', todo: '○', doing: '◐', blocked: '!', done: '✓' };
export function shiftDay(day, offset) {
  const date = new Date(day + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}
export function schedule(projects, tasks, today, start, width) {
  const rows = new Map(
    projects.map((p) => [p.id, { p, items: [], days: new Map() }]),
  );
  let first, last;
  for (const t of tasks) {
    const row = rows.get(t.projectId);
    if (!row) continue;
    row.items.push(t);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(t.due) ||
      !Number.isFinite(Date.parse(t.due))
    )
      continue;
    if (!row.days.has(t.due)) row.days.set(t.due, []);
    row.days.get(t.due).push(t);
    if (!first || t.due < first) first = t.due;
    if (!last || t.due > last) last = t.due;
  }
  const anchor =
    start ||
    (last < today ? shiftDay(last, 1 - width) : first > today ? first : today);
  return {
    rows: [...rows.values()],
    days: Array.from({ length: width }, (_, i) => shiftDay(anchor, i)),
    first,
    last,
  };
}
function node(parent, tag, cls, label) {
  const el = document.createElement(tag);
  el.className = cls;
  if (label != null) el.textContent = label;
  parent.append(el);
  return el;
}
function dot(el, key) {
  const mark = node(el, 'span', 'ink-dot ' + key, symbols[key]);
  mark.setAttribute('aria-hidden', 'true');
}
export function drawTimeline(root, model, move, today) {
  const { days, rows, first, last } = model,
    end = days.at(-1),
    start = days[0];
  root.replaceChildren();
  const tools = node(root, 'div', 'period-tools');
  const fmt = new Intl.DateTimeFormat('lt-LT', {
    timeZone: 'UTC',
    dateStyle: 'medium',
  });
  node(
    tools,
    'strong',
    '',
    fmt.format(new Date(start)) + ' – ' + fmt.format(new Date(end)),
  );
  const controls = node(tools, 'div', '');
  const button = (label, title, day) => {
    const b = node(controls, 'button', '', label);
    b.title = title;
    b.setAttribute('aria-label', title);
    b.onclick = () => move(day);
  };
  button('←', 'Ankstesnis laikotarpis', shiftDay(start, -days.length));
  button('Šiandien', 'Rodyti nuo šiandien', today);
  button('→', 'Kitas laikotarpis', shiftDay(start, days.length));
  if (first < start) button('Pirmas', 'Pirmas terminas', first);
  if (last > end)
    button(
      'Paskutinis',
      'Paskutinis terminas',
      shiftDay(last, 1 - days.length),
    );
  const axis = node(root, 'div', 'time-row axis');
  node(axis, 'span', '', 'Projektas / atlikta');
  for (const day of days) {
    const date = new Date(day),
      cell = node(axis, 'div', day === today ? 'now' : '');
    node(cell, 'b', '', date.getUTCDate());
    node(
      cell,
      'small',
      '',
      ['Sk', 'Pr', 'An', 'Tr', 'Kt', 'Pn', 'Št'][date.getUTCDay()],
    );
  }
  for (const { p, items, days: byDay } of rows) {
    const row = node(root, 'div', 'time-row');
    const link = node(row, 'a', 'time-name');
    link.href = href('projektas', p.id);
    node(link, 'strong', '', p.title);
    node(
      link,
      'small',
      '',
      items.filter((t) => stageOf(t) === 'done').length +
        ' / ' +
        items.length +
        ' atlikta',
    );
    const dates = [...byDay.keys()].sort();
    for (const day of days) {
      const cell = node(row, 'div', 'slot');
      if (day >= dates[0] && day <= dates.at(-1)) {
        cell.classList.add('track');
        cell.classList.toggle('first', day === dates[0]);
        cell.classList.toggle('last', day === dates.at(-1));
      }
      for (const t of byDay.get(day) || []) {
        const key = stageOf(t),
          a = node(cell, 'a', '');
        a.href = href('darbas', t.id);
        a.title = [t.title, states[key], day].join(' · ');
        a.setAttribute('aria-label', a.title);
        dot(a, key);
      }
    }
  }
  const legend = node(root, 'div', 'ink-legend');
  for (const key of ['done', 'doing', 'blocked', 'todo', 'idea']) {
    const label = node(legend, 'span', '');
    dot(label, key);
    label.append(states[key]);
  }
}
