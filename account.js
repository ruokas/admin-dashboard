import { configureAccount } from './connection.js';

async function request(path, method = 'GET', body, user) {
  const headers = { 'Content-Type': 'application/json' };
  if (user) headers['X-ED-User'] = encodeURIComponent(user);
  const response = await fetch('/api/' + path, {
    method,
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok)
    throw Object.assign(new Error('request'), { status: response.status });
  return response.json();
}

function showLogin(unavailable) {
  document.body.innerHTML = `
    <main id="account">
      <form>
        <h1>ED Hub</h1>
        <p>Vietinis serveris · SQLite</p>
        <label>Naudotojo vardas<input name="login" required minlength="3" maxlength="48" autocomplete="username"></label>
        <label>Slaptažodis<input type="password" name="password" minlength="12" maxlength="256" required autocomplete="current-password"></label>
        <small>Bent 12 simbolių</small>
        <p role="alert"></p>
        <button>Prisijungti</button>
        <button type="button">Sukurti paskyrą</button>
      </form>
    </main>`;
  const form = document.querySelector('#account form');
  const error = form.querySelector('[role=alert]');
  const [submit, toggle] = form.querySelectorAll('button');
  let registering = false;
  if (unavailable)
    error.textContent = 'Serveris nepasiekiamas. Pabandykite vėliau.';
  toggle.onclick = () => {
    registering = !registering;
    error.textContent = '';
    submit.textContent = registering ? 'Sukurti paskyrą' : 'Prisijungti';
    toggle.textContent = registering ? 'Jau turiu paskyrą' : 'Sukurti paskyrą';
    form.elements.password.autocomplete = registering
      ? 'new-password'
      : 'current-password';
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    submit.disabled = toggle.disabled = true;
    try {
      await request(
        registering ? 'register' : 'login',
        'POST',
        Object.fromEntries(new FormData(form)),
      );
      location.replace('/');
    } catch (err) {
      error.textContent =
        {
          400: 'Vardui naudokite 3–48 raides, skaitmenis arba . _ -',
          401: 'Netinkamas vardas arba slaptažodis.',
          409: 'Šis vardas jau naudojamas.',
          429: 'Per daug bandymų. Palaukite minutę.',
        }[err.status] || 'Nepavyko prisijungti prie serverio.';
      submit.disabled = toggle.disabled = false;
    }
  };
}

const sites = !!document.querySelector('script[data-sites]');
function showConnection(message, retry = false) {
  document.body.innerHTML =
    '<main id="account"><section><h1>ED Hub</h1><p role="status"></p></section></main>';
  document.querySelector('#account p').textContent = message;
  if (retry) {
    const button = document.createElement('button');
    button.textContent = 'Bandyti dar kartą';
    button.onclick = () => location.reload();
    document.querySelector('#account section').append(button);
  }
}
async function start() {
  const content = document.createDocumentFragment();
  if (sites) {
    content.append(...document.body.childNodes);
    showConnection('Atveriama jūsų darbo erdvė…');
  }
  let profile;
  try {
    profile = await request('account');
  } catch (error) {
    if (sites)
      return showConnection(
        error.status === 401
          ? 'Sesija baigėsi. Prisijunkite iš naujo.'
          : 'Nepavyko prisijungti prie „Sites“. Patikrinkite ryšį.',
        true,
      );
    showLogin(error.status !== 401);
    return;
  }
  if (sites) document.body.replaceChildren(content);
  const { login, spaces } = profile;
  const call = (path, method, body) => request(path, method, body, login);
  if (document.querySelector('#desk')) {
    const { startDesk } = await import('./desk.js');
    return startDesk({ sites, spaces, call });
  }
  const names = new Map(spaces.map((s) => [s.id, s.name]));
  configureAccount({
    sites,
    login,
    names,
    async name(id, name) {
      try {
        const result = await call(
          'spaces/' + id,
          names.has(id) ? 'PATCH' : 'POST',
          { name },
        );
        names.set(id, result.name);
      } catch (err) {
        throw new Error(
          err.status === 409
            ? 'Toks pavadinimas jau naudojamas.'
            : 'Nepavyko išsaugoti erdvės. Patikrinkite prisijungimą.',
        );
      }
    },
    read: (id) => call('spaces/' + id),
    version: async (id) => (await call('spaces/' + id + '/revision')).revision,
    async write(id, raw, revision) {
      try {
        return (await call('spaces/' + id, 'PUT', { raw, revision })).revision;
      } catch (err) {
        if (err.status === 409) throw new Error('conflict');
        throw err;
      }
    },
    async logout() {
      if (sites) {
        localStorage.setItem('edLogout', String(Date.now()));
        window.top.location.href = '/signout-with-chatgpt?return_to=%2F';
        return;
      }
      try {
        await call('logout', 'POST');
      } catch (err) {
        if (err.status !== 401) {
          alert('Atsijungti nepavyko.');
          return;
        }
      }
      localStorage.setItem('edLogout', String(Date.now()));
      location.replace('/');
    },
  });
  window.addEventListener('storage', (e) => {
    if (e.key === 'edLogout') location.reload();
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) location.reload();
  });
  await import('./app.js');
}
await start();
