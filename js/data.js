// Récupération, mise en forme et cache des données (Open-Meteo + Atmo France)
const OM_AIR = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const OM_METEO = 'https://api.open-meteo.com/v1/forecast';
const ATMO = 'https://admindata.atmo-france.org/api';
const PK = ['matin', 'aprem', 'soir'];
const HOURS = { matin: [7, 12], aprem: [13, 18], soir: [19, 23] };
const POLLENS = ['grass', 'birch', 'alder', 'mugwort', 'ragweed'];
const CACHE_KEY = 'ap.data.v1';

const sev = c => ({ 0: 0, 1: 1, 2: 2, 3: 3, 45: 4, 48: 4 }[c] ?? c);
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

async function getJSON(url, opt = {}, ms = 15000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { ...opt, signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

async function fetchOpenMeteo(city) {
  const q = `latitude=${city.lat}&longitude=${city.lon}&forecast_days=3&timezone=Europe%2FParis`;
  const [m, a] = await Promise.all([
    getJSON(`${OM_METEO}?${q}&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,relative_humidity_2m,uv_index`),
    getJSON(`${OM_AIR}?${q}&hourly=pm10,pm2_5,ozone,nitrogen_dioxide,european_aqi,${POLLENS.map(p => p + '_pollen').join(',')}`)
  ]);
  const h = m.hourly, ah = a.hourly;
  const days = [...new Set(h.time.map(t => t.slice(0, 10)))].slice(0, 3);
  const num = v => typeof v === 'number' && isFinite(v);
  const pick = (arr, idx) => idx.map(i => arr?.[i]).filter(num);
  const max = (l, d = null) => l.length ? Math.max(...l) : d;
  const min = (l, d = null) => l.length ? Math.min(...l) : d;
  return days.map(d => {
    const periods = {};
    for (const k of PK) {
      const [h0, h1] = HOURS[k];
      const idx = h.time.map((t, i) => [t, i]).filter(([t]) => t.slice(0, 10) === d && +t.slice(11, 13) >= h0 && +t.slice(11, 13) <= h1).map(([, i]) => i);
      const aidx = idx.map(i => ah.time.indexOf(h.time[i])).filter(i => i >= 0);
      const temps = pick(h.temperature_2m, idx);
      const codes = pick(h.weather_code, idx);
      const hum = pick(h.relative_humidity_2m, idx);
      periods[k] = {
        tmin: temps.length ? Math.round(min(temps)) : null,
        tmax: temps.length ? Math.round(max(temps)) : null,
        pluie: max(pick(h.precipitation_probability, idx), 0),
        mm: Math.round(pick(h.precipitation, idx).reduce((s, v) => s + v, 0) * 10) / 10,
        vent: Math.round(max(pick(h.wind_speed_10m, idx), 0)),
        rafale: Math.round(max(pick(h.wind_gusts_10m, idx), 0)),
        hum: hum.length ? Math.round(hum.reduce((s, v) => s + v, 0) / hum.length) : null,
        uv: Math.round(max(pick(h.uv_index, idx), 0) * 10) / 10,
        code: codes.length ? codes.reduce((b, c) => sev(c) > sev(b) ? c : b) : 3,
        aqi: max(pick(ah.european_aqi, aidx), null),
        pm25: max(pick(ah.pm2_5, aidx), null),
        pm10: max(pick(ah.pm10, aidx), null),
        o3: max(pick(ah.ozone, aidx), null),
        no2: max(pick(ah.nitrogen_dioxide, aidx), null),
        pol: Object.fromEntries(POLLENS.map(p => [p, max(pick(ah[p + '_pollen'], aidx), 0)]))
      };
    }
    return { date: d, periods };
  });
}

// ---- Atmo France (optionnel, identifiants saisis dans les réglages) ----
const TOKEN_KEY = 'ap.atmo.token';
async function atmoToken(creds, force = false) {
  if (!force) {
    try { const t = JSON.parse(localStorage.getItem(TOKEN_KEY)); if (t && t.exp > Date.now()) return t.token; } catch (e) {}
  }
  const r = await getJSON(`${ATMO}/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: creds.user, password: creds.pass }) });
  if (!r.token) throw new Error('Connexion Atmo refusée');
  try { localStorage.setItem(TOKEN_KEY, JSON.stringify({ token: r.token, exp: Date.now() + 50 * 60 * 1000 })); } catch (e) {}
  return r.token;
}
async function atmoGet(path, creds) {
  let token = await atmoToken(creds);
  try { return await getJSON(`${ATMO}${path}`, { headers: { Authorization: 'Bearer ' + token } }); }
  catch (e) {
    if (!/HTTP 401|HTTP 403/.test(e.message)) throw e;
    token = await atmoToken(creds, true);
    return getJSON(`${ATMO}${path}`, { headers: { Authorization: 'Bearer ' + token } });
  }
}
const feats = j => (j?.features || []).map(f => f.properties || {}).concat(Array.isArray(j) ? j : []);
async function fetchAtmo(city, creds) {
  const today = new Date(), yest = new Date(Date.now() - 864e5);
  const dates = [ymd(today), ymd(yest)];
  const out = {};
  for (const kind of ['atmo', 'pollens']) {
    for (const d of dates) {
      let rows = [];
      try { rows = feats(await atmoGet(`/v2/data/indices/${kind}?format=geojson&date=${d}&code_zone=${city.insee}`, creds)); } catch (e) { if (d === dates[0]) continue; throw e; }
      for (const p of rows) {
        const day = String(p.date_ech || '').slice(0, 10);
        if (!day) continue;
        out[day] ??= {};
        if (out[day][kind]) continue; // garder la diffusion la plus récente
        out[day][kind] = kind === 'atmo'
          ? { code: +p.code_qual, lib: p.lib_qual }
          : { code: +p.code_qual, lib: p.lib_qual, resp: p.pollen_resp, gram: +p.code_gram, boul: +p.code_boul, aul: +p.code_aul, arm: +p.code_arm, ambr: +p.code_ambr, oliv: +p.code_oliv };
      }
    }
  }
  return out;
}

function loadCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY)); } catch (e) { return null; }
}
function saveCache(d) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(d)); } catch (e) {}
}

// Récupère tout ; en cas d'échec d'une source, garde l'ancienne valeur.
async function refreshAll(city, creds) {
  const old = loadCache();
  const sameCity = old && old.city?.insee === city.insee;
  const res = { city, fetched: Date.now(), days: sameCity ? old.days : null, atmo: sameCity ? old.atmo : null, errors: [] };
  try { res.days = await fetchOpenMeteo(city); res.omAt = Date.now(); }
  catch (e) { res.errors.push('Météo et air : ' + e.message); res.omAt = sameCity ? old.omAt : null; }
  if (creds?.user && creds?.pass) {
    try { res.atmo = await fetchAtmo(city, creds); res.atmoAt = Date.now(); }
    catch (e) { res.errors.push('Atmo : ' + (e.name === 'TypeError' ? 'accès bloqué ou réseau indisponible' : e.message)); res.atmoAt = sameCity ? old.atmoAt : null; }
  }
  if (res.days) saveCache(res);
  return res;
}

window.AP = { refreshAll, loadCache, fetchAtmo, atmoToken, PK, POLLENS, ymd };
