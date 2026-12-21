// Marées : port de référence le plus proche de la ville + hauteurs Open-Meteo (pas de 15 min)
{
const OM_MARINE = 'https://marine-api.open-meteo.com/v1/marine';
// Ports de la Manche et de l'Atlantique (en Méditerranée, la marée est trop faible pour être utile)
const PORTS = [
  ['Dunkerque', 51.05, 2.37], ['Calais', 50.97, 1.86], ['Boulogne-sur-Mer', 50.73, 1.59], ['Le Tréport', 50.06, 1.37],
  ['Dieppe', 49.93, 1.08], ['Fécamp', 49.76, 0.37], ['Le Havre', 49.48, 0.11], ['Honfleur', 49.42, 0.23],
  ['Ouistreham', 49.29, -0.25], ['Port-en-Bessin', 49.35, -0.75], ['Saint-Vaast-la-Hougue', 49.59, -1.27], ['Cherbourg', 49.65, -1.63],
  ['Carteret', 49.37, -1.79], ['Granville', 48.83, -1.60], ['Saint-Malo', 48.64, -2.03], ['Saint-Cast', 48.64, -2.25],
  ['Erquy', 48.63, -2.47], ['Saint-Quay-Portrieux', 48.65, -2.83], ['Paimpol', 48.78, -3.04], ['Perros-Guirec', 48.82, -3.44],
  ['Trébeurden', 48.77, -3.58], ['Morlaix', 48.58, -3.83], ['Roscoff', 48.72, -3.97], ['Brignogan', 48.67, -4.33],
  ["L'Aber Wrac'h", 48.598, -4.562], ['Portsall', 48.56, -4.70], ['Le Conquet', 48.36, -4.77], ['Brest', 48.38, -4.49],
  ['Camaret-sur-Mer', 48.28, -4.59], ['Morgat', 48.22, -4.50], ['Douarnenez', 48.10, -4.33], ['Audierne', 48.02, -4.54],
  ['Le Guilvinec', 47.79, -4.28], ['Loctudy', 47.83, -4.17], ['Bénodet', 47.87, -4.11], ['Concarneau', 47.87, -3.91],
  ['Lorient', 47.73, -3.36], ['Port-Louis', 47.71, -3.35], ['Quiberon', 47.48, -3.12], ['La Trinité-sur-Mer', 47.58, -3.03],
  ['Port-Navalo', 47.55, -2.92], ['Vannes', 47.65, -2.76], ['Le Croisic', 47.29, -2.51], ['Saint-Nazaire', 47.27, -2.20],
  ['Pornic', 47.11, -2.10], ['Noirmoutier', 46.99, -2.22], ["Saint-Gilles-Croix-de-Vie", 46.69, -1.94], ["Les Sables-d'Olonne", 46.50, -1.79],
  ['La Rochelle', 46.15, -1.15], ['Saint-Martin-de-Ré', 46.20, -1.37], ['Rochefort', 45.94, -0.96], ['Royan', 45.62, -1.03],
  ['Arcachon', 44.66, -1.17], ['Capbreton', 43.65, -1.44], ['Bayonne', 43.50, -1.48], ['Saint-Jean-de-Luz', 43.39, -1.67]
];
const MAX_KM = 40;
const dist = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return 6371 * Math.hypot(x, y); };

function nearestPort(city) {
  let best = null;
  for (const [nom, lat, lon] of PORTS) { const d = dist(city.lat, city.lon, lat, lon); if (!best || d < best.d) best = { nom, lat, lon, d }; }
  return best && best.d <= MAX_KM ? best : null;
}

// Pleines et basses mers : extremums locaux affinés par une parabole
function extremes(t0, step, h) {
  const out = [];
  for (let i = 1; i < h.length - 1; i++) {
    const a = h[i - 1], b = h[i], c = h[i + 1];
    if (a == null || b == null || c == null) continue;
    const pm = b >= a && b > c, bm = b <= a && b < c;
    if (!pm && !bm) continue;
    const den = a - 2 * b + c, off = den ? 0.5 * (a - c) / den : 0;
    out.push({ k: pm ? 'PM' : 'BM', t: t0 + (i + off) * step, h: Math.round((b - 0.25 * (a - c) * off) * 100) / 100 });
  }
  return out;
}

async function fetchTide(city) {
  const port = nearestPort(city);
  if (!port) return null;
  const r = await fetch(`${OM_MARINE}?latitude=${port.lat}&longitude=${port.lon}&minutely_15=sea_level_height_msl&hourly=sea_surface_temperature&forecast_days=3&timezone=Europe%2FParis&cell_selection=sea`);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  const m = j.minutely_15;
  // Les heures sont en heure de Paris : on les convertit en horodatage avec le décalage fourni
  const toMs = s => Date.parse(s + ':00Z') - j.utc_offset_seconds * 1000;
  const t0 = toMs(m.time[0]), step = 15 * 60000;
  const h = m.sea_level_height_msl;
  const sst = {};
  j.hourly.time.forEach((t, i) => { sst[toMs(t)] = j.hourly.sea_surface_temperature[i]; });
  return { port: port.nom, t0, step, h, ext: extremes(t0, step, h), sst };
}

window.TIDE = { fetchTide, nearestPort };
}
