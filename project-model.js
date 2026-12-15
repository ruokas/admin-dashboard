import { stageOf } from './planner.js';
export const groups = [
  'Operacinis valdymas',
  'Strateginiai projektai',
  'Kokybė ir mokymai',
];
export const states = {
  idea: 'Idėjos',
  todo: 'Planuojama',
  doing: 'Atliekama',
  blocked: 'Kliūtys',
  done: 'Atlikta',
};
export const priorities = ['Žemas', 'Įprastas', 'Aukštas'];
export const href = (type, id) => '#' + type + '/' + encodeURIComponent(id);
export function initialize(data, uid) {
  data.projects ??= [];
  data.tasks ??= [];
  for (const t of data.tasks) if (!t.id) t.id = uid();
}
export function historyTracker(data) {
  let before;
  const snapshot = (t) => [
    t.title,
    states[stageOf(t)],
    t.due,
    t.role,
    t.priority,
    t.projectId,
    t.systemId,
    t.description,
    JSON.stringify(t.checks),
  ];
  function reset(next) {
    before = new Map(
      (Array.isArray(next.tasks) ? next.tasks : [])
        .filter((t) => t?.id)
        .map((t) => [t.id, snapshot(t)]),
    );
  }
  reset(data);
  return {
    reset,
    track(next) {
      const labels = [
        'Darbas',
        'Būsena',
        'Terminas',
        'Atsakomybė',
        'Prioritetas',
        'Projektas',
        'Sistema',
        'Aprašymas',
        'Kontrolinis sąrašas',
      ];
      for (const t of Array.isArray(next.tasks) ? next.tasks : []) {
        if (!t?.id || !next.projects) continue;
        const old = before.get(t.id);
        const fields = snapshot(t);
        const diff = old
          ? labels.flatMap((name, i) =>
              old[i] === fields[i]
                ? []
                : [
                    i >= 5
                      ? name + ' · pakeista'
                      : name +
                        ' · ' +
                        (old[i] || '—') +
                        ' → ' +
                        (fields[i] || '—'),
                  ],
            )
          : ['Sukurtas darbas'];
        if (diff.length)
          (t.history ??= []).unshift({
            at: new Date().toISOString(),
            text: diff.join(' · '),
          });
      }
      reset(next);
    },
  };
}
export function removeProject(data, id) {
  data.projects = data.projects.filter((p) => p.id !== id);
  for (const t of data.tasks || []) if (t.projectId === id) delete t.projectId;
}
