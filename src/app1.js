(function(){
'use strict';
const M = window.GasModel;
const VALID = window.GAS_VALID || null;
const $ = s => document.querySelector(s);
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const nl = (x, d = 0) => (Math.abs(x) < 0.5 * Math.pow(10, -d) ? 0 : x).toLocaleString('nl-NL', { minimumFractionDigits: d, maximumFractionDigits: d });
const eur = x => (x < 0 ? '−€ ' : '€ ') + nl(Math.abs(Math.round(x)));
const kw = (w, d = 1) => nl(w / 1000, d) + ' kW';
const pct = x => nl(100 * x) + '%';
const clamp = M.clamp;
const MON = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const MDAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const DSTART = MDAYS.reduce((a, d, i) => { a.push(i ? a[i - 1] + MDAYS[i - 1] : 0); return a; }, []);
const dateOf = d => { let m = 0; while (m < 11 && d >= DSTART[m + 1]) m++; return `${d - DSTART[m] + 1} ${MON[m]}`; };
const tsClass = ts => ts <= 55 ? 'good' : ts <= 60 ? 'warn' : 'bad';
const connOf = v => v <= 5.7 ? '1×25A' : v <= 8 ? '1×35A' : v <= 17.3 ? '3×25A' : 'zwaarder dan 3×25A';

// ---------------- kleine grafiekhulpjes ----------------
function newSvg(W, H, label) { return d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', label); }
function mount(el, svg) { el.innerHTML = ''; el.append(svg.node()); }
function styleAxis(a, noDomain) { a.selectAll('text').attr('font-size', 11.5).style('fill', css('--muted')); a.selectAll('line,path').attr('stroke', css('--muted')); if (noDomain) a.select('.domain').remove(); return a; }
function axTitle(svg, txt, x, y, rot) { const t = svg.append('text').attr('x', x).attr('y', y).attr('text-anchor', 'middle').attr('font-size', 12).attr('font-weight', 500).style('fill', css('--muted')).text(txt); if (rot) t.attr('transform', `rotate(-90 ${x} ${y})`); return t; }
function hGrid(svg, ys, x1, x2, ticks) { svg.append('g').selectAll('line').data(ys.ticks(ticks || 6)).join('line').attr('x1', x1).attr('x2', x2).attr('y1', d => ys(d)).attr('y2', d => ys(d)).attr('stroke', css('--line')); }
const tipEl = $('#tip');
function showTip(html, ev) {
  tipEl.innerHTML = html; tipEl.style.opacity = 1;
  const r = tipEl.getBoundingClientRect();
  let x = ev.clientX + 16, y = ev.clientY + 14;
  if (x + r.width > innerWidth - 8) x = ev.clientX - r.width - 16;
  if (y + r.height > innerHeight - 8) y = ev.clientY - r.height - 14;
  tipEl.style.left = Math.max(4, x) + 'px'; tipEl.style.top = Math.max(4, y) + 'px';
}
function hideTip() { tipEl.style.opacity = 0; }
const trow = (k, v) => `<div class="r"><span>${k}</span><b>${v}</b></div>`;

// ---------------- iconen woningtypen ----------------
const ICON = {
  vrijstaand: '<path class="hl" d="M14 30V17l9-7 9 7v13z"/><path class="bd" d="M14 30V17l9-7 9 7v13zM20 30v-6h6v6M4 30h40"/>',
  twee1kap: '<path class="hl" d="M8 30V17l9-7 6 5v15z"/><path class="bd" d="M8 30V17l9-7 6 5v15zM23 15l6-5 9 7v13H23M4 30h40"/>',
  hoek: '<path class="hl" d="M3 30V17l7-7 5 5v15z"/><path class="bd" d="M3 30V17l7-7 5 5v15zM15 15l5-5 5 5v15H15M25 15l5-5 5 5v15H25M35 15l5-5 5 5v15H35M2 30h44"/>',
  tussen: '<path class="hl" d="M17 30V15l7-6 7 6v15z"/><path class="bd" d="M3 30V15l7-6 7 6M17 15l7-6 7 6v15H17zM31 15l7-6 7 6v15M3 30v0M2 30h44"/>',
  maisonnette: '<path class="hl" d="M9 21h14v9H9zM9 14h14v7H9z"/><path class="bd" d="M9 3h30v27H9zM9 10h30M9 14h30M9 21h30M23 3v27M2 30h44"/>',
  galerij: '<path class="hl" d="M17 15h10v6H17z"/><path class="bd" d="M5 5h38v25H5zM5 11h38M5 15h38M5 21h38M5 25h38M17 5v25M27 5v25M2 30h44"/>',
  portiek: '<path class="hl" d="M8 12h12v7H8z"/><path class="bd" d="M8 4h32v26H8zM8 12h32M8 19h32M20 4v26M28 4v26M22 24h4v6h-4zM2 30h44"/>'
};

// ---------------- niveaus per bouwdeel ----------------
const LV = {
  dak:   { naam: 'Dak', unit: 'Rc', key: 'rcDak', levels: [[0.3, 'geen'], [0.86, 'dun'], [1.3, ''], [2.5, 'matig'], [4.0, 'goed'], [6.0, ''], [8.0, 'streef']] },
  gevel: { naam: 'Gevel', unit: 'Rc', key: 'rcGevel', levels: [[0.35, 'geen'], [1.0, ''], [1.7, 'spouw'], [2.5, ''], [3.5, 'goed'], [4.5, ''], [6.0, 'streef']] },
  vloer: { naam: 'Vloer', unit: 'Rc', key: 'rcVloer', levels: [[0.15, 'geen'], [0.5, 'dun'], [1.3, ''], [2.5, 'goed'], [3.5, 'streef']] },
  ramen: { naam: 'Ramen', unit: 'U', key: 'uRaam', levels: [[5.1, 'enkel'], [2.9, 'dubbel'], [1.8, 'HR++'], [1.0, 'triple']] },
  kier:  { naam: 'Kierdichting', unit: 'qv10', key: 'qv10', levels: [[3.0, 'tochtig'], [2.2, ''], [1.5, 'gem.'], [1.0, ''], [0.7, 'goed'], [0.4, 'streef']] }
};
const ramenNaam = u => u >= 4 ? 'enkel glas' : u >= 2.4 ? 'dubbel glas' : u >= 1.3 ? 'HR++ glas' : 'triple glas';

// ---------------- toestand ----------------
const DEF_INST = { system: 'ae_lucht', tapwater: 'wpvat', koken: 'inductie', afgifte: 'bestaand', panelen: 10, personen: 3 };
let C = M.defaultCfg('twee1kap', '1965-1974', DEF_INST);
const UI = { tab: 'overzicht', scen: 'nu', eigen: Object.assign({}, M.PRIJS.nu), tar: Object.assign({}, M.TAR), hpAuto: true, pin: null, pinLabel: '', dayView: 'koud', secTe: -10, batLast: 10 };
try {
  const s = JSON.parse(localStorage.getItem('gasaf-v2') || 'null');
  if (s && s.C && M.TYPES[s.C.type] && M.RVO[s.C.type][s.C.period]) {
    C = Object.assign(M.defaultCfg(s.C.type, s.C.period), s.C);
    Object.assign(UI, { scen: s.scen || 'nu', hpAuto: s.hpAuto !== false, batLast: s.batLast || 10 });
    if (s.eigen) UI.eigen = s.eigen; if (s.tar) UI.tar = Object.assign({}, M.TAR, s.tar);
  }
} catch (e) {}
function save() { try { localStorage.setItem('gasaf-v2', JSON.stringify({ C, scen: UI.scen, hpAuto: UI.hpAuto, eigen: UI.eigen, tar: UI.tar, batLast: UI.batLast })); } catch (e) {} }

const isMg = c => M.TYPES[(c || C).type].groep === 'mg';
const hasDak = c => { c = c || C; return !isMg(c) || c.positie === 'boven' || c.positie === 'beide'; };
const hasVloer = c => { c = c || C; return !isMg(c) || c.positie === 'onder' || c.positie === 'beide'; };
const isAE = c => (c || C).system === 'ae_lucht' || (c || C).system === 'ae_bodem';
function cfgNow() { const c = Object.assign({}, C); if (UI.hpAuto) c.hpKw = 0; return c; }
const scenario = () => UI.scen === 'eigen' ? UI.eigen : M.PRIJS[UI.scen];

// ---------------- rekencache ----------------
const CACHE = new Map();
function cached(k, fn) {
  if (CACHE.has(k)) { const v = CACHE.get(k); CACHE.delete(k); CACHE.set(k, v); return v; }
  const v = fn(); CACHE.set(k, v);
  if (CACHE.size > 90) CACHE.delete(CACHE.keys().next().value);
  return v;
}
const peek = k => CACHE.get(k);
const key = o => JSON.stringify(o);
const sim = (cfg, opts) => cached('sim' + key(cfg) + key(opts || {}), () => M.simulate(cfg, opts));

// ---------------- bouwstenen UI ----------------
function fill(i) { const p = 100 * (i.value - i.min) / (i.max - i.min); i.style.setProperty('--p', p + '%'); }
function seg(el, opts, cur, onPick) {
  el.innerHTML = opts.map(o => `<button type="button" data-v="${o[0]}" aria-pressed="${String(o[0]) === String(cur)}"${o[2] ? ' disabled' : ''}${o[3] ? ` title="${o[3]}"` : ''}>${o[1]}</button>`).join('');
  el.querySelectorAll('button').forEach(b => b.addEventListener('click', () => onPick(b.dataset.v)));
}
function rangeBind(id, get, set, fmt) {
  const i = document.getElementById(id), o = document.getElementById(id + '-o');
  i.value = get(); fill(i); if (o) o.textContent = fmt(get());
  i.addEventListener('input', () => { set(+i.value); fill(i); if (o) o.textContent = fmt(+i.value); schedule(); });
  return i;
}
function syncRange(id, v, fmt) { const i = document.getElementById(id); i.value = v; fill(i); const o = document.getElementById(id + '-o'); if (o && fmt) o.textContent = fmt(v); }

// woningtype en bouwjaar
function buildTypes() {
  $('#types').innerHTML = M.TYPE_KEYS.map(k => `<button type="button" class="typecard" data-t="${k}" aria-pressed="${k === C.type}"><svg viewBox="0 0 48 34" aria-hidden="true">${ICON[k]}</svg>${M.TYPES[k].kort}</button>`).join('');
  $('#types').querySelectorAll('button').forEach(b => b.addEventListener('click', () => setHouse(b.dataset.t, C.period)));
}
function buildPeriods() { seg($('#periods'), M.PERIODS.map(p => [p, M.PERIOD_LABEL[p]]), C.period, v => setHouse(C.type, v)); }
const KEEP = ['system', 'hpKw', 'afgifte', 'tapwater', 'koken', 'douchewtw', 'personen', 'gedrag', 'tset', 'tslaap', 'panelen', 'ev', 'evKm', 'evKw', 'evMode', 'slim', 'hybSwitch',
  'elementKw', 'elOnder', 'batKwh', 'batKw', 'batMode', 'batLimit', 'batPrijs', 'zonwering', 'zomerVent', 'koelen',
  'vaatwasser', 'wasmachine', 'droger', 'apparaten', 'airco', 'aircoKw', 'aircoVerwarmen', 'profiel', 'pvRichting', 'boilerSturing', 'boilerTijd', 'wpbKw'];
function setHouse(type, period) {
  const keep = {}; for (const k of KEEP) keep[k] = C[k];
  C = M.defaultCfg(type, period, keep);
  buildAll(); schedule();
}
function buildHouseCtl() {
  const P = M.RVO[C.type][C.period];
  const ag = $('#ag'); ag.min = Math.round(P.ag * 0.6); ag.max = Math.round(P.ag * 1.7); ag.value = C.ag; fill(ag);
  $('#ag-o').textContent = nl(C.ag) + ' m²' + (Math.abs(C.ag - P.ag) < 0.6 ? ' · modelwoning' : '');
  $('#pos-ctl').style.display = isMg() ? '' : 'none';
  seg($('#positie'), [['midden', 'Tussenverdieping'], ['boven', 'Bovenste (dak)'], ['onder', 'Onderste (vloer)']], C.positie, v => { C.positie = v; buildHouseCtl(); buildComp(); schedule(); });
}

// isolatie-schuiven
function compLevels(k) {
  const L = LV[k], def = M.defaultCfg(C.type, C.period)[L.key];
  let lv = L.levels.map(([v, t]) => ({ v, t }));
  if (!lv.some(x => Math.abs(x.v - def) < 0.06)) lv.push({ v: def, t: 'gem.', def: true }); else lv.forEach(x => { if (Math.abs(x.v - def) < 0.06) x.def = true; });
  lv.sort((a, b) => L.unit === 'Rc' ? a.v - b.v : b.v - a.v);
  return lv;
}
function compText(k, v) {
  if (k === 'ramen') return ramenNaam(v) + ' · U ' + nl(v, 1);
  if (k === 'kier') return 'qv10 ' + nl(v, 2).replace(/0$/, '') + (v >= 2.6 ? ' · tochtig' : v <= 0.45 ? ' · streefwaarde' : '');
  return 'Rc ' + nl(v, v < 1 ? 2 : 1).replace(/,?0+$/, '') + (v < 0.5 ? ' · niet geïsoleerd' : '');
}
function buildComp() {
  const box = $('#comp'); box.innerHTML = '';
  for (const k of ['dak', 'gevel', 'vloer', 'ramen', 'kier']) {
    if (k === 'dak' && !hasDak()) continue;
    if (k === 'vloer' && !hasVloer()) continue;
    const L = LV[k], lv = compLevels(k), cur = C[L.key];
    let idx = 0, best = 1e9; lv.forEach((x, i) => { const d = Math.abs(x.v - cur); if (d < best) { best = d; idx = i; } });
    if (best > 0.06) { lv.push({ v: cur, t: '' }); lv.sort((a, b) => L.unit === 'Rc' ? a.v - b.v : b.v - a.v); idx = lv.findIndex(x => x.v === cur); }
    const d = document.createElement('div'); d.className = 'ctl';
    const n = lv.length - 1;
    d.innerHTML = `<label for="c-${k}">${L.naam} <output id="c-${k}-o">${compText(k, cur)}</output></label><input id="c-${k}" type="range" min="0" max="${n}" step="1" value="${idx}"><div class="ticks">${lv.map((x, i) => { const f = i / n; const e = f < 0.02 ? ' edge-s' : f > 0.98 ? ' edge-e' : ''; return `<button type="button" class="tk${x.def ? ' def' : ''}${e}" data-i="${i}" style="left:calc(9px + (100% - 18px) * ${f})" aria-current="${i === idx}" title="${compText(k, x.v)}${x.def ? ' (gemiddeld voor dit bouwjaar)' : ''}"><i></i><span>${x.t}</span></button>`; }).join('')}</div>`;
    box.appendChild(d);
    const inp = d.querySelector('input'); fill(inp);
    const pick = i => { C[L.key] = lv[i].v; inp.value = i; fill(inp); d.querySelector('output').textContent = compText(k, lv[i].v); d.querySelectorAll('.tk').forEach(t => t.setAttribute('aria-current', String(+t.dataset.i === i))); markPreset(); schedule(); };
    inp.addEventListener('input', () => pick(+inp.value));
    d.querySelectorAll('.tk').forEach(t => t.addEventListener('click', () => pick(+t.dataset.i)));
  }
}
const PRESETS = [['org', 'Zoals gebouwd'], ['gem', 'Huidig gemiddeld'], ['na', 'Na-geïsoleerd'], ['streef', 'Streefwaarden']];
function presetCfg(id) {
  const B = M.BOUW[C.period], d = M.defaultCfg(C.type, C.period), mass = !!B.massief;
  if (id === 'org') return { rcGevel: B.org.gevel, rcDak: B.org.dak, rcVloer: B.org.vloer, uRaam: M.GLAS[B.org.glas].u, qv10: B.qv10org, vent: d.vent, deurGeisoleerd: false };
  if (id === 'gem') return { rcGevel: d.rcGevel, rcDak: d.rcDak, rcVloer: d.rcVloer, uRaam: d.uRaam, qv10: d.qv10, vent: d.vent, deurGeisoleerd: false };
  if (id === 'na') return { rcGevel: Math.max(d.rcGevel, mass ? 2.5 : 1.7), rcDak: Math.max(d.rcDak, 4.0), rcVloer: Math.max(d.rcVloer, 3.5), uRaam: Math.min(d.uRaam, 1.8), qv10: Math.min(d.qv10, Math.max(0.6, d.qv10 * 0.65)), vent: d.vent === 'C' ? 'C4' : d.vent, deurGeisoleerd: false };
  return { rcGevel: 6.0, rcDak: 8.0, rcVloer: 3.5, uRaam: 1.0, qv10: 0.4, vent: 'D', deurGeisoleerd: true };
}
function markPreset() {
  const ks = ['rcGevel', 'rcDak', 'rcVloer', 'uRaam', 'qv10'];
  $('#presets').querySelectorAll('button').forEach(b => { const p = presetCfg(b.dataset.v); b.setAttribute('aria-pressed', String(ks.every(k => Math.abs(p[k] - C[k]) < 0.06) && p.vent === C.vent)); });
}
function buildPresets() { seg($('#presets'), PRESETS, '', v => { Object.assign(C, presetCfg(v)); buildComp(); buildVent(); markPreset(); schedule(); }); markPreset(); }
function buildVent() { seg($('#vent'), [['A', 'Natuurlijk'], ['C', 'Afzuiging'], ['C4', 'Afzuiging CO₂'], ['D', 'Wtw']], C.vent, v => { C.vent = v; buildVent(); markPreset(); schedule(); }); }

// verwarming
const SYS = [
  ['cv', 'Cv-ketel', 'HR-combiketel op aardgas'],
  ['hybride', 'Hybride warmtepomp', 'Kleine warmtepomp met cv-ketel voor pieken'],
  ['ae_lucht', 'Lucht/water-warmtepomp', 'All-electric, buitenlucht als bron'],
  ['ae_bodem', 'Bodemwarmtepomp', 'All-electric, bodemlus als bron']
];
function afgList(c) {
  const nieuw = c.period === '2021+';
  return [['bestaand', nieuw ? 'Vloerverwarming uit het bouwjaar' : 'Radiatoren uit het bouwjaar'], ['modern', 'Moderne radiatoren (70/50)'], ['groter', 'Extra radiatoren (+50%)'], ['lt', 'LT-radiatoren of convectoren'], ['vvbeneden', 'Vloerverwarming beneden'], ['vv', 'Vloerverwarming overal']];
}
function buildSystem() {
  $('#system').innerHTML = SYS.map(s => `<button type="button" class="card-opt" data-v="${s[0]}" aria-pressed="${s[0] === C.system}"><b>${s[1]}</b><span>${s[2]}</span></button>`).join('');
  $('#system').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    const v = b.dataset.v, wasGas = C.system === 'cv' || C.system === 'hybride', isGas = v === 'cv' || v === 'hybride';
    C.system = v;
    if (wasGas && !isGas && C.tapwater === 'combi') C.tapwater = 'wpvat';
    if (!wasGas && isGas && C.tapwater === 'wpvat') C.tapwater = 'combi';
    if (!isAE()) C.koelen = false;
    buildHeat(); buildSummer(); schedule();
  }));
}
function buildHeat() {
  buildSystem();
  const hp = C.system !== 'cv', ae = isAE();
  $('#hp-ctl').style.display = hp ? '' : 'none';
  $('#el-ctl').style.display = ae ? '' : 'none';
  $('#hyb-ctl').style.display = C.system === 'hybride' ? '' : 'none';
  $('#hpauto').checked = UI.hpAuto; $('#hpkw').disabled = UI.hpAuto;
  seg($('#elkw'), [['auto', 'Automatisch'], ['0', 'Geen'], ['3', '3 kW'], ['6', '6 kW'], ['9', '9 kW']], String(C.elementKw), v => { C.elementKw = v === 'auto' ? 'auto' : +v; buildHeat(); schedule(); });
  const geenEl = String(C.elementKw) === '0';
  seg($('#elon'), [['tekort', 'Alleen bij tekort', geenEl], ['-5', 'Ook onder −5 °C', geenEl], ['0', 'Ook onder 0 °C', geenEl]], geenEl ? '' : String(C.elOnder), v => { C.elOnder = v === 'tekort' ? 'tekort' : +v; buildHeat(); schedule(); });
  $('#el-h').textContent = geenEl ? 'Zonder element levert alleen de warmtepomp. Haalt die het vermogen of de temperatuur niet, dan wordt het huis kouder; dat staat bij de warmtepomp als uren tekort.'
    : C.elOnder === 'tekort' ? 'Het element springt alleen bij als de warmtepomp het vermogen of de temperatuur niet haalt.'
    : `Ingesteld om onder ${C.elOnder} °C altijd een deel van de warmte te leveren. Dat komt in de praktijk voor (fabrieksinstelling) en kost extra stroom en netcapaciteit.`;
  seg($('#afgifte'), afgList(C), C.afgifte, v => { C.afgifte = v; buildHeat(); buildSummer(); schedule(); });
  $('#slaap-ctl').style.display = M.twoZone(C) ? '' : 'none';
  seg($('#tslaap'), [[14, '14 °C'], [16, '16 °C'], [18, '18 °C'], [20, '20 °C']], C.tslaap, v => { C.tslaap = +v; buildHeat(); schedule(); });
  const gas = C.system === 'cv' || C.system === 'hybride';
  const tw = gas ? [['combi', 'Via de cv-ketel'], ['wpboiler', 'Warmtepompboiler'], ['eboiler', 'Elektrische boiler']]
    : [['wpvat', 'Boilervat warmtepomp'], ['wpboiler', 'Losse warmtepompboiler'], ['combi', 'Ketel houden voor tapwater'], ['eboiler', 'Elektrische boiler']];
  if (!tw.some(t => t[0] === C.tapwater)) C.tapwater = tw[0][0];
  seg($('#tapwater'), tw, C.tapwater, v => { C.tapwater = v; buildHeat(); schedule(); });
  const vat = ['wpvat', 'wpboiler', 'eboiler'].includes(C.tapwater);
  $('#boiler-ctl').style.display = vat ? '' : 'none';
  $('#wpb-ctl').style.display = C.tapwater === 'wpboiler' ? '' : 'none';
  syncRange('wpbkw', C.wpbKw || M.WPB_KW, wpbText);
  seg($('#boilerst'), Object.entries(M.BOILER_STURING), C.boilerSturing || 'comfort', v => { C.boilerSturing = v; buildHeat(); schedule(); });
  $('#btijd-ctl').style.display = vat && C.boilerSturing === 'tijd' ? '' : 'none';
  syncRange('btijd', M.boilerTijd(C), tijdText);
  if (vat) { const V = M.boilerVat(C); $('#boiler-h').textContent = BOILER_H[C.boilerSturing || 'comfort'] + ` Gerekend met een vat van ${V.liter} liter op ${V.temp} °C (${nl(V.emax, 1)} kWh bruikbaar) voor ${C.personen} ${C.personen === 1 ? 'bewoner' : 'bewoners'}; douchetijden volgen het leefritme.`; }
  $('#dwtw').checked = !!C.douchewtw;
  seg($('#koken'), [['gas', 'Gas'], ['inductie', 'Inductie']], C.koken, v => { C.koken = v; buildHeat(); schedule(); });
}
const tijdText = v => `${String(v).padStart(2, '0')}:00 tot het vat vol is`;
const wpbText = v => `${nl(v, 2)} kW · ca. ${nl(v * 2.3, 1)} kW warmte`;
const BOILER_H = {
  comfort: 'Warmt direct bij na het douchen of tappen (fabrieksinstelling): altijd een vol vat, maar vaak ’s ochtends en ’s avonds, als er geen zon is.',
  tijd: 'Warmt elke dag op vanaf een vast uur tot het vat vol is (tijdklok). Overdag (10:00–14:00) valt dat vaak samen met eigen zonnestroom. Zakt het vat onder 25%, dan warmt hij direct tot de helft.',
  zon: 'Warmt bij als er overschot is aan eigen zonnestroom. Zakt het vat onder 35%, dan warmt hij direct tot de helft, zodat er altijd warm water is.',
  prijs: 'Warmt op in de goedkoopste uren van de dag (dag-vooruitprijzen, dynamisch contract), zonder dat het vat leeg raakt. Het vaste contract rekent met direct bijwarmen.'
};
// huishouden
const GEDRAG_H = { zuinig: 'Alleen de woonkamer echt warm, andere kamers koel, ’s nachts lager.', normaal: 'Woonkamer op de thermostaat, andere kamers iets koeler, ’s nachts wat lager.', comfort: 'Hele huis warm, dag en nacht. Gebruikelijk bij een warmtepomp met vloerverwarming.' };
const PROFIEL_H = {
  gemiddeld: 'Een gemiddeld ritme: laden, wassen en koken verspreid over de week, zonder vaste vakantie. Zo rekent ook de vergelijking met het CBS.',
  gezin: 'Twee werkende ouders, kinderen naar school of opvang. Doordeweeks rond 17:15 thuis en vroeg eten, wassen ’s avonds en in het weekend. In de schoolvakanties (regio Noord) thuis; 3 weken weg in de zomervakantie (17 juli–7 augustus) en 1 week in de herfstvakantie.',
  werkend: 'Werkt op locatie en is doordeweeks tussen 17:30 en 18:45 thuis, eet later en wast vooral in het weekend. 1 week weg eind mei en 2 weken in de zomer (31 juli–14 augustus); tussen kerst en oud en nieuw vrij.',
  thuiswerk: 'Werkt woensdag en vrijdag thuis (thuiswerkers werken gemiddeld bijna twee dagen thuis, CBS) en de andere dagen op locatie. Op thuisdagen weinig autoritten en wassen overdag. Vakanties zoals bij werkend.',
  pensioen: 'Meestal thuis: ritjes overdag en laden als de auto terug is, vaak met eigen zonnestroom. Wassen verspreid over de week, vooral ’s ochtends. Op vakantie buiten de schoolvakanties: 1 week begin maart, 2 weken eind mei–begin juni en 2 weken in september.'
};
function buildHouse() {
  seg($('#profiel'), M.PROFIEL_KEYS.map(k => [k, M.PROFIELEN[k].naam]), C.profiel || 'gemiddeld', v => {
    C.profiel = v; const p = M.PROFIELEN[v].pers; if (p) { C.personen = p; syncRange('pers', C.personen, x => x + (x === 1 ? ' persoon' : ' personen')); }
    buildHouse(); schedule();
  });
  const pr = C.profiel || 'gemiddeld';
  $('#profiel-h').textContent = PROFIEL_H[pr] + (pr !== 'gemiddeld' ? ' Op vakantie draaien alleen koelkast, vriezer en sluipverbruik, staat de thermostaat op 15 °C en laadt de auto niet thuis. Het jaarverbruik blijft het gemiddelde voor het aantal bewoners; het profiel bepaalt wanneer.' : '');
  seg($('#gedrag'), [['zuinig', 'Zuinig'], ['normaal', 'Gemiddeld'], ['comfort', 'Comfortabel']], C.gedrag, v => { C.gedrag = v; buildHouse(); schedule(); });
  $('#gedrag-h').textContent = GEDRAG_H[C.gedrag];
  $('#ev').checked = !!C.ev; $('#ev-ctl').style.display = C.ev ? '' : 'none';
  seg($('#evkw'), [[3.7, '3,7 kW'], [11, '11 kW']], C.evKw, v => { C.evKw = +v; buildHouse(); schedule(); });
  seg($('#evmode'), [['direct', 'Direct'], ['slim', 'Slim, ’s nachts']], C.evMode, v => { C.evMode = v; buildHouse(); schedule(); });
  $('#slim').checked = !!C.slim;
  $('#pvr-ctl').style.display = C.panelen > 0 ? '' : 'none';
  seg($('#pvrichting'), Object.entries(M.PV_RICHTING), C.pvRichting || 'zuid', v => { C.pvRichting = v; buildHouse(); schedule(); });
  $('#pvr-h').textContent = (C.pvRichting === 'oostwest' ? 'Oost-west, 12° (plat dak of twee dakvlakken): ongeveer 12% minder per jaar dan zuid, maar meer ’s ochtends en aan het eind van de middag en een lagere middagpiek.' : 'Zuid, 35°: de meeste opbrengst per paneel, met een duidelijke piek rond het middaguur.') + ' Elk paneel 430 Wp.';
  $('#vaat').checked = C.vaatwasser !== false;
  seg($('#wasm'), [['normaal', 'Gewoon'], ['warmwater', 'Op warm water aangesloten']], C.wasmachine || 'normaal', v => { C.wasmachine = v; buildHouse(); schedule(); });
  seg($('#droger'), [['geen', 'Geen'], ['condens', 'Condensdroger'], ['warmtepomp', 'Warmtepompdroger']], C.droger || 'warmtepomp', v => { C.droger = v; buildHouse(); schedule(); });
  seg($('#appgedrag'), [['vast', 'Op de gewone tijden'], ['prijs', 'Op goedkope uren']], C.apparaten || 'vast', v => { C.apparaten = v; buildHouse(); schedule(); });
  $('#app-h').textContent = (C.apparaten === 'prijs'
    ? 'Prijsbewust met een dynamisch contract: de vaatwasser met uitgestelde start tussen 20:00 en 7:00, was en droger tussen 8:00 en 20:00 op het goedkoopste moment. Het vaste contract rekent met de gewone tijden.'
    : 'Gewone tijden: koken tussen 16:45 en 19:15, vaatwasser na het eten (soms ’s ochtends), wassen ’s ochtends, ’s middags of na het eten en in het weekend vooral ’s ochtends; de droger direct na de was.')
    + ` Koken en oven verschuiven niet.${C.wasmachine === 'warmwater' ? ' Op warm water aangesloten: het water komt grotendeels uit de cv-ketel of warmtepomp in plaats van het element van de wasmachine.' : ''}`;
}
// thuisbatterij
const BATMODE_H = {
  nom: 'Laadt met overschot aan zonnestroom en ontlaadt zodra je stroom van het net zou halen, zodat de meter zo veel mogelijk stilstaat.',
  dyn: 'Bedoeld voor een dynamisch contract: laadt met zonnestroom en in de goedkoopste uren, ontlaadt in de duurste uren.',
  piek: 'Netbewust: plant per dag een grens en ontlaadt daarboven, laadt in de daluren en vangt teruglevering boven de grens op. Goed voor het net, levert de eigenaar weinig op.'
};
function buildBattery() {
  const on = C.batKwh > 0;
  $('#bat').checked = on; $('#bat-ctl').style.display = on ? '' : 'none';
  seg($('#batmode'), [['nom', 'Nul-op-de-meter'], ['dyn', 'Slim handelen'], ['piek', 'Netbewust']], C.batMode, v => { C.batMode = v; buildBattery(); schedule(); });
  $('#batmode-h').textContent = BATMODE_H[C.batMode] || '';
  $('#batlim-ctl').style.display = C.batMode === 'piek' ? '' : 'none';
  $('#batprijs').value = C.batPrijs;
  syncRange('batkwh', on ? C.batKwh : UI.batLast, v => nl(v) + ' kWh');
  syncRange('batkw', C.batKw, v => nl(v, 1) + ' kW');
  syncRange('batlim', C.batLimit, v => nl(v, 1) + ' kW');
}
// zomer
const ZV_H = { dicht: 'Ramen blijven dicht, alleen de ventilatie draait.', normaal: 'Overdag ramen open bij mooi weer (ook als het buiten warmer is), ’s nachts het slaapkamerraam op een kier.', slim: 'Overdag dicht zodra het buiten warmer is, ’s nachts tegen elkaar open voor doorspoelen.' };
function buildSummer() {
  seg($('#zonw'), [['geen', 'Geen'], ['binnen', 'Binnen'], ['buiten', 'Buiten']], C.zonwering, v => { C.zonwering = v; buildSummer(); schedule(); });
  seg($('#zvent'), [['dicht', 'Dicht'], ['normaal', 'Gewoon'], ['slim', 'Slim ventileren']], C.zomerVent, v => { C.zomerVent = v; buildSummer(); schedule(); });
  $('#zvent-h').textContent = ZV_H[C.zomerVent] || '';
  const ae = isAE(), floor = ['vv', 'vvbeneden'].includes(C.afgifte) || (C.afgifte === 'bestaand' && C.period === '2021+');
  $('#koel').disabled = !ae; if (!ae) C.koelen = false; $('#koel').checked = !!C.koelen;
  $('#koel-h').textContent = !ae ? 'Alleen met een all-electric warmtepomp.' : floor ? 'Vloerkoeling: zacht en stil, rond 25 W per m² vloer.' : C.afgifte === 'lt' ? 'LT-convectoren met ventilator kunnen koelen, beperkt vermogen.' : 'Met gewone radiatoren is er vrijwel geen koelvermogen.';
  $('#airco').checked = !!C.airco; $('#airco-ctl').style.display = C.airco ? '' : 'none';
  $('#aircoverw').checked = !!C.aircoVerwarmen;
  syncRange('aircokw', C.aircoKw || 3.5, v => nl(v, 1) + ' kW');
  const twoZ = M.twoZone(C);
  $('#airco-h').textContent = `Koelt tot 24 °C${twoZ ? ', met binnenunits beneden en boven (elk de helft van het vermogen)' : ''}. Een binnenunit van 2,5 tot 3,5 kW is gangbaar voor één kamer.`
    + (C.aircoVerwarmen ? ` Verwarmt ${twoZ ? 'de woonkamer, met het deel dat beneden hangt; de slaapkamers blijven op de cv-ketel of warmtepomp' : 'het grootste deel van de woning'}. De airco gaat voor, omdat die goedkoper verwarmt dan gas.` : '');
}
// prijzen
const TAR_FIELDS = [
  ['elVast', 'Stroom, vast contract (€/kWh)', 'eigen', 0.01], ['gasVast', 'Gas, vast contract (€/m³)', 'eigen', 0.01],
  ['epex', 'Beursprijs stroom gemiddeld (€/kWh)', 'eigen', 0.005], ['ttf', 'Beursprijs gas TTF (€/MWh)', 'eigen', 1],
  ['netEl', 'Netbeheer stroom (€/jaar)', 'tar', 1], ['netGas', 'Netbeheer gas (€/jaar)', 'tar', 1],
  ['terugKosten', 'Terugleverkosten vast contract (€/kWh)', 'tar', 0.005], ['vermindering', 'Vermindering energiebelasting (€/jaar)', 'tar', 0.01]
];
const SCENS = [['nu', 'Prijzen nu'], ['p2025', 'Niveau 2025'], ['eigen', 'Eigen']];
function pickScen(v) { UI.scen = v; if (v !== 'eigen') UI.eigen = Object.assign({}, M.PRIJS[v]); buildPrices(); schedule(); }
function buildPrices() {
  seg($('#scen'), SCENS, UI.scen, pickScen);
  const s = scenario();
  $('#scen-h').textContent = UI.scen === 'nu' ? 'Vaste contracten zoals aangeboden in november 2026, beursprijzen rond het huidige niveau. Belastingen en nettarieven 2027.'
    : UI.scen === 'p2025' ? 'Kale leveringsprijzen van 2025 (CBS-gemiddelden), met de belastingen en nettarieven van 2027.' : 'Eigen tarieven, aan te passen hieronder.';
  $('#tarieven').innerHTML = TAR_FIELDS.map(([k, lab, src, st]) => `<label class="num-in" for="t-${k}"><span>${lab}</span><input id="t-${k}" type="number" step="${st}" value="${(src === 'eigen' ? s[k] : UI.tar[k])}"></label>`).join('');
  TAR_FIELDS.forEach(([k, , src]) => { const i = document.getElementById('t-' + k); i.addEventListener('change', () => { const v = parseFloat(i.value); if (!isFinite(v)) return; if (src === 'eigen') { if (UI.scen !== 'eigen') { UI.eigen = Object.assign({}, scenario()); UI.scen = 'eigen'; } UI.eigen[k] = v; seg($('#scen'), SCENS, 'eigen', pickScen); } else UI.tar[k] = v; schedule(); }); });
}
const pvText = v => v === 0 ? 'geen' : `${v} × 430 Wp · ${nl(v * 0.43, 1)} kWp`;
function buildAll() {
  buildTypes(); buildPeriods(); buildHouseCtl(); buildPresets(); buildComp(); buildVent(); buildHeat(); buildHouse(); buildBattery(); buildSummer(); buildPrices();
  syncRange('pers', C.personen, v => v + (v === 1 ? ' persoon' : ' personen'));
  syncRange('tset', C.tset, v => nl(v, 1) + ' °C');
  syncRange('pv', C.panelen, pvText);
  syncRange('evkm', C.evKm, v => nl(v) + ' km');
  syncRange('hybsw', C.hybSwitch, v => nl(v) + ' °C');
}

// vaste bindingen
rangeBind('ag', () => C.ag, v => { C.ag = v; }, v => nl(v) + ' m²');
rangeBind('pers', () => C.personen, v => { C.personen = v; }, v => v + (v === 1 ? ' persoon' : ' personen'));
rangeBind('tset', () => C.tset, v => { C.tset = v; }, v => nl(v, 1) + ' °C');
rangeBind('pv', () => C.panelen, v => { C.panelen = v; $('#pvr-ctl').style.display = v > 0 ? '' : 'none'; }, pvText);
rangeBind('btijd', () => M.boilerTijd(C), v => { C.boilerTijd = v; }, tijdText);
rangeBind('wpbkw', () => C.wpbKw || M.WPB_KW, v => { C.wpbKw = v; }, wpbText);
rangeBind('evkm', () => C.evKm, v => { C.evKm = v; }, v => nl(v) + ' km');
rangeBind('hybsw', () => C.hybSwitch, v => { C.hybSwitch = v; }, v => nl(v) + ' °C');
rangeBind('hpkw', () => C.hpKw || 8, v => { C.hpKw = v; }, v => nl(v) + ' kW');
rangeBind('batkwh', () => C.batKwh || UI.batLast, v => { if (C.batKwh > 0) C.batKwh = v; UI.batLast = v; }, v => nl(v) + ' kWh');
rangeBind('batkw', () => C.batKw, v => { C.batKw = v; }, v => nl(v, 1) + ' kW');
rangeBind('batlim', () => C.batLimit, v => { C.batLimit = v; }, v => nl(v, 1) + ' kW');
$('#hpauto').addEventListener('change', e => { UI.hpAuto = e.target.checked; $('#hpkw').disabled = UI.hpAuto; if (!UI.hpAuto && !C.hpKw) C.hpKw = lastPrep ? lastPrep.hp : 8; syncRange('hpkw', C.hpKw || 8, v => nl(v) + ' kW'); schedule(); });
$('#dwtw').addEventListener('change', e => { C.douchewtw = e.target.checked; schedule(); });
$('#ev').addEventListener('change', e => { C.ev = e.target.checked; buildHouse(); schedule(); });
$('#slim').addEventListener('change', e => { C.slim = e.target.checked; schedule(); });
$('#bat').addEventListener('change', e => { if (e.target.checked) C.batKwh = UI.batLast || 10; else { UI.batLast = C.batKwh || UI.batLast; C.batKwh = 0; } buildBattery(); schedule(); });
$('#batprijs').addEventListener('change', e => { const v = parseFloat(e.target.value); if (isFinite(v) && v > 0) { C.batPrijs = v; schedule(); } });
$('#koel').addEventListener('change', e => { C.koelen = e.target.checked; schedule(); });
$('#vaat').addEventListener('change', e => { C.vaatwasser = e.target.checked; schedule(); });
$('#airco').addEventListener('change', e => { C.airco = e.target.checked; if (!C.aircoKw) C.aircoKw = 3.5; buildSummer(); schedule(); });
$('#aircoverw').addEventListener('change', e => { C.aircoVerwarmen = e.target.checked; buildSummer(); schedule(); });
rangeBind('aircokw', () => C.aircoKw || 3.5, v => { C.aircoKw = v; }, v => nl(v, 1) + ' kW');
$('#pin').addEventListener('click', () => { UI.pin = Object.assign({}, cfgNow()); UI.pinLabel = M.TYPES[C.type].kort + ' ' + M.PERIOD_LABEL[C.period]; schedule(); });
$('#unpin').addEventListener('click', () => { UI.pin = null; schedule(); });
function buildSecTe() { seg($('#secte'), [[-10, '−10 °C'], [0, '0 °C'], [10, '10 °C']], UI.secTe, v => { UI.secTe = +v; buildSecTe(); if (last) drawHouse(last); }); }
buildSecTe();
function buildDayView() { seg($('#dayview'), [['koud', 'Koudste winterdag'], ['zomer', 'Zonnige zomerdag']], UI.dayView, v => { UI.dayView = v; buildDayView(); if (last) { drawDay(last); } }); }
buildDayView();

// ---------------- tabbladen ----------------
const TABS = [['overzicht', 'Overzicht'], ['warmte', 'Warmteverlies'], ['rekening', 'Energierekening'], ['net', 'Netimpact'], ['zomer', 'Zomer en hitte'], ['onderbouwing', 'Onderbouwing']];
function buildTabs() {
  $('#tabs').innerHTML = TABS.map(([id, n]) => `<button type="button" class="tab" role="tab" id="t-${id}" aria-controls="tab-${id}" aria-selected="false" tabindex="-1" data-t="${id}">${n}<span class="bdg" id="b-${id}" hidden></span></button>`).join('');
  $('#tabs').querySelectorAll('.tab').forEach(b => {
    b.addEventListener('click', () => setTab(b.dataset.t, true));
    b.addEventListener('keydown', e => {
      const i = TABS.findIndex(t => t[0] === b.dataset.t);
      let j = null;
      if (e.key === 'ArrowRight') j = (i + 1) % TABS.length; else if (e.key === 'ArrowLeft') j = (i - 1 + TABS.length) % TABS.length; else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = TABS.length - 1;
      if (j !== null) { e.preventDefault(); setTab(TABS[j][0], true); $('#t-' + TABS[j][0]).focus(); }
    });
  });
}
function setTab(id, push) {
  if (!TABS.some(t => t[0] === id)) id = 'overzicht';
  const changed = UI.tab !== id;
  UI.tab = id;
  TABS.forEach(([t]) => { const on = t === id; $('#tab-' + t).hidden = !on; const b = $('#t-' + t); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  if (push) { try { history.replaceState(null, '', '#' + id); } catch (e) { try { location.hash = id; } catch (e2) {} } }
  if (changed && push) { const r = $('.results').getBoundingClientRect(); if (r.top < 0) window.scrollBy({ top: r.top - 8 }); }
  hideTip();
  if (last) { renderTab(); schedulePhase2(); }
}
window.addEventListener('hashchange', () => { const h = location.hash.replace('#', ''); if (h && h !== UI.tab) setTab(h, false); });

// ---------------- rekenen ----------------
let raf = 0, last = null, lastPrep = null, p2 = 0;
function schedule() { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; update(); }); }
function update() {
  clearTimeout(p2);
  const cfg = cfgNow(), scen = scenario(), tar = UI.tar;
  const R = sim(cfg, { keepHourly: true });
  const P = R.pr; lastPrep = P;
  if (UI.hpAuto) { syncRange('hpkw', P.hp || 8, v => nl(v) + ' kW'); $('#hpkw-o').textContent = P.hp ? nl(P.hp) + ' kW · advies' : ''; }
  $('#el-o').textContent = isAE(cfg) ? (P.elemKw ? nl(P.elemKw) + ' kW' : 'geen') + (C.elementKw === 'auto' ? ' · automatisch' : '') : '';
  const Kc = kosten(cfg, R, scen, tar);
  const bc = UI.pin || M.baselineCfg(cfg);
  const R0 = sim(bc); const K0 = kosten(bc, R0, scen, tar);
  const bat = cfg.batKwh > 0;
  const Rnb = bat ? sim(cfg, { noBat: true }) : null, Knb = bat ? kosten(cfg, Rnb, scen, tar, { noBat: true }) : null;
  const kc = key(cfg), ks = kc + key(scen) + key(tar);
  const G = cached('gk' + kc, () => M.gridDay(cfg, 'koud')), Gz = cached('gz' + kc, () => M.gridDay(cfg, 'zomer'));
  last = { cfg, kc, ks, scen, tar, R, P, K: Kc, R0, K0, bc, Rnb, Knb, G, Gz, RT: peek('rt' + kc), U: peek('u' + ks), S: peek('s' + kc) };
  $('#pin-h').textContent = UI.pin ? `Vergelijking: jouw vastgezette situatie (${UI.pinLabel}).` : 'Vergelijking: dezelfde woning en hetzelfde huishouden met gemiddelde isolatie voor het bouwjaar en een cv-ketel.';
  renderAll();
  save();
  schedulePhase2();
}
// rekening: het vaste contract rekent altijd met de gewone tijden van de apparaten en een boiler die direct bijwarmt; prijsbewust geldt alleen bij dynamisch
function kosten(cfg, R, scen, tar, opts) {
  const K = M.costs(cfg, R, scen, tar);
  if (cfg.apparaten === 'prijs' || cfg.boilerSturing === 'prijs') { const Kv = M.costs(cfg, sim(Object.assign({}, cfg, { apparaten: 'vast', boilerSturing: cfg.boilerSturing === 'prijs' ? 'comfort' : cfg.boilerSturing }), opts), scen, tar); K.vast = Kv.vast; K.terugVast = Kv.terugVast; }
  return K;
}
const compKey = c => key(Object.fromEntries(['system', 'afgifte', 'tapwater', 'koken', 'douchewtw', 'personen', 'gedrag', 'tset', 'tslaap', 'panelen', 'ev', 'evKm', 'evKw', 'evMode', 'slim', 'hybSwitch', 'elementKw', 'elOnder', 'batKwh', 'batKw', 'batMode', 'batLimit', 'vaatwasser', 'wasmachine', 'droger', 'apparaten', 'airco', 'aircoKw', 'aircoVerwarmen', 'profiel', 'pvRichting', 'boilerSturing', 'boilerTijd', 'wpbKw'].map(k => [k, c[k]])));
function needsPhase2() {
  const L = last; if (!L) return false;
  if (!L.RT || !L.U || !L.S) return true;
  if (UI.tab === 'net' && isVat(L.cfg) && L.cfg.panelen > 0 && !peek(ztKey(L.cfg))) return true;
  if (UI.tab === 'net' && !peek('comp' + compKey(L.cfg))) return true;
  if (UI.tab === 'net' && !peek(refKey(L.cfg))) return true;
  if (UI.tab === 'rekening' && L.cfg.batKwh > 0 && !peek('modes' + L.ks)) return true;
  if (UI.tab === 'zomer' && !peek('maat' + L.kc)) return true;
  return false;
}
function schedulePhase2() { clearTimeout(p2); if (needsPhase2()) p2 = setTimeout(phase2, 70); }
function phase2() {
  const L = last; if (!L) return;
  L.RT = cached('rt' + L.kc, () => M.route(L.cfg));
  L.S = cached('s' + L.kc, () => ({ n: M.summerSim(L.cfg, 'normaal'), hw: M.summerSim(L.cfg, 'hittegolf') }));
  L.U = cached('u' + L.ks, () => M.uncertainty(L.cfg, L.R, L.scen, L.tar));
  if (UI.tab === 'net') { refFor(L.cfg); compFor(L); }
  if (UI.tab === 'net' && isVat(L.cfg) && L.cfg.panelen > 0) ztFor(L.cfg);   // ongeveer een halve seconde: alleen op het tabblad netimpact
  if (UI.tab === 'rekening' && L.cfg.batKwh > 0) modesFor(L);
  if (UI.tab === 'zomer') measuresFor(L);
  if (L === last) renderAll();
}
// warm water uit eigen zon: hoeveel panelen voor 70% (met de huidige sturing en met sturing op eigen zon)
const isVat = c => ['wpvat', 'wpboiler', 'eboiler'].includes(c.tapwater);
const ztKey = c => 'zt' + key(Object.assign({}, c, { panelen: 0 }));
const ztFor = c => cached(ztKey(c), () => {
  const curves = {}, cross = {};
  for (const st of Object.keys(M.BOILER_STURING)) { curves[st] = M.zonTapwaterCurve(Object.assign({}, c, { boilerSturing: st })); cross[st] = M.kruising(curves[st], 0.7); }
  return { curves, cross };
});
// referentie voor de netbelasting: dezelfde woning met cv-ketel, zonder auto en panelen (per uur)
const REF_OPTS = { keepHourly: true };
const refKey = cfg => 'sim' + key(M.refNetCfg(cfg)) + key(REF_OPTS);
const refFor = cfg => sim(M.refNetCfg(cfg), REF_OPTS);
function compFor(L) {
  return cached('comp' + compKey(L.cfg), () => {
    const inst = {}; for (const k of ['system', 'afgifte', 'tapwater', 'koken', 'douchewtw', 'personen', 'gedrag', 'tset', 'tslaap', 'panelen', 'ev', 'evKm', 'evKw', 'evMode', 'slim', 'hybSwitch', 'elementKw', 'elOnder', 'batKwh', 'batKw', 'batMode', 'batLimit', 'vaatwasser', 'wasmachine', 'droger', 'apparaten', 'airco', 'aircoKw', 'aircoVerwarmen', 'profiel', 'pvRichting', 'boilerSturing', 'boilerTijd', 'wpbKw']) inst[k] = L.cfg[k];
    inst.hpKw = 0;
    const out = [];
    for (const t of M.TYPE_KEYS) for (const p of M.PERIODS) {
      const c = M.defaultCfg(t, p, inst);
      const c0 = M.defaultCfg(t, p, Object.assign({}, inst, { system: 'cv', tapwater: 'combi', koken: 'gas', afgifte: 'bestaand', batKwh: 0, airco: false }));
      out.push({ t, p, v: M.gridDay(c, 'koud').peakDiv, v0: M.gridDay(c0, 'koud').peakDiv });
    }
    return out;
  });
}
function modesFor(L) {
  return cached('modes' + L.ks, () => ['nom', 'dyn', 'piek'].map(md => {
    const c = Object.assign({}, L.cfg, { batMode: md });
    const R = sim(c), Kx = kosten(c, R, L.scen, L.tar);
    return { md, R, sv: L.Knb.vast.totaal - Kx.vast.totaal, sd: L.Knb.dyn.totaal - Kx.dyn.totaal };
  }));
}
function measuresFor(L) {
  return cached('maat' + L.kc, () => {
    const c = L.cfg, rows = [];
    const run = (naam, over, extra) => { const n = M.summerSim(c, 'normaal', over), hw = M.summerSim(c, 'hittegolf', over); rows.push(Object.assign({ naam, over, n, hw, r: M.heatRisk(n, hw) }, extra || {})); };
    run('Huidige keuzes', {}, { cur: true });
    if (c.zonwering !== 'buiten') run('Buitenzonwering (screens, rolluiken)', { zonwering: 'buiten' });
    if (c.zomerVent !== 'slim') run('Slim ventileren', { zomerVent: 'slim' });
    if (c.zonwering !== 'buiten' && c.zomerVent !== 'slim') run('Buitenzonwering en slim ventileren', { zonwering: 'buiten', zomerVent: 'slim' });
    if (hasDak(c) && c.rcDak < 3.5) run('Dak isoleren (Rc 4)', { rcDak: 4 });
    if (!c.airco) run('Airco, 3,5 kW koelvermogen', { airco: true, aircoKw: 3.5 }, { cool: true });
    if (!c.koelen) {
      if (isAE(c)) run('Koelen met de warmtepomp', { koelen: true }, { cool: true });
      else run('Koelen met een lucht/water-warmtepomp', { koelen: true, system: 'ae_lucht', hpKw: 0, tapwater: 'wpvat' }, { cool: true });
    }
    return rows;
  });
}
