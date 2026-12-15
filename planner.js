export const stages = { todo: 'Suplanuota', doing: 'Vykdoma', done: 'Atlikta' };
export const periods = {
  none: 'Nekartoti',
  daily: 'Kasdien',
  weekly: 'Kas savaitę',
  monthly: 'Kas mėnesį',
};

export function stageOf(task) {
  return task.done
    ? 'done'
    : ['doing', 'blocked', 'idea'].includes(task.stage)
      ? task.stage
      : 'todo';
}

// Use civil dates in UTC so daylight saving changes never shift the deadline.
function civil(day) {
  return new Date(day + 'T00:00:00Z');
}

function iso(date) {
  return date.toISOString().slice(0, 10);
}

export function nextDue(due, period, anchor) {
  const d = civil(due);
  if (!Number.isFinite(d.getTime()) || iso(d) !== due) return null;
  if (period === 'monthly') {
    const day = anchor || d.getUTCDate();
    d.setUTCMonth(d.getUTCMonth() + 2, 0);
    d.setUTCDate(Math.min(day, d.getUTCDate()));
  } else if (period === 'weekly' || period === 'daily') {
    d.setUTCDate(d.getUTCDate() + (period === 'weekly' ? 7 : 1));
  } else return null;
  return d.getUTCFullYear() > 9999 ? null : iso(d);
}

export function transition(tasks, task, stage, uid) {
  const wasDone = task.done;
  task.stage = stage;
  task.done = stage === 'done';
  if (!task.done || wasDone || task.nextId) return;
  const anchor = task.anchor || civil(task.due).getUTCDate();
  const due = nextDue(task.due, task.period, anchor);
  if (!due) return;
  const next = {
    id: uid(),
    title: task.title,
    due,
    period: task.period,
    done: false,
    stage: 'todo',
  };
  for (const key of [
    'systemId',
    'projectId',
    'priority',
    'role',
    'description',
  ])
    if (task[key]) next[key] = task[key];
  if (task.checks)
    next.checks = task.checks.map(({ text }) => ({ text, done: false }));
  if (task.period === 'monthly') next.anchor = anchor;
  task.nextId = next.id;
  tasks.push(next);
  return next;
}

export function monthGrid(selected) {
  const first = civil(selected.slice(0, 7) + '-01');
  const start = (first.getUTCDay() + 6) % 7;
  const date = new Date(first);
  date.setUTCMonth(date.getUTCMonth() + 1, 0);
  const days = date.getUTCDate();
  return Array.from({ length: Math.ceil((days + start) / 7) * 7 }, (_, i) => {
    const day = new Date(first);
    day.setUTCDate(i + 1 - start);
    return iso(day);
  });
}

export function shiftMonth(selected, offset) {
  const d = civil(selected);
  d.setUTCMonth(d.getUTCMonth() + offset, 1);
  return iso(d);
}

const escapeText = (text) =>
  String(text)
    .replace(/\\/g, '\\\\')
    .replace(/\r\n?|\n/g, '\\n')
    .replace(/[,;]/g, '\\$&');

// RFC 5545 limits a content line to 75 octets, including continuation spaces.
function fold(line) {
  let bytes = 0,
    result = '';
  const encoder = new TextEncoder();
  for (const char of line) {
    const len = encoder.encode(char).length;
    if (bytes + len > 75) {
      result += '\r\n ';
      bytes = 1;
    }
    result += char;
    bytes += len;
  }
  return result;
}

export function calendarFile(tasks, space, now = new Date()) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ED Hub//Darbai//LT',
    'CALSCALE:GREGORIAN',
  ];
  const stamp = now.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  for (const [index, t] of tasks.entries()) {
    if (t.done || !nextDue(t.due, 'daily')) continue;
    lines.push(
      'BEGIN:VEVENT',
      'UID:' + escapeText(space + '-' + (t.id || index)) + '@edhub.local',
      'DTSTAMP:' + stamp,
      'DTSTART;VALUE=DATE:' + t.due.replaceAll('-', ''),
      'SUMMARY:' + escapeText(t.title),
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    );
  }
  return [...lines, 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
