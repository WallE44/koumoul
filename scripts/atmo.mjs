// Récupère les indices Atmo France (qualité de l'air + pollens) pour les villes de villes.json
// et les écrit dans atmo.json, lu ensuite par l'appli. Lancé par GitHub Actions.
import { readFile, writeFile } from 'node:fs/promises';

const API = 'https://admindata.atmo-france.org/api';
const { ATMO_USER, ATMO_PASS } = process.env;
if (!ATMO_USER || !ATMO_PASS) { console.error('Secrets ATMO_USER et ATMO_PASS manquants'); process.exit(1); }

const villes = JSON.parse(await readFile('villes.json', 'utf8'));
const ymd = d => d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });

const login = await fetch(`${API}/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: ATMO_USER, password: ATMO_PASS }) });
if (!login.ok) { console.error('Connexion Atmo refusée :', login.status); process.exit(1); }
const { token } = await login.json();
const H = { Authorization: 'Bearer ' + token };

const rows = j => (j?.features || []).map(f => f.properties || {}).concat(Array.isArray(j) ? j : []);
const out = { maj: new Date().toISOString(), source: 'Atmo France et les Associations agréées de surveillance de la qualité de l\'air (ODbL)', villes: {} };
let prev = {};
try { prev = JSON.parse(await readFile('atmo.json', 'utf8')).villes || {}; } catch {}

// Atmo filtre par date d'échéance : on demande aujourd'hui, demain, après-demain (et hier en secours)
const dates = [0, 1, 2, -1].map(k => ymd(new Date(Date.now() + k * 864e5)));
for (const v of villes) {
  const res = {};
  for (const kind of ['atmo', 'pollens']) {
    for (const d of dates) {
      // Indice par commune ; en Bretagne l'indice ATMO peut n'être publié qu'à l'échelle de l'intercommunalité
      let list = [];
      for (const zone of [v.insee, v.epci].filter(Boolean)) {
        const r = await fetch(`${API}/v2/data/indices/${kind}?format=geojson&date=${d}&code_zone=${zone}`, { headers: H });
        if (!r.ok) { console.warn(kind, zone, d, 'HTTP', r.status); continue; }
        list = rows(await r.json());
        if (list.length) { if (zone !== v.insee) console.log('  (intercommunalité', zone + ')'); break; }
      }
      console.log(kind, v.nom, d, list.length, 'ligne(s)');
      for (const p of list) {
        const day = String(p.date_ech || '').slice(0, 10);
        if (!day) continue;
        res[day] ??= {};
        if (res[day][kind]) continue;
        res[day][kind] = kind === 'atmo'
          ? { code: +p.code_qual, lib: p.lib_qual }
          : { code: +p.code_qual, lib: p.lib_qual, resp: p.pollen_resp, gram: +p.code_gram, boul: +p.code_boul, aul: +p.code_aul, arm: +p.code_arm, ambr: +p.code_ambr, oliv: +p.code_oliv };
      }
    }
  }
  out.villes[v.insee] = Object.keys(res).length ? res : (prev[v.insee] || {});
}
await writeFile('atmo.json', JSON.stringify(out, null, 1) + '\n');
console.log('atmo.json écrit');
