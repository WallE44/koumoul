// Démarrage, réglages et mise à jour quotidienne à 7h00
{
const $ = id => document.getElementById(id);
const DEFAULT_CITY = { nom: 'Lannilis', insee: '29117', cp: '29870', lat: 48.5719, lon: -4.5244 };
const UPDATE_HOUR = 7;
const RETRY_MS = 15 * 60 * 1000;

const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
let settings = Object.assign({ city: DEFAULT_CITY, theme: 'ciel', wake: false }, store.get('ap.settings', {}));
let creds = store.get('ap.atmo.creds', {});
let data = AP.loadCache();
let lastTry = 0, busy = false;

// Dernier passage de 7h00 (aujourd'hui si déjà passé, sinon hier)
function last7am(now = new Date()) {
  const t = new Date(now); t.setHours(UPDATE_HOUR, 0, 0, 0);
  if (now < t) t.setDate(t.getDate() - 1);
  return t.getTime();
}
const bootSlot = last7am();

function needsRefresh() {
  return !data || !data.days || data.city?.insee !== settings.city.insee || (data.omAt || 0) < last7am();
}

function status(msg, info) {
  const s = $('status');
  s.textContent = msg || '';
  s.className = msg ? 'on' + (info ? ' info' : '') : '';
}

function render() {
  const v = $('view');
  if (!data?.days) { v.className = ''; v.innerHTML = ''; return; }
  const th = THEMES[settings.theme] || THEMES.ciel;
  v.className = 't-' + (THEMES[settings.theme] ? settings.theme : 'ciel');
  v.style.removeProperty('--sky');
  try { th.render(v, { ...data, city: settings.city }); }
  catch (e) { console.error(e); v.innerHTML = '<p style="padding:120px 24px;text-align:center">Affichage impossible. Ouvrez les réglages et choisissez un autre affichage.</p>'; }
  // Données anciennes : on le dit
  const age = Date.now() - (data.omAt || 0);
  const errs = data.errors || [];
  if (age > 26 * 3600 * 1000) status('Données du ' + new Date(data.omAt).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' }) + ' : la mise à jour a échoué, nouvel essai dans 15 min.');
  else if (errs.length) status(errs.join(' · '), true);
  else status('');
}

async function refresh(manual) {
  if (busy) return;
  busy = true; lastTry = Date.now();
  if (manual) status('Mise à jour…', true);
  try {
    const res = await AP.refreshAll(settings.city, creds);
    if (res.days) data = res;
    else data = { ...(data || {}), errors: res.errors };
  } catch (e) {
    console.error(e);
  } finally {
    busy = false;
    render();
    updLast();
  }
}

function check() {
  // Une fois par jour, après 7h00 : rechargement complet (libère la mémoire d'un écran toujours allumé)
  if (last7am() > bootSlot && navigator.onLine !== false) { location.reload(); return; }
  if (needsRefresh() && Date.now() - lastTry > RETRY_MS) refresh();
  else render();
}

// ---- réglages ----
function updLast() {
  const p = [];
  if (data?.omAt) p.push('Météo, air, pollens : ' + new Date(data.omAt).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }));
  if (data?.atmoAt) p.push('Atmo : ' + new Date(data.atmoAt).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }));
  $('lastUpd').textContent = p.length ? 'Dernière mise à jour. ' + p.join(' · ') : '';
}
function fillSettings() {
  $('curCity').textContent = `${settings.city.nom} (${settings.city.cp || settings.city.insee})`;
  $('themes').innerHTML = Object.entries(THEMES).map(([k, t]) => `<label><input type="radio" name="theme" value="${k}"${k === settings.theme ? ' checked' : ''}> ${t.name}${k === 'ciel' ? ' (par défaut)' : ''}</label>`).join('');
  $('atmoUser').value = creds.user || '';
  $('atmoPass').value = creds.pass || '';
  $('wake').checked = !!settings.wake;
  $('citySearch').value = '';
  $('cityList').innerHTML = '';
  updLast();
}
function save() { store.set('ap.settings', settings); }

$('gear').addEventListener('click', () => { fillSettings(); $('dlg').showModal(); });
$('themes').addEventListener('change', e => { settings.theme = e.target.value; save(); render(); });
$('wake').addEventListener('change', e => { settings.wake = e.target.checked; save(); wake(); });

let searchT;
$('citySearch').addEventListener('input', e => {
  clearTimeout(searchT);
  const q = e.target.value.trim();
  if (q.length < 2) { $('cityList').innerHTML = ''; return; }
  searchT = setTimeout(async () => {
    const param = /^\d{5}$/.test(q) ? 'codePostal=' + q : 'nom=' + encodeURIComponent(q) + '&boost=population&limit=8';
    try {
      const r = await fetch('https://geo.api.gouv.fr/communes?' + param + '&fields=nom,code,codesPostaux,centre,departement');
      const list = await r.json();
      const ul = $('cityList');
      ul.innerHTML = '';
      for (const c of list.filter(c => c.centre)) {
        const li = document.createElement('li'), b = document.createElement('button');
        b.type = 'button';
        b.textContent = `${c.nom} (${c.codesPostaux?.[0] || ''}${c.departement ? ', ' + c.departement.nom : ''})`;
        b.addEventListener('click', () => {
          settings.city = { nom: c.nom, insee: c.code, cp: c.codesPostaux?.[0] || '', lat: c.centre.coordinates[1], lon: c.centre.coordinates[0] };
          save(); fillSettings(); refresh(true);
        });
        li.append(b); ul.append(li);
      }
      if (!ul.children.length) ul.innerHTML = '<li><button type="button" disabled>Aucune ville trouvée</button></li>';
    } catch (err) { $('cityList').innerHTML = '<li><button type="button" disabled>Recherche impossible (pas de réseau ?)</button></li>'; }
  }, 350);
});

function readCreds() {
  creds = { user: $('atmoUser').value.trim(), pass: $('atmoPass').value };
  if (creds.user && creds.pass) store.set('ap.atmo.creds', creds);
  else { creds = {}; try { localStorage.removeItem('ap.atmo.creds'); localStorage.removeItem('ap.atmo.token'); } catch (e) {} }
}
$('atmoUser').addEventListener('change', readCreds);
$('atmoPass').addEventListener('change', readCreds);
$('atmoTest').addEventListener('click', async () => {
  readCreds();
  const m = $('atmoMsg');
  if (!creds.user) { m.textContent = 'Saisissez d\'abord l\'identifiant et le mot de passe.'; return; }
  m.textContent = 'Test en cours…';
  try {
    await AP.atmoToken(creds, true);
    const r = await AP.fetchAtmo(settings.city, creds);
    m.textContent = Object.keys(r).length ? 'Connexion réussie : les indices Atmo sont disponibles.' : 'Connexion réussie, mais aucun indice publié pour cette ville aujourd\'hui.';
    refresh(true);
  } catch (e) {
    m.textContent = e.name === 'TypeError' ? 'Le serveur Atmo refuse l\'accès depuis le navigateur ou le réseau est coupé.' : 'Échec : ' + e.message + ' (identifiants incorrects ?)';
  }
});
$('refreshNow').addEventListener('click', () => refresh(true));

// ---- écran allumé ----
let lock = null;
async function wake() {
  try {
    if (settings.wake && 'wakeLock' in navigator && document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen');
    else if (!settings.wake && lock) { await lock.release(); lock = null; }
  } catch (e) {}
}

// ---- démarrage ----
render();
if (needsRefresh()) refresh();
wake();
setInterval(check, 60 * 1000);
setInterval(() => window.THEME_TICK && THEME_TICK(), 20 * 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { check(); wake(); } });
addEventListener('online', check);

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
