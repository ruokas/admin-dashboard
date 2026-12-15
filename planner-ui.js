import { states, href } from './project-model.js';
import { systemShortcut } from './resources.js';
import {
  monthGrid,
  shiftMonth,
  stages,
  stageOf,
  periods,
  calendarFile,
} from './planner.js';

function node(parent, tag, text) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  parent.append(el);
  return el;
}

export function renderLanes(
  container,
  tasks,
  today,
  move,
  edit,
  systems,
  projects,
) {
  const options =
    projects?.length || tasks.some((t) => ['blocked', 'idea'].includes(t.stage))
      ? states
      : stages;
  let dragged;
  for (const [key, name] of Object.entries(options)) {
    const lane = node(container, 'div');
    lane.className = 'lane';
    lane.dataset.stage = key;
    const items = tasks.filter((t) => stageOf(t) === key);
    const heading = node(lane, 'h3', name);
    node(heading, 'small', items.length);
    lane.ondragover = (e) => {
      if (!dragged) return;
      e.preventDefault();
      lane.classList.add('over');
    };
    lane.ondragleave = (e) => {
      if (!lane.contains(e.relatedTarget)) lane.classList.remove('over');
    };
    lane.ondrop = (e) => {
      e.preventDefault();
      if (dragged) move(dragged, key);
    };
    for (const task of items) {
      const card = node(lane, 'article');
      card.draggable = true;
      if (key === 'done') card.dataset.color = 'violet';
      card.ondragstart = (e) => {
        dragged = task;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', task.id);
      };
      card.ondragend = () => {
        dragged = null;
        container
          .querySelectorAll('.over')
          .forEach((l) => l.classList.remove('over'));
      };
      const grip = node(card, 'span');
      grip.className = 'grip';
      grip.title = 'Vilkite į kitą stulpelį';
      node(card, 'button', task.title).onclick = () => edit(task);
      const late = !task.done && task.due < today;
      const due = node(
        card,
        'small',
        task.due === today ? 'Šiandien' : (late ? 'Vėluoja · ' : '') + task.due,
      );
      if (late) due.className = 'late';
      if (periods[task.period] && task.period !== 'none' && !task.nextId)
        node(card, 'small', periods[task.period]);
      const project = projects?.find((p) => p.id === task.projectId);
      if (project) {
        const a = node(card, 'a', project.title);
        a.href = href('darbas', task.id);
        a.className = 'projectLink';
      }
      systemShortcut(card, systems?.get(task.systemId));
      const select = node(card, 'select');
      select.setAttribute('aria-label', 'Būsena · ' + task.title);
      for (const [value, title] of Object.entries(options))
        select.add(new Option(value === 'done' ? '✓ ' + title : title, value));
      select.value = key;
      select.onchange = () => move(task, select.value);
    }
    if (!items.length) node(lane, 'p', 'Darbų nėra');
  }
}

export function renderMonth(container, tasks, selected, today, select) {
  const header = node(container, 'div');
  header.className = 'monthBar';
  const date = new Date(selected + 'T00:00:00Z');
  node(
    header,
    'h3',
    date.toLocaleDateString('lt-LT', {
      timeZone: 'UTC',
      year: 'numeric',
      month: 'long',
    }),
  );
  for (const [label, title, value] of [
    ['‹', 'Ankstesnis mėnuo', shiftMonth(selected, -1)],
    ['Šiandien', 'Šiandien', today],
    ['›', 'Kitas mėnuo', shiftMonth(selected, 1)],
  ]) {
    const button = node(header, 'button', label);
    button.setAttribute('aria-label', title);
    button.onclick = () => select(value);
  }
  const grid = node(container, 'div');
  grid.className = 'monthGrid';
  for (const d of ['Pr', 'An', 'Tr', 'Kt', 'Pn', 'Št', 'Sk'])
    node(grid, 'small', d);
  const byDay = new Map();
  for (const task of tasks) {
    if (!byDay.has(task.due)) byDay.set(task.due, []);
    byDay.get(task.due).push(task);
  }
  for (const day of monthGrid(selected)) {
    const items = byDay.get(day) || [];
    const btn = node(grid, 'button');
    node(btn, 'span', Number(day.slice(-2)));
    if (day.slice(0, 7) !== selected.slice(0, 7)) btn.className = 'outside';
    if (day === today) btn.setAttribute('aria-current', 'date');
    btn.setAttribute('aria-pressed', String(day === selected));
    const pending = items.filter((t) => !t.done).length;
    btn.setAttribute(
      'aria-label',
      day + ' · darbų ' + items.length + ' · nebaigta ' + pending,
    );
    if (items.length) {
      btn.classList.toggle(
        'has-blocked',
        items.some((t) => stageOf(t) === 'blocked'),
      );
      const count = node(btn, 'b', pending || '✓');
      if (pending && day < today) count.className = 'late';
      btn.title = items.map((t) => t.title).join('\n');
    }
    btn.onclick = () => select(day);
  }
}

export function downloadCalendar(tasks, space) {
  const file = new Blob([calendarFile(tasks, space)], {
    type: 'text/calendar;charset=utf-8',
  });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = 'ED-Hub-darbai.ics';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
