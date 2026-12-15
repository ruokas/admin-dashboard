import { emptyWorkspace, storageKey } from '../../storage.js';
import { currentSpace } from '../../workspaces.js';
const uid = () => crypto.randomUUID();
const day = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};
const space = currentSpace();
function sample() {
  const data = emptyWorkspace();
  const items = ['OPTAS', 'ESIS', 'Moodle'].map((title) => ({
    id: uid(),
    title,
    url: 'https://demo.invalid/' + title,
    type: 'link',
  }));
  data.groups.push({ name: 'Sistemos', hubSystems: true, id: uid(), items });
  data.tasks = [
    'Patvirtinti grafiką',
    'Parengti suvestinę',
    'Atnaujinti atmintinę',
  ].map((title, i) => ({
    id: uid(),
    title,
    due: day(i ? 0 : -1),
    systemId: items[i].id,
    done: false,
    period: 'none',
  }));
  return data;
}
if (space === 'main' && localStorage.getItem(storageKey(space)) === null)
  localStorage.setItem(storageKey(space), JSON.stringify(sample()));
window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload();
});
function demo(title) {
  const panel = document.createElement('dialog');
  panel.className = 'demoSystem';
  panel.innerHTML =
    '<h2></h2><p>Bandomasis sistemos atvėrimas. Prie tikros sistemos neprisijungta.</p><form method="dialog"><button>Grįžti į ED Hub</button></form>';
  panel.querySelector('h2').textContent = title;
  document.body.append(panel);
  panel.onclose = () => panel.remove();
  panel.showModal();
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (a?.hostname === 'demo.invalid') {
    e.preventDefault();
    demo(a.pathname.slice(1));
  }
});
await import('../../app.js');
