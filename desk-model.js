export const defaults = [
  'Ligoninės sistemos',
  'Personalas ir grafikai',
  'Statistika ir analizė',
  'Administravimas',
  'Mokymai ir kokybė',
  'Projektai ir įrankiai',
];
export const types = [
  'Sistema',
  'Google Sheets',
  'Excel',
  'OneDrive',
  'Word',
  'PDF',
  'Google Drive',
  'Aplikacija',
  'Teams',
  'PowerPoint',
];
export function safeLink(url) {
  try {
    const u = new URL(url);
    return (
      /^https?:\/\//i.test(url) &&
      !u.username &&
      !u.password &&
      ['http:', 'https:'].includes(u.protocol)
    );
  } catch {
    return false;
  }
}
export function fromLegacy(source) {
  const data = [],
    pins = [],
    groups = [];
  for (const g of Array.isArray(source?.groups) ? source.groups : []) {
    if (!Array.isArray(g?.items)) continue;
    const group =
      groups.push(
        String(g.name || g.title || 'Kita')
          .trim()
          .slice(0, 100) || 'Kita',
      ) - 1;
    for (const x of g.items) {
      if (typeof x?.url !== 'string' || !safeLink(x.url)) continue;
      const id = data.length,
        url = x.url,
        host = new URL(url).hostname;
      const t = /docs\.google\.com\/spreadsheets/i.test(url)
        ? 1
        : /onedrive|1drv\.ms|sharepoint/i.test(host)
          ? 3
          : host === 'drive.google.com'
            ? 6
            : /\.pdf($|[?#])/i.test(url)
              ? 5
              : 0;
      data.push({
        id,
        g: group,
        name:
          String(x.title || host)
            .trim()
            .slice(0, 200) || host,
        t,
        url,
        tags: String(x.note || '').slice(0, 1000),
      });
      if (x.pinned) pins.push(id);
    }
  }
  if (!groups.length) groups.push(...defaults);
  return { data, groups, pins, order: groups.map((_, i) => i), wide: [] };
}
// Group numbers are array positions. Remap all references in the same snapshot.
export function withoutEmptyGroup(doc, index) {
  if (
    !doc.order.includes(index) ||
    doc.groups.length <= 1 ||
    doc.data.some((x) => x.g === index)
  )
    return null;
  const shift = (g) => (g > index ? g - 1 : g);
  const remap = (list) => list.filter((g) => g !== index).map(shift);
  return {
    ...doc,
    groups: doc.groups.filter((_, i) => i !== index),
    order: remap(doc.order),
    wide: remap(doc.wide),
    data: doc.data.map((x) => ({ ...x, g: shift(x.g) })),
  };
}
export function validDesk(doc) {
  if (!doc) return false;
  const { data, groups, pins, order, wide } = doc;
  const str = (s, n) => typeof s === 'string' && s.length <= n;
  const subset = (a, allowed) =>
    Array.isArray(a) &&
    new Set(a).size === a.length &&
    a.every((i) => allowed.has(i));
  if (
    !Array.isArray(groups) ||
    !groups.length ||
    !groups.every((s) => str(s, 100) && s.trim()) ||
    !Array.isArray(data)
  )
    return false;
  const indices = new Set(groups.keys()),
    ids = new Set();
  for (const x of data) {
    if (
      !x ||
      !Number.isSafeInteger(x.id) ||
      x.id < 0 ||
      ids.has(x.id) ||
      !indices.has(x.g) ||
      !Number.isInteger(x.t) ||
      !types[x.t] ||
      !str(x.name, 200) ||
      !x.name.trim() ||
      !str(x.tags, 1000) ||
      !str(x.url, 8192) ||
      !safeLink(x.url)
    )
      return false;
    ids.add(x.id);
  }
  return (
    subset(order, indices) &&
    order.length === groups.length &&
    subset(wide, indices) &&
    subset(pins, ids)
  );
}
