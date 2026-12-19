// Only rebase an edit to one existing link. A group number is a position,
// so never infer the target of an edit after a structural group change.
export const linkFields = ['name', 'url', 't', 'tags'];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function mergeLink(base, local, remote) {
  if (!base || !same(base.groups, remote.groups)) return null;
  const index = base.data.findIndex((x, i) => !same(x, local.data[i]));
  if (index < 0) return null;
  const before = base.data[index],
    mine = local.data[index];
  if (!mine || mine.id !== before.id || mine.g !== before.g) return null;
  const original = local.data.slice();
  original[index] = before;
  if (!same({ ...local, data: original }, base)) return null;
  const theirs = remote.data.find((x) => x.id === mine.id);
  if (!theirs || theirs.g !== before.g) return null;
  const merged = { ...theirs },
    conflicts = [];
  for (const field of linkFields) {
    if (mine[field] === before[field] || mine[field] === theirs[field])
      continue;
    if (theirs[field] !== before[field]) conflicts.push(field);
    merged[field] = mine[field];
  }
  const desk = {
    ...remote,
    data: remote.data.map((x) => (x === theirs ? merged : x)),
  };
  return { desk, conflicts, mine, theirs };
}
