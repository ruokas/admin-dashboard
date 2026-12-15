export function validRecords({ projects, tasks = [] }) {
  const validId = (value) => typeof value === 'string' && value.length > 0;
  if (!Array.isArray(projects) || !Array.isArray(tasks)) return false;
  const ids = new Set();
  for (const p of projects) {
    if (
      !validId(p?.id) ||
      ids.has(p.id) ||
      typeof p.title !== 'string' ||
      !p.title.trim() ||
      !Number.isInteger(p.group) ||
      p.group < 0 ||
      p.group > 2
    )
      return false;
    ids.add(p.id);
  }
  const seen = new Set();
  for (const t of tasks) {
    if (
      !validId(t?.id) ||
      seen.has(t.id) ||
      typeof t.title !== 'string' ||
      typeof t.due !== 'string' ||
      (t.projectId != null && !ids.has(t.projectId))
    )
      return false;
    seen.add(t.id);
  }

  for (const t of tasks) {
    for (const key of ['checks', 'comments', 'history']) {
      const items = t[key];
      if (
        items !== undefined &&
        (!Array.isArray(items) ||
          items.some((item) => typeof item?.text !== 'string'))
      )
        return false;
    }
  }
  return true;
}
