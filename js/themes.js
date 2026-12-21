// Les quatre affichages : ciel (par défaut), tableau, cadran, classique
{
const PK = ['matin', 'aprem', 'soir'];
const PER = { matin: 'Matin', aprem: 'Après-midi', soir: 'Soir' };
const POL = [
  ['grass', 'Graminées', [1, 20, 50, 150], 'gram'],
  ['birch', 'Bouleau', [1, 10, 100, 500], 'boul'],
  ['alder', 'Aulne', [1, 10, 50, 200], 'aul'],
  ['mugwort', 'Armoise', [1, 10, 30, 100], 'arm'],
  ['ragweed', 'Ambroisie', [1, 5, 20, 50], 'ambr']
];
const LV = ['Nul', 'Faible', 'Moyen', 'Élevé', 'Très élevé', 'Extrême'];
const AQI = [[20, 'Bon'], [40, 'Correct'], [60, 'Moyen'], [80, 'Médiocre'], [100, 'Mauvais'], [1e9, 'Très mauvais']];
// Indices Atmo : ATMO 1-6 ; pollens 1-6 (0 = indisponible)
const ATMO_LIB = ['Indisponible', 'Bon', 'Moyen', 'Dégradé', 'Mauvais', 'Très mauvais', 'Extrêmement mauvais'];
const ATMO_LV = [0, 1, 2, 3, 4, 5, 5];
const POLA_LIB = ['Indisponible', 'Très faible', 'Faible', 'Modéré', 'Élevé', 'Très élevé', 'Extrêmement élevé'];
const POLA_LV = [0, 1, 1, 2, 3, 4, 5];

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = v => v ?? '–';
const polLevel = (v, th) => v == null || v < th[0] ? 0 : v < th[1] ? 1 : v < th[2] ? 2 : v < th[3] ? 3 : 4;
const aqiIdx = v => v == null ? -1 : AQI.findIndex(a => v <= a[0]);
const aqiLv = v => v == null ? 0 : [1, 1, 2, 3, 4, 5][aqiIdx(v)];
const aqiLib = v => v == null ? 'Indisponible' : AQI[aqiIdx(v)][1];
const LATIN = { ALNUS: 'aulne', AMBROSIA: 'ambroisie', ARTEMISI: 'armoise', ARTEMISIA: 'armoise', BETULA: 'bouleau', GRAMINEE: 'graminées', OLEA: 'olivier', CUPRESSACEAE: 'cyprès' };
const latin = s => String(s).split(/\s+/).map(w => LATIN[w] || w.toLowerCase()).join(', ');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const dt = (d, o) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', o);
const longDate = d => cap(dt(d, { weekday: 'long', day: 'numeric', month: 'long' }));
const dayShort = (d, i) => i === 0 ? 'Aujourd\'hui' : i === 1 ? 'Demain' : cap(dt(d, { weekday: 'long' }));
const curPk = () => { const h = new Date().getHours(); return h < 13 ? 'matin' : h < 19 ? 'aprem' : 'soir'; };

function ctx(D) {
  const days = D.days;
  const polLv = (di, pk, k) => polLevel(days[di].periods[pk].pol[k], POL.find(p => p[0] === k)[2]);
  const polMax = (di, pk) => Math.max(...POL.map(([k]) => polLv(di, pk, k)));
  const polDay = di => Math.max(...PK.map(p => polMax(di, p)));
  const polTop = di => POL.map(([k, nm]) => [nm, Math.max(...PK.map(pk => polLv(di, pk, k)))]).sort((a, b) => b[1] - a[1])[0];
  const aqiDay = di => { const l = PK.map(p => days[di].periods[p].aqi).filter(v => v != null); return l.length ? Math.max(...l) : null; };
  const atmo = di => D.atmo?.[days[di].date] || {};
  return { days, polLv, polMax, polDay, polTop, aqiDay, atmo };
}

// ---- icônes météo animées ----
function wx(c) {
  if (c === 0) return ['sun', 'Ensoleillé'];
  if (c <= 2) return ['part', 'Éclaircies'];
  if (c === 3) return ['cloud', 'Couvert'];
  if (c <= 48) return ['fog', 'Brouillard'];
  if (c <= 57) return ['drizzle', 'Bruine'];
  if (c <= 67) return ['rain', 'Pluie'];
  if (c <= 77) return ['snow', 'Neige'];
  if (c <= 82) return ['rain', 'Averses'];
  if (c <= 86) return ['snow', 'Averses de neige'];
  return ['storm', 'Orage'];
}
const SUN = '<g class="sun"><circle cx="34" cy="26" r="11" fill="#ffc83d"/><g stroke="#ffc83d" stroke-width="4" stroke-linecap="round"><path d="M34 6v5M34 41v5M14 26h5M49 26h5M20 12l3.5 3.5M44.5 36.5 48 40M48 12l-3.5 3.5M23.5 36.5 20 40"/></g></g>';
const CLOUD = f => `<path class="cl" d="M18 50h30a11 11 0 0 0 0-22 15 15 0 0 0-28-3 12 12 0 0 0-2 25z" fill="${f}"/>`;
const DROPS = k => Array.from({ length: k }, (_, i) => `<path class="dr" style="animation-delay:${i * .25}s" d="M${20 + i * 10} 54l-3 7" stroke="#5bb8f0" stroke-width="3.5" stroke-linecap="round"/>`).join('');
const ICON = {
  sun: () => SUN,
  part: f => SUN + CLOUD(f[0]),
  cloud: f => CLOUD(f[1]),
  fog: f => CLOUD(f[0]) + `<path class="cl" d="M12 56h40M18 62h30" stroke="${f[1]}" stroke-width="3.5" stroke-linecap="round"/>`,
  drizzle: f => CLOUD(f[1]) + DROPS(2),
  rain: f => CLOUD(f[2]) + DROPS(4),
  snow: f => CLOUD(f[1]) + '<g class="sn" fill="#cfe6f5"><circle cx="22" cy="58" r="3"/><circle cx="34" cy="60" r="3"/><circle cx="46" cy="58" r="3"/></g>',
  storm: f => CLOUD(f[2]) + '<path class="bolt" d="M34 50l-6 9h6l-4 8 10-12h-6l4-5z" fill="#ffc83d"/>'
};
const PAL = { white: ['#ffffff', '#eef3f6', '#d4dde3'], grey: ['#c9d3d8', '#9fb0b8', '#77898f'], night: ['#56626e', '#46525d', '#38434d'] };
const svg = (c, p = 'grey') => `<svg viewBox="0 0 68 68" aria-hidden="true">${ICON[wx(c)[0]](PAL[p])}</svg>`;
const SKY = { sun: 'linear-gradient(170deg,#1f7fd1,#5fb4ea 60%,#9fd6f5)', part: 'linear-gradient(170deg,#3b78b4,#7aa9cf 60%,#b5cfe2)', cloud: 'linear-gradient(170deg,#56687a,#7f93a3 70%,#a4b3bf)', fog: 'linear-gradient(170deg,#7d8b95,#a3aeb5)', drizzle: 'linear-gradient(170deg,#3e5266,#647b8f 65%,#8a9eae)', rain: 'linear-gradient(170deg,#2c3d50,#4d6176 65%,#70859a)', snow: 'linear-gradient(170deg,#6f8aa3,#b7c8d6)', storm: 'linear-gradient(170deg,#1f2530,#3c4656)' };

// ---- A : Ciel ----
function ciel(el, D) {
  const C = ctx(D), pk = curPk(), x = C.days[0].periods[pk], k = wx(x.code);
  el.style.setProperty('--sky', SKY[k[0]]);
  // Fond vidéo selon le temps (créé une seule fois, hors du rendu, pour ne pas redémarrer chaque minute)
  // Vidéos Pixabay ; « tempête » prend le dessus quand les rafales dépassent 80 km/h
  const VID = { sun: 'soleil', part: 'soleil', cloud: 'nuages', fog: 'brouillard', drizzle: 'pluie', rain: 'pluie', snow: 'neige', storm: 'orage' };
  const vk = x.rafale >= 80 && k[0] !== 'storm' ? 'tempete' : VID[k[0]];
  let bg = document.getElementById('bgv');
  if (!bg) {
    bg = document.createElement('div'); bg.id = 'bgv';
    bg.innerHTML = '<video muted loop playsinline preload="auto"></video><div class="veil"></div>';
    document.body.prepend(bg);
  }
  const v = bg.querySelector('video'), src = D.video === false || !vk ? null : 'videos/' + vk + '.mp4';
  bg.className = 'v-' + vk;
  bg.style.setProperty('--sky', SKY[k[0]]);
  bg.hidden = !src;
  if (!src) { v.pause(); v.removeAttribute('src'); v.load(); }
  el.classList.toggle('has-vid', !!src);
  if (src && !v.src.endsWith(src)) {
    v.src = src;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) v.play().catch(() => {});
  }
  const TITRES = ['Aujourd\'hui', 'Demain', 'Après-demain'];
  const slots = C.days.map((d, di) => `<div class="dgrp day${di}"><div class="dt">${TITRES[di]} <span>${dt(d.date, { weekday: 'long', day: 'numeric' })}</span></div><div class="slots">` + PK.map(p => {
    const y = d.periods[p];
    return `<div class="slot"><div class="h">${PER[p]}</div>${svg(y.code, 'white')}<div class="t">${n(y.tmax)}°</div><div class="r"><i style="width:${y.pluie}%"></i></div><small>${y.pluie} % pluie</small></div>`;
  }).join('') + '</div></div>').join('');
  const sc = (lv, cnt) => '<div class="scale">' + [1, 2, 3, 4, 5].slice(0, cnt).map(i => `<span class="l${i}${i === lv ? ' on' : ''}"></span>`).join('') + '</div>';
  // Air et pollens d'un jour : indice officiel si disponible, sinon Open-Meteo
  const rd = di => {
    const at = C.atmo(di), aq = C.aqiDay(di), pl = C.polDay(di), top = C.polTop(di), polA = at.pollens?.code;
    const pm = Math.max(...PK.map(p => C.days[di].periods[p].pm25 ?? 0));
    const air = { txt: at.atmo?.code ? ATMO_LIB[at.atmo.code] : aqiLib(aq), lv: at.atmo?.code ? ATMO_LV[at.atmo.code] : aqiLv(aq), sub: `Particules fines : ${n(pm)} µg/m³` };
    const pol = polA
      ? { txt: POLA_LIB[polA], lv: POLA_LV[polA], sub: polA >= 3 && at.pollens.resp ? 'En cause : ' + latin(at.pollens.resp) : pl ? top[0] + ' en tête' : 'Aucun pollen à surveiller' }
      : { txt: pl ? LV[pl] : 'Hors saison', lv: pl, sub: pl ? top[0] + ' en tête' : 'Aucun pollen prévu' };
    return [air, pol];
  };
  const card = (k, o) => `<div class="rd"><div class="k">${k}</div><div class="val">${esc(o.txt)}</div>${sc(o.lv, 5)}<p>${esc(o.sub)}</p></div>`;
  const [a0, p0] = rd(0), [a1, p1] = rd(1);
  el.innerHTML = `<div class="top"><div><div class="city">${esc(D.city.nom)} · ${longDate(C.days[0].date)}</div><div class="temp">${n(x.tmax)}°</div><div class="cond">${k[1]} · vent ${x.vent} km/h, rafales ${x.rafale} km/h</div></div>${tideBlock(D.tide)}<div class="big">${svg(x.code, 'white')}</div></div>
  <div class="strip">${slots}</div>
  <div class="reads">
   <div class="rg"><div class="rh">Aujourd'hui</div>${card('Qualité de l\'air', a0)}${card('Pollens', p0)}</div>
   <div class="rg"><div class="rh">Demain</div>${card('Qualité de l\'air', a1)}${card('Pollens', p1)}</div>
  </div>`;
}


// ---- Marée (style Ciel) : horloge dans le sens horaire, pleine mer en haut ----
function tideBlock(T) {
  if (!T || !T.h?.length) return '';
  const now = Date.now();
  const ext = T.ext;
  const prev = [...ext].reverse().find(e => e.t <= now), next = ext.find(e => e.t > now);
  if (!prev || !next) return '';
  const nextPM = ext.find(e => e.t > now && e.k === 'PM'), nextBM = ext.find(e => e.t > now && e.k === 'BM');
  const rising = next.k === 'PM';
  const f = Math.max(0, Math.min(1, (now - prev.t) / (next.t - prev.t)));
  // Sens horaire depuis le haut : pleine mer (0°) → descend à droite → basse mer (180°) → monte à gauche
  const ang = (rising ? 180 + 180 * f : 180 * f) * Math.PI / 180;
  const hx = 150 + 100 * Math.sin(ang), hy = 150 - 100 * Math.cos(ang);
  const i = Math.max(0, Math.min(T.h.length - 1, Math.round((now - T.t0) / T.step)));
  const range = Math.abs(next.h - prev.h) || 1;
  const pct = Math.max(0, Math.min(1, ((T.h[i] ?? prev.h) - Math.min(prev.h, next.h)) / range));
  const coef = Math.round(Math.abs(next.h - prev.h) / 6.1 * 100);
  const hm = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
  const dayOf = t => { const d = new Date(t), td = new Date(); return d.toDateString() === td.toDateString() ? '' : 'demain '; };
  const mins = Math.max(0, Math.round((next.t - now) / 60000));
  const hours = Object.keys(T.sst).map(Number);
  const hk = hours.reduce((b, k) => Math.abs(k - now) < Math.abs(b - now) ? k : b, hours[0]);
  const sst = T.sst[hk];
  const lvl = 268 - pct * 236;
  const ticks = Array.from({ length: 12 }, (_, k) => { const r = k * Math.PI / 6; return `<line x1="${150 + 118 * Math.sin(r)}" y1="${150 - 118 * Math.cos(r)}" x2="${150 + 128 * Math.sin(r)}" y2="${150 - 128 * Math.cos(r)}"/>`; }).join('');
  const clock = `<svg class="tclock" viewBox="-64 0 428 300" aria-hidden="true"><defs><clipPath id="tcc"><circle cx="150" cy="150" r="128"/></clipPath></defs>
   <circle cx="150" cy="150" r="128" fill="rgba(255,255,255,.08)" stroke="rgba(255,255,255,.45)" stroke-width="2"/>
   <rect x="0" y="${lvl}" width="300" height="300" fill="rgba(91,184,240,.38)" clip-path="url(#tcc)"/>
   <g stroke="rgba(255,255,255,.55)" stroke-width="2">${ticks}</g>
   <text x="150" y="46" text-anchor="middle" fill="#fff" font-size="20" font-weight="600">Pleine mer</text>
   <text x="150" y="266" text-anchor="middle" fill="#fff" font-size="20" font-weight="600">Basse mer</text>
   <text x="362" y="157" text-anchor="end" fill="#fff" font-size="21">descend</text>
   <text x="-62" y="157" fill="#fff" font-size="21">monte</text>
   <line x1="150" y1="150" x2="${hx}" y2="${hy}" stroke="#ffc83d" stroke-width="6" stroke-linecap="round"/><circle cx="150" cy="150" r="9" fill="#ffc83d"/></svg>`;
  const stat = (k, v) => `<div class="ts"><div class="k">${k}</div><div class="v">${v}</div></div>`;
  return `<div class="tide"><div class="rh">Marée · ${esc(T.port)}</div><div class="tin">${clock}<div class="tst">
   <div class="tnow"><b>${rising ? 'Montante' : 'Descendante'}</b><span>${rising ? 'Pleine' : 'Basse'} mer dans ${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, '0')}</span></div>
   ${stat('Pleine mer', nextPM ? dayOf(nextPM.t) + hm(nextPM.t) : '–')}${stat('Basse mer', nextBM ? dayOf(nextBM.t) + hm(nextBM.t) : '–')}
   ${stat('Coefficient', '≈ ' + coef)}${stat('Eau', sst != null ? String(Math.round(sst * 10) / 10).replace('.', ',') + ' °C' : '–')}
  </div></div></div>`;
}

// ---- B : Tableau ----
function tableau(el, D) {
  const C = ctx(D);
  const head1 = '<tr><th></th>' + C.days.map((d, i) => `<th colspan="3" class="sep">${dayShort(d.date, i)} ${dt(d.date, { day: 'numeric' })}</th>`).join('') + '</tr>';
  const head2 = '<tr><th></th>' + C.days.map(() => PK.map((p, j) => `<th${j === 0 ? ' class="sep"' : ''}>${PER[p]}</th>`).join('')).join('') + '</tr>';
  const row = (lab, f) => `<tr><th>${lab}</th>` + C.days.map((d, di) => PK.map((p, j) => f(d.periods[p], di, p, j === 0 ? ' sep' : '')).join('')).join('') + '</tr>';
  const dayRow = (lab, f) => `<tr><th>${lab}</th>` + C.days.map((d, di) => f(C.atmo(di), di)).join('') + '</tr>';
  const lvCell = (lv, txt, s) => `<td class="c l${lv}${s}">${txt}</td>`;
  const grp = t => `<tr class="grp"><th colspan="10">${t}</th></tr>`;
  const hasAtmo = C.days.some((d, i) => C.atmo(i).atmo || C.atmo(i).pollens);
  el.innerHTML = `<header><h1>${esc(D.city.nom)}</h1><p>Mis à jour ${dt(C.days[0].date, { weekday: 'long', day: 'numeric', month: 'long' })}, 7h00</p></header>
  <div class="wrap"><table><thead>${head1}${head2}</thead><tbody>
  ${grp('MÉTÉO')}
  ${row('Ciel', (x, di, p, s) => `<td class="${s}">${svg(x.code)}</td>`)}
  ${row('Température', (x, di, p, s) => `<td class="${s}">${n(x.tmax)}°</td>`)}
  ${row('Pluie', (x, di, p, s) => `<td class="${s}">${x.pluie}<small> %</small></td>`)}
  ${row('Rafales', (x, di, p, s) => `<td class="${s}">${x.rafale}<small> km/h</small></td>`)}
  ${grp('AIR')}
  ${row('Indice européen', (x, di, p, s) => lvCell(aqiLv(x.aqi), n(x.aqi), s))}
  ${hasAtmo ? dayRow('Indice officiel', a => `<td colspan="3" class="c sep l${ATMO_LV[a.atmo?.code || 0]}">${ATMO_LIB[a.atmo?.code || 0]}</td>`) : ''}
  ${grp('POLLENS')}
  ${hasAtmo ? dayRow('Indice officiel', a => `<td colspan="3" class="c sep l${POLA_LV[a.pollens?.code || 0]}">${POLA_LIB[a.pollens?.code || 0]}</td>`) : ''}
  ${POL.map(([k, nm]) => row(nm, (x, di, p, s) => { const l = C.polLv(di, p, k); return lvCell(l, l ? LV[l] : '–', s); })).join('')}
  </tbody></table></div>
  <div class="legend">${LV.map((l, i) => `<span class="l${i}">${l}</span>`).join('')}</div>`;
}

// ---- C : Cadran ----
const COL = ['#2a323b', '#2fa84f', '#e3c800', '#f07d00', '#d92a1c', '#7d2380'];
function cadran(el, D) {
  const C = ctx(D), d0 = C.days[0], pk = curPk(), x = d0.periods[pk];
  const risk = (di, p) => Math.max(aqiLv(C.days[di].periods[p].aqi), C.polMax(di, p));
  const arc = (a0, a1, r) => { const p = a => [200 + r * Math.sin(a * Math.PI / 12), 200 - r * Math.cos(a * Math.PI / 12)]; const [x0, y0] = p(a0), [x1, y1] = p(a1); return `M${x0} ${y0}A${r} ${r} 0 ${a1 - a0 > 12 ? 1 : 0} 1 ${x1} ${y1}`; };
  const seg = [[7, 13, 'matin'], [13, 19, 'aprem'], [19, 24, 'soir']];
  const ring = `<svg class="ring" viewBox="0 0 400 400" aria-hidden="true"><circle cx="200" cy="200" r="170" fill="none" stroke="#141a21" stroke-width="22"/>` +
    seg.map(([a, b, p]) => `<path d="${arc(a + .15, b - .15, 170)}" fill="none" stroke="${COL[risk(0, p)]}" stroke-width="22" stroke-linecap="round" opacity="${p === pk ? 1 : .55}"/>`).join('') +
    seg.map(([a, b, p]) => `<path d="${arc(a + .15, b - .15, 140)}" fill="none" stroke="#3d8fd1" stroke-width="6" stroke-linecap="round" opacity="${.15 + d0.periods[p].pluie / 140}"/>`).join('') +
    `<circle id="hand" cx="200" cy="30" r="9" fill="#e8edf2" stroke="#07090d" stroke-width="4"/>` +
    [0, 6, 12, 18].map(hh => { const a = hh * Math.PI / 12; return `<text x="${200 + 192 * Math.sin(a)}" y="${200 - 192 * Math.cos(a) + 5}" fill="#5c6874" font-size="14" text-anchor="middle" font-family="Jost">${hh}h</text>`; }).join('') + '</svg>';
  const worst = Math.max(...PK.map(p => risk(0, p)));
  const aq = C.aqiDay(0), pl = C.polDay(0), at = C.atmo(0);
  const msg = worst <= 1 ? 'Rien à signaler, <b>journée calme</b> pour les allergies.' : worst === 2 ? '<b>Vigilance modérée</b> aujourd\'hui.' : '<b>Risque élevé</b> aujourd\'hui, limitez les sorties.';
  el.innerHTML = `<div class="dial">${ring}<div class="mid"><div class="clock" id="clk"></div><div class="date">${longDate(d0.date)}</div><div class="now">${svg(x.code, 'night')}${n(x.tmax)}° · ${wx(x.code)[1].toLowerCase()}</div></div></div>
  <div class="side"><h2>${esc(D.city.nom)}</h2><p class="alert">${msg}</p>
   <div class="kv"><span class="dot l${aqiLv(aq)}"></span><span>Qualité de l'air</span><span class="s">${aqiLib(aq)}</span>
   ${at.atmo?.code ? `<span class="dot l${ATMO_LV[at.atmo.code]}"></span><span>Air, indice officiel</span><span class="s">${ATMO_LIB[at.atmo.code]}</span>` : ''}
   <span class="dot l${pl}"></span><span>Pollens${pl ? ' · ' + C.polTop(0)[0].toLowerCase() : ''}</span><span class="s">${pl ? LV[pl] : 'Hors saison'}</span>
   ${at.pollens?.code ? `<span class="dot l${POLA_LV[at.pollens.code]}"></span><span>Pollens, indice officiel</span><span class="s">${POLA_LIB[at.pollens.code]}</span>` : ''}
   <span class="dot" style="background:#3d8fd1;opacity:${.25 + x.pluie / 140}"></span><span>Pluie</span><span class="s">${x.pluie} %</span>
   <span class="dot" style="background:#8b97a3"></span><span>Rafales</span><span class="s">${x.rafale} km/h</span></div>
   <div class="next">${[1, 2].map(di => { const d = C.days[di], y = d.periods.aprem; return `<div class="nx"><div class="d">${dayShort(d.date, di)}</div><div class="row">${svg(y.code, 'night')}${n(y.tmax)}°</div><div class="bars">${PK.map(p => `<i style="background:${COL[risk(di, p)]}"></i>`).join('')}</div></div>`; }).join('')}</div>
  </div>
  <div class="legend"><span><span class="dot l1"></span>Calme</span><span><span class="dot l2"></span>Modéré</span><span><span class="dot l3"></span>Élevé</span><span><span class="dot l4"></span>Très élevé</span><span>Anneau extérieur : risque air + pollens · anneau intérieur : pluie</span></div>`;
  tick();
}
function tick() {
  const c = document.getElementById('clk'), h = document.getElementById('hand');
  if (!c || !h) return;
  const t = new Date();
  c.textContent = t.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  h.setAttribute('transform', `rotate(${(t.getHours() + t.getMinutes() / 60) * 15} 200 200)`);
}

// ---- Classique (première maquette) ----
function classique(el, D) {
  const C = ctx(D), d0 = C.days[0], cur = curPk(), p = d0.periods[cur], at = C.atmo(0);
  const aq = C.aqiDay(0), pl = C.polDay(0), top = C.polTop(0);
  const uv = Math.max(...PK.map(k => d0.periods[k].uv || 0));
  const uvL = uv < 3 ? 1 : uv < 6 ? 2 : uv < 8 ? 3 : 4;
  const polCls = l => 'l' + l;
  const gauges = [
    [at.atmo?.code ? 'l' + ATMO_LV[at.atmo.code] : 'l' + aqiLv(aq), 'Qualité de l\'air', at.atmo?.code ? ATMO_LIB[at.atmo.code] : aqiLib(aq), at.atmo?.code ? 'Indice officiel' : 'Indice européen ' + n(aq)],
    [at.pollens?.code ? 'l' + POLA_LV[at.pollens.code] : polCls(pl), 'Pollens', at.pollens?.code ? POLA_LIB[at.pollens.code] : pl ? LV[pl] : 'Hors saison', pl ? top[0] + ' en tête' : 'Aucun pollen mesuré'],
    ['l' + uvL, 'UV', ['', 'Faible', 'Modéré', 'Fort', 'Très fort'][uvL], 'Indice max ' + uv]
  ];
  el.innerHTML = `<header><div class="in"><h1>${esc(D.city.nom)} · air, pollens, météo</h1><p>Mis à jour le ${dt(d0.date, { weekday: 'long', day: 'numeric', month: 'long' })} à 7h00</p></div></header>
  <main><div class="hero"><div class="now">${svg(p.code)}<div><div class="d">${PER[cur]} · ${wx(p.code)[1]}</div><div class="t">${n(p.tmax)}°</div><div class="d">Pluie ${p.pluie} % · vent ${p.vent} km/h, rafales ${p.rafale} km/h</div></div></div>
  <div class="gauges">${gauges.map(([c, b, s, sm]) => `<div class="g ${c}"><b>${b}</b><strong>${esc(s)}</strong><small>${esc(sm)}</small></div>`).join('')}</div></div>
  <h2>Les trois prochains jours</h2><div class="days">${C.days.map((d, di) => `<div class="day"><h3>${di === 0 ? 'Aujourd\'hui, ' + dt(d.date, { weekday: 'long', day: 'numeric', month: 'long' }) : di === 1 ? 'Demain, ' + dt(d.date, { weekday: 'long', day: 'numeric', month: 'long' }) : longDate(d.date)}</h3><div class="row">` +
    PK.map(k => { const x = d.periods[k], l = C.polMax(di, k); return `<div class="p"><div class="lab">${PER[k]}</div>${svg(x.code)}<div><div class="tp">${x.tmin === x.tmax ? n(x.tmax) : x.tmin + '–' + x.tmax}°</div><div class="w">${wx(x.code)[1]} · pluie ${x.pluie} %<br>vent ${x.vent} km/h, rafales ${x.rafale} km/h</div></div><div class="pills"><span class="pill l${aqiLv(x.aqi)}">Air ${aqiLib(x.aqi).toLowerCase()}</span><span class="pill ${polCls(l)}">Pollens ${l ? LV[l].toLowerCase() : 'nuls'}</span></div></div>`; }).join('') + '</div></div>').join('')}</div>
  <section><h2>Détail des pollens</h2><div class="pol"><table><thead><tr><th>Pollen</th>${C.days.map((d, i) => `<th>${dayShort(d.date, i)}</th>`).join('')}</tr></thead><tbody>
  ${POL.map(([k, nm]) => `<tr><td><b>${nm}</b></td>` + C.days.map((d, di) => { const l = Math.max(...PK.map(pk => C.polLv(di, pk, k))); return `<td><span class="pill ${polCls(l)}">${LV[l]}</span></td>`; }).join('') + '</tr>').join('')}
  </tbody></table></div></section></main>`;
}

window.THEMES = {
  ciel: { name: 'Ciel', render: ciel },
  tableau: { name: 'Tableau', render: tableau },
  cadran: { name: 'Cadran', render: cadran },
  classique: { name: 'Classique', render: classique }
};
window.THEME_TICK = tick;
}
