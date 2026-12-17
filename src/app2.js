
// ---------------- weergave ----------------
function renderAll() {
  try { renderTiles(); } catch (e) { console.error(e); }
  try { renderVerdict(); } catch (e) { console.error(e); }
  try { renderBadges(); } catch (e) { console.error(e); }
  renderTab();
}
function renderTab() {
  const L = last; if (!L) return;
  const f = { overzicht: renderOverzicht, warmte: renderWarmte, rekening: renderRekening, net: renderNet, zomer: renderZomer, onderbouwing: renderOnderbouwing }[UI.tab];
  try { f(L); } catch (e) { console.error(e); }
}
function renderBadges() {
  const L = last, b = (id, txt, cls) => { const e = $('#b-' + id); if (!e) return; if (!txt) { e.hidden = true; return; } e.hidden = false; e.textContent = txt; e.className = 'bdg' + (cls ? ' ' + cls : ''); };
  b('warmte', nl(L.P.em.ts) + ' °C', tsClass(L.P.em.ts));
  b('net', nl(L.G.peakDiv, 1) + ' kW', '');
  b('rekening', eur(L.K.vast.totaal), '');
  if (L.S) { const r = M.heatRisk(L.S.n, L.S.hw); b('zomer', r.klasse, r.klasse === 'laag' ? 'good' : r.klasse === 'verhoogd' ? 'warn' : 'bad'); } else b('zomer', '');
}
const rng = (o, fmt, extra) => o ? `<span class="rng">bandbreedte ${fmt(o.lo)} – ${fmt(o.hi)}${extra || ''}</span>` : `<span class="rng">bandbreedte wordt berekend…</span>`;

// ---- tegels
function tile(c, k, v, s, r) { return `<div class="tile" style="--c:var(${c})"><span class="k">${k}</span><span class="v">${v}</span><span class="s">${s}</span>${r || ''}</div>`; }
function tsChip(ts) {
  if (ts <= 45) return '<span class="chip good">lage temperatuur</span>';
  if (ts <= 55) return '<span class="chip good">geschikt voor all-electric</span>';
  if (ts <= 60) return '<span class="chip warn">krap voor all-electric</span>';
  return '<span class="chip bad">te hoog voor all-electric</span>';
}
// toevoeging bij 'zelfvoorzienend': vanaf hoeveel panelen 70% van het warme water uit eigen zon komt (als die al berekend is)
function ztText(cfg) {
  const Z = peek(ztKey(cfg)); if (!Z) return '';
  const a = Z.cross[cfg.boilerSturing || 'comfort'];
  return a ? ` (70% vanaf ongeveer ${a} panelen)` : Z.cross.zon ? ` (70% met sturing op eigen zon vanaf ongeveer ${Z.cross.zon} panelen)` : '';
}
function renderTiles() {
  const L = last, { cfg, R, P, K, K0, G, U, S } = L;
  const sys = cfg.system, pd = P.Pd, em = P.em;
  let hpV = 'geen', hpS = 'Kies een warmtepomp om het vermogen te zien';
  if (sys !== 'cv') {
    hpV = nl(P.hp) + ' kW';
    const bits = [sys === 'hybride' ? 'hybride, typeplaatje 7 °C' : `typeplaatje 7 °C/35 °C, bij −10 °C ${nl(M.capAir(P.hp * 1000, -10, Math.min(em.ts, M.HP_TMAX)) / 1000, 1)} kW`];
    if (R.spf) bits.push('SPF ' + nl(R.spf, 1));
    if (isAE(cfg)) bits.push(R.eBackup > 5 ? `element ${nl(R.eBackup)} kWh (${nl(R.hoursBackup)} uur)` : `element ${P.elemKw ? nl(P.elemKw) + ' kW, niet nodig' : 'geen'}`);
    if (R.unmetH > 0) bits.push(`<span class="chip bad">${nl(R.unmetH)} uur tekort</span>`);
    hpS = bits.join(' · ');
  }
  const gasParts = [];
  if (R.gasSH > 0.5) gasParts.push('verwarming ' + nl(R.gasSH)); if (R.gasDHW > 0.5) gasParts.push('tapwater ' + nl(R.gasDHW)); if (R.gasKook > 0.5) gasParts.push('koken ' + nl(R.gasKook));
  const vs = K.vast.totaal - K0.vast.totaal;
  const risk = S ? M.heatRisk(S.n, S.hw) : null;
  const riskChip = risk ? `<span class="chip ${risk.klasse === 'laag' ? 'good' : risk.klasse === 'verhoogd' ? 'warn' : 'bad'}">${risk.klasse}</span>` : '';
  const two = em.two;
  $('#tiles').innerHTML = [
    tile('--c-loss', 'Warmteverlies bij −10 °C', kw(pd), `${nl(pd / cfg.ag)} W/m² · rekenwaarde${two ? `, slaapkamers ${nl(em.TU)} °C` : ''}`, rng(U && U.Pd, v => nl(v / 1000, 1) + ' kW')),
    tile('--c-heat', 'Aanvoertemperatuur bij −10 °C', nl(em.ts) + ' °C', tsChip(em.ts) + (em.note ? ' · ' + em.note : '') + (two && em.bepalend === 'slaapkamers' ? ` · woonkamer ${nl(em.tsB)} °C` : ''), rng(U && U.ts, v => nl(v) + ' °C')),
    tile('--c-hp', 'Warmtepomp', hpV, hpS),
    tile('--c-gas', 'Gas per jaar', nl(R.gasTot) + ' <small>m³</small>', gasParts.join(' · ') || (R.gasConn ? 'gasaansluiting blijft' : 'geen gasaansluiting meer nodig'), R.gasTot > 1 ? rng(U && U.gas, v => nl(v), U ? ` · koud jaar ${nl(U.gas.cold)}` : '') : ''),
    tile('--c-el', 'Stroom per jaar', nl(R.eTot) + ' <small>kWh</small>', `van het net ${nl(R.imp)}` + (R.pv > 1 ? ` · zon ${nl(R.pv)}` : '') + (R.eKoel > 1 ? ` · koelen ${nl(R.eKoel)}` : ''), rng(U && U.el, v => nl(v), U && (R.eHP + R.eBackup) > 50 ? ` · koud jaar ${nl(U.el.cold)}` : '')),
    tile('--c-sun', 'Zelfvoorzienend', pct(Math.max(0, R.selfSuff)), (R.pv > 1 ? `deel van je stroom uit eigen zonnestroom${cfg.batKwh > 0 ? ' en batterij' : ''} · ${pct(R.selfCons)} van de zonnestroom zelf gebruikt` : 'geen zonnepanelen: alle stroom komt van het net') + (isVat(cfg) && R.pv > 1 ? ` · warm water ${pct(R.dhwZonDeel || 0)} uit eigen zon${ztText(cfg)}` : '')),
    tile('--accent', 'Energierekening 2027', eur(K.vast.totaal) + ' <small>vast</small>', `dynamisch ${eur(K.dyn.totaal)} · ${vs <= 0 ? '' : '+'}${eur(vs)} t.o.v. vergelijking`, rng(U && U.bill, eur)),
    tile('--c-elem', 'Netbelasting per woning', nl(G.peakDiv, 1) + ' <small>kW</small>', `gelijktijdig op de zwaarste koude dag · eigen aansluiting tot ${nl(G.inst.totaal, 1)} kW (${connOf(G.inst.totaal)})`, rng(U && U.peak, v => nl(v, 1) + ' kW', U ? ` · extreme kou ${nl(U.peak.extreem, 1)} kW` : '')),
    tile('--c-in2', 'Hitte in de zomer', risk ? riskChip : '…', S ? `${nl(S.n.hU25)} uur boven 25 °C in de ${S.n.two ? 'slaapkamers' : 'woning'} · hittegolf tot ${nl(S.hw.maxU)} °C` : 'wordt berekend…')
  ].join('');
}

// ---- oordeel
function renderVerdict() {
  const L = last, { cfg, R, P } = L, RT = L.RT, em = P.em;
  const sys = cfg.system, ts = em.ts;
  const reach = RT ? RT.find(s => s.ts <= 55) : null, stdReach = RT ? RT.find(s => s.nta <= s.std) : null;
  let col = '--accent', t = '', p = '';
  const stepsTo = s => { const i = RT.indexOf(s); const a = RT.slice(1, i + 1).map(x => x.kort); return a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' en ' + a[a.length - 1]; };
  const zoneTxt = em.two && em.bepalend === 'slaapkamers' ? ` De slaapkamers bepalen hier de temperatuur: voor de woonkamer is ${nl(em.tsB)} °C genoeg, de slaapkamers worden dan ${nl(em.tuB)} °C bij −10 °C.` : '';
  if (sys === 'cv') {
    col = '--c-gas'; t = 'Deze woning stookt nog volledig op gas.';
    p = ts <= 55 ? `Met de huidige isolatie en afgifte volstaat ${nl(ts)} °C bij −10 °C. Een all-electric warmtepomp van ongeveer ${nl(M.adviceKw('ae_lucht', P.Pd, ts))} kW kan dus direct.`
      : `Bij −10 °C is ${nl(ts)} °C aanvoer nodig.${zoneTxt} ${RT ? (reach ? `Na ${stepsTo(reach)} volstaat ${nl(reach.ts)} °C en is een all-electric warmtepomp van ongeveer ${nl(M.adviceKw('ae_lucht', reach.Pd, reach.ts))} kW mogelijk.` : 'Ook na isoleren blijft dat te hoog; vergroot de afgifte.') : ''} Een hybride warmtepomp kan nu al.`;
  } else if (sys === 'hybride') {
    const sh = R.qSH > 0 ? R.qHP / R.qSH : 0;
    col = '--c-hp'; t = `De hybride warmtepomp levert ${nl(100 * sh)}% van de warmte voor verwarming.`;
    p = `De ketel springt bij onder ${nl(cfg.hybSwitch)} °C${ts > 55 ? ' en als de afgifte meer dan 55 °C vraagt' : ''}${cfg.tapwater === 'combi' ? ', en maakt het warme water' : ''}. Gasverbruik ${nl(R.gasTot)} m³ per jaar. ${ts <= 55 ? 'De woning is ook geschikt voor all-electric.' : RT && reach ? `Voor all-electric: ${stepsTo(reach)} (dan ${nl(reach.ts)} °C).` : ''}`;
  } else {
    if (R.unmetH > 0) { col = '--bad'; t = `Te weinig vermogen: ${nl(R.unmetH)} uur per jaar haalt de woning de temperatuur niet.`; }
    else if (ts <= 55) { col = '--good'; t = `Geschikt voor een all-electric warmtepomp: ${nl(ts)} °C aanvoer volstaat bij −10 °C.`; }
    else if (ts <= 60) { col = '--warn'; t = `All-electric kan, maar krap: bij −10 °C is ${nl(ts)} °C aanvoer nodig.`; }
    else { col = '--bad'; t = `Te hoge temperatuur voor all-electric: bij −10 °C is ${nl(ts)} °C aanvoer nodig.`; }
    p = zoneTxt.trim() + ' ' + (ts > 55 && RT && reach ? `Na ${stepsTo(reach)} volstaat ${nl(reach.ts)} °C en daalt het warmteverlies naar ${kw(reach.Pd)}. ` : '')
      + `Seizoensrendement (SPF) ${nl(R.spf || 0, 1)}, ${nl(R.eHP + R.eBackup)} kWh stroom voor verwarming`
      + (R.eBackup > 5 ? `, waarvan ${nl(R.eBackup)} kWh via het element (${nl(R.hoursBackup)} uur per jaar${R.maxElemStage ? `, tot ${nl(R.maxElemStage)} kW` : ''})` : ', het element is niet nodig') + '.'
      + (R.unmetH > 0 ? ` Kies een groter element of een grotere warmtepomp.` : '')
      + (R.gasConn ? ` De gasaansluiting blijft nodig voor ${[cfg.tapwater === 'combi' ? 'warm water' : '', cfg.koken === 'gas' ? 'koken' : ''].filter(Boolean).join(' en ')}.` : ' De gasaansluiting kan eruit.');
  }
  if (RT) {
    const first = RT[0], std = first.std, nta = first.nta;
    p += ` Netto warmtebehoefte ≈ ${nl(nta)} kWh/m² (indicatie NTA 8800); de standaard voor woningisolatie is ${nl(std)} kWh/m²${nta <= std ? ', dus deze woning voldoet' : stdReach ? `, te halen met de stappen 1 tot en met ${RT.indexOf(stdReach)} van de route` : ''}.`;
  }
  const v = $('#verdict'); v.style.setProperty('--vc', `var(${col})`);
  v.innerHTML = `<p class="t">${t}</p><p>${p.trim()}</p>`;
}

// ---- overzicht: route
function renderOverzicht(L) { renderRoute(L); }
function renderRoute(L) {
  const RT = L.RT;
  if (!RT) { $('#route').innerHTML = '<p class="loading">Route wordt berekend…</p>'; $('#route-n').textContent = ''; return; }
  const max = Math.max(...RT.map(s => s.Pd));
  const reachIdx = RT.findIndex(s => s.ts <= 55);
  let h = `<div class="rrow head"><span></span><span>Stap</span><span class="c-bar">Warmteverlies bij −10 °C</span><span class="rnum">Aanvoer</span><span class="rnum">Gas met cv</span><span class="rnum c-std">kWh/m² · std</span></div>`;
  RT.forEach((s, i) => {
    const cls = i === 0 ? 'start' : i === reachIdx ? 'reach' : '';
    const ok = s.nta <= s.std;
    const sub = i === 0 ? 'jouw instellingen' : i === reachIdx ? 'vanaf hier geschikt voor all-electric' : '';
    h += `<div class="rrow ${cls}"><span class="dot">${i === 0 ? '●' : i}</span><span class="nm">${s.naam}${sub ? `<small>${sub}</small>` : ''}</span>
      <span class="barwrap c-bar"><span class="bar" style="width:${(100 * s.Pd / max).toFixed(1)}%"></span><span>${kw(s.Pd)}</span></span>
      <span class="rnum"><span class="chip ${tsClass(s.ts)}">${nl(s.ts)} °C</span></span>
      <span class="rnum">${nl(s.gas)} m³</span>
      <span class="rnum c-std">${nl(s.nta)} ${ok ? '<span class="chip good">✓</span>' : `<span class="chip neutral">${nl(s.std)}</span>`}</span></div>`;
  });
  $('#route').innerHTML = h;
  $('#route-n').textContent = `Aanvoertemperatuur: wat de ${M.AFGIFTE[L.cfg.afgifte].naam.toLowerCase()} bij −10 °C nodig hebben voor 20 °C in de woonkamer${L.P.em.two ? ` en minimaal ${nl(L.P.em.TU)} °C in de slaapkamers` : ''}, getoetst aan het werkelijke warmteverlies (de rekenwaarde ligt ongeveer 25% hoger), met een warmtepomp-regime van 6 K verschil tussen aanvoer en retour. Groen tot 55 °C. Gas met cv: het verbruik als je in die stap nog een cv-ketel had. Stappen die minder dan 2% opleveren zijn overgeslagen. Kolom std: netto warmtebehoefte tegenover de standaard voor woningisolatie (indicatie).`;
}

// ---------------- warmteverlies ----------------
const LKEYS = ['vent', 'ramen', 'gevel', 'dak', 'vloer', 'deur', 'binnen', 'kb'];
const LNAME = { gevel: 'Gevel', ramen: 'Ramen', deur: 'Deuren', dak: 'Dak', binnen: 'Wand trappenhuis', kb: 'Koudebruggen', vloer: 'Vloer', vent: 'Ventilatie en kieren' };
function demandFit(R) {   // gemiddelde warmtevraag (kW) tegen daggemiddelde buitentemperatuur, lineair door de stookdagen
  const Cl = M.climate(); let sx = 0, sy = 0, sxx = 0, sxy = 0, n = 0;
  for (let d = 0; d < 365; d++) { const q = R.daily[d] / 24, t = Cl.Td[d]; if (q > 0.12 && t < 13) { sx += t; sy += q; sxx += t * t; sxy += t * q; n++; } }
  if (n < 5) return () => 0;
  const b1 = (n * sxy - sx * sy) / (n * sxx - sx * sx), b0 = (sy - b1 * sx) / n;
  return te => Math.max(0, b0 + b1 * te);
}
function hpAt(L, te, q) {   // warmtepomp bij buitentemperatuur te (°C) en warmtevraag q (kW)
  const { cfg, P } = L, sys = cfg.system, em = P.em;
  const ts = M.stooklijn(em, q * 1000 / (P.Pd * M.FCAL));
  const o = { ts, q };
  if (sys === 'cv') { o.copAir = M.copAir(te, Math.min(ts, M.HP_TMAX)); return o; }
  if (sys === 'hybride') {
    const tsH = Math.min(ts, 55), sw = cfg.hybSwitch === undefined ? 0 : cfg.hybSwitch;
    o.cap = M.capAir(P.hp * 1000, te, tsH) / 1000; o.cop = M.copAir(te, tsH);
    let share = te < sw ? 0 : 1; if (share && ts > 55) { const tr = ts - 15; share = clamp((55 - tr) / (ts - tr), 0, 1); }
    o.off = te < sw; o.del = Math.min(q * share, o.cap); o.ketel = Math.max(0, q - o.del);
    return o;
  }
  const ground = sys === 'ae_bodem', tsH = Math.min(ts, M.HP_TMAX);
  o.cap = (ground ? M.capGround(P.hp * 1000, tsH) : M.capAir(P.hp * 1000, te, tsH)) / 1000;
  o.cop = ground ? M.copGround(2 + 0.3 * Math.max(0, te), tsH) : M.copAir(te, tsH);
  o.del = Math.min(q * M.shareAtTmax(ts), o.cap);
  o.elem = Math.min(Math.max(0, q - o.del), P.elemKw);
  o.unmet = Math.max(0, q - o.del - o.elem);
  return o;
}
function renderWarmte(L) { drawLoss(L); drawHist(L); drawAfgifte(L); drawZones(L); drawStook(L); drawHouse(L); drawSankey(L); }

function drawLoss(L) {
  const el = $('#c-loss'), { cfg, P, R } = L, dw = P.dw, em = P.em;
  const W = Math.max(el.clientWidth, 560), H = 420, m = { l: 62, r: 24, t: 22, b: 50 };
  const keys = LKEYS.filter(k => k === 'vent' || (k === 'vloer' ? dw.Hvloer > 0 : dw.H[k] > 0));
  const T = d3.range(-15, 18.01, 0.5);
  const rows = T.map(te => { const lp = M.designParts(cfg, dw, te, 4.5); const o = { te }; keys.forEach(k => o[k] = Math.max(0, lp[k] || 0) / 1000); o.tot = keys.reduce((a, k) => a + o[k], 0); return o; });
  const st = d3.stack().keys(keys)(rows);
  const Cl = M.climate();
  const dots = []; for (let d = 0; d < 365; d++) dots.push([Cl.Td[d], R.daily[d] / 24]);
  const fit = demandFit(R);
  const sys = cfg.system, ae = isAE(cfg);
  const hr = T.map(te => Object.assign({ te }, hpAt(L, te, fit(te))));
  const sw = cfg.hybSwitch === undefined ? 0 : cfg.hybSwitch;
  const ymax = Math.max(d3.max(rows, r => r.tot), d3.max(dots, d => d[1]), sys === 'cv' ? 0 : d3.max(hr, r => (r.cap || 0) + (ae ? P.elemKw : 0))) * 1.08;
  const xs = d3.scaleLinear().domain([-15, 18]).range([m.l, W - m.r]);
  const ys = d3.scaleLinear().domain([0, ymax]).nice().range([H - m.b, m.t]);
  const svg = newSvg(W, H, 'Warmteverlies per bouwdeel, werkelijke warmtevraag en vermogen van de warmtepomp tegen de buitentemperatuur');
  hGrid(svg, ys, m.l, W - m.r, 7);
  svg.append('clipPath').attr('id', 'clip-loss').append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b);
  const g = svg.append('g').attr('clip-path', 'url(#clip-loss)');
  g.selectAll('path.ar').data(st).join('path').attr('class', 'ar').attr('d', d3.area().x(d => xs(d.data.te)).y0(d => ys(d[0])).y1(d => ys(d[1]))).attr('fill', d => css('--l-' + d.key)).attr('fill-opacity', 0.9).attr('stroke', css('--paper')).attr('stroke-width', 0.8);
  // directe labels in de banden (links, waar ze het dikst zijn)
  st.forEach(s => { const d0 = s[0], h = ys(d0[0]) - ys(d0[1]); if (h >= 14) svg.append('text').attr('x', xs(-14.6)).attr('y', (ys(d0[0]) + ys(d0[1])) / 2 + 4).attr('font-size', 11.5).attr('font-weight', 500).text(LNAME[s.key]); });
  // wat de warmtepomp niet levert
  if (ae) {
    g.append('path').datum(hr).attr('d', d3.area().defined(r => r.elem > 0.01).x(r => xs(r.te)).y0(r => ys(r.del)).y1(r => ys(r.del + r.elem))).attr('fill', css('--c-elem')).attr('fill-opacity', 0.45);
    g.append('path').datum(hr).attr('d', d3.area().defined(r => r.unmet > 0.01).x(r => xs(r.te)).y0(r => ys(r.del + r.elem)).y1(r => ys(r.q))).attr('fill', css('--bad')).attr('fill-opacity', 0.55);
  } else if (sys === 'hybride') {
    g.append('path').datum(hr).attr('d', d3.area().defined(r => r.ketel > 0.01).x(r => xs(r.te)).y0(r => ys(r.del)).y1(r => ys(r.q))).attr('fill', css('--c-gas')).attr('fill-opacity', 0.45);
  }
  // werkelijke warmtevraag
  g.append('g').selectAll('circle').data(dots.filter(d => d[1] > 0.02)).join('circle').attr('cx', d => xs(d[0])).attr('cy', d => ys(d[1])).attr('r', 2.3).attr('fill', css('--c-heat')).attr('fill-opacity', 0.4);
  g.append('path').datum(T.filter(te => fit(te) > 0.01)).attr('fill', 'none').attr('stroke', css('--c-heat')).attr('stroke-width', 2.6).attr('d', d3.line().x(te => xs(te)).y(te => ys(fit(te))));
  // warmtepomp
  if (sys !== 'cv') {
    g.append('path').datum(hr).attr('fill', 'none').attr('stroke', css('--c-hp')).attr('stroke-width', 2.6).attr('d', d3.line().defined(r => !(sys === 'hybride' && r.off)).x(r => xs(r.te)).y(r => ys(r.cap)));
    if (ae && P.elemKw > 0) g.append('path').datum(hr).attr('fill', 'none').attr('stroke', css('--c-elem')).attr('stroke-width', 2).attr('stroke-dasharray', '6 4').attr('d', d3.line().x(r => xs(r.te)).y(r => ys(r.cap + P.elemKw)));
    const lastR = hr[hr.length - 1];
    svg.append('text').attr('class', 'halo').attr('x', xs(17.6)).attr('y', ys(lastR.cap) - 7).attr('text-anchor', 'end').attr('font-size', 12).attr('font-weight', 600).style('fill', css('--c-hp')).text(`max. warmtepomp ${nl(P.hp)} kW`);
    if (ae && P.elemKw > 0) svg.append('text').attr('class', 'halo').attr('x', xs(17.6)).attr('y', ys(lastR.cap + P.elemKw) - 7).attr('text-anchor', 'end').attr('font-size', 12).attr('font-weight', 600).style('fill', css('--c-elem')).text(`+ element ${nl(P.elemKw)} kW`);
    if (sys === 'hybride' && sw > -15) {
      svg.append('line').attr('x1', xs(sw)).attr('x2', xs(sw)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', css('--c-gas')).attr('stroke-dasharray', '4 3');
      svg.append('text').attr('x', xs(sw) - 5).attr('y', m.t + 26).attr('text-anchor', 'end').attr('font-size', 11.5).style('fill', css('--muted')).text('ketel neemt over');
    }
  }
  // ontwerptemperatuur en bivalent punt
  svg.append('line').attr('x1', xs(-10)).attr('x2', xs(-10)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', css('--muted')).attr('stroke-dasharray', '3 3');
  svg.append('text').attr('x', xs(-10) + 5).attr('y', m.t + 10).attr('font-size', 11.5).style('fill', css('--muted')).text('ontwerp −10 °C');
  let biv = null;
  if (ae) for (let i = hr.length - 1; i > 0; i--) { const a = hr[i], b = hr[i - 1]; if (a.q - a.del <= 0.005 && b.q - b.del > 0.005) { biv = b.te + (a.te - b.te) * 0.5; break; } }
  if (biv != null) {
    const yv = fit(biv);
    svg.append('circle').attr('cx', xs(biv)).attr('cy', ys(yv)).attr('r', 6).attr('fill', css('--c-hp')).attr('stroke', css('--paper')).attr('stroke-width', 2);
    svg.append('text').attr('class', 'halo').attr('x', xs(biv) + 9).attr('y', ys(yv) + 16).attr('font-size', 12).attr('font-weight', 600).text(`bivalent punt ≈ ${nl(biv, 1)} °C`);
  }
  styleAxis(svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(xs).ticks(12).tickFormat(d => `${d} °C`)));
  styleAxis(svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(ys).ticks(7).tickFormat(d => nl(d))));
  axTitle(svg, 'Buitentemperatuur (°C, daggemiddeld)', (m.l + W - m.r) / 2, H - 10);
  axTitle(svg, 'Vermogen (kW)', 16, (m.t + H - m.b) / 2, true);
  // aanwijzen
  const hov = svg.append('g').style('display', 'none');
  hov.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', css('--ink')).attr('stroke-width', 1);
  const hist = new Array(34).fill(0); for (let i = 0; i < 8760; i++) { const b = Math.round(Cl.te[i]) + 15; if (b >= 0 && b < 34) hist[b]++; }
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
    .on('mousemove', ev => {
      const [mx] = d3.pointer(ev); const te = clamp(Math.round(xs.invert(mx) * 2) / 2, -15, 18), i = T.indexOf(te); if (i < 0) return;
      hov.style('display', null).attr('transform', `translate(${xs(te)},0)`);
      const r = rows[i], h = hr[i];
      let html = `<div class="tt">Buiten ${nl(te, 1)} °C</div>` + trow('Warmteverlies (rekenwaarde)', nl(r.tot, 1) + ' kW') + trow('Werkelijke warmtevraag', nl(fit(te), 1) + ' kW') + trow('Aanvoertemperatuur nodig', fit(te) > 0.01 ? nl(h.ts) + ' °C' : '—');
      if (sys !== 'cv') { html += trow('Max. warmtepomp', nl(h.cap, 1) + ' kW') + trow('Rendement (COP)', nl(h.cop, 1)); if (ae && h.elem > 0.01) html += trow('Element', nl(h.elem, 1) + ' kW'); if (ae && h.unmet > 0.01) html += trow('Tekort', nl(h.unmet, 1) + ' kW'); if (sys === 'hybride' && h.ketel > 0.01) html += trow('Cv-ketel', nl(h.ketel, 1) + ' kW'); }
      html += trow('Uren per jaar bij deze temperatuur', nl(hist[Math.round(te) + 15] || 0));
      showTip(html, ev);
    }).on('mouseleave', () => { hov.style('display', 'none'); hideTip(); });
  mount(el, svg);
  $('#loss-lg').innerHTML = keys.map(k => `<span><i style="--c:var(--l-${k})"></i>${LNAME[k]}</span>`).join('') + `<span><i style="--c:var(--c-heat);height:3px"></i>Werkelijke warmtevraag (stippen: dagen)</span>`
    + (sys !== 'cv' ? `<span><i style="--c:var(--c-hp);height:3px"></i>Max. vermogen warmtepomp</span>` : '') + (ae ? `<span><i style="--c:var(--c-elem)"></i>Bijgeleverd door het element</span>` : '') + (sys === 'hybride' ? `<span><i style="--c:var(--c-gas)"></i>Geleverd door de cv-ketel</span>` : '');
  const fD = fit(-10);
  let n = `De gekleurde vlakken zijn het warmteverlies per bouwdeel volgens de rekenwaarde (woonkamer 20 °C${em.two ? `, slaapkamers ${nl(em.TU)} °C` : ''}): ${kw(P.Pd)} bij −10 °C. De werkelijke warmtevraag ligt lager, omdat bewoners, apparaten en zon meeverwarmen en niet alle ruimtes even warm worden gestookt: op een dag van gemiddeld −10 °C ongeveer ${nl(fD, 1)} kW.`;
  if (ae) n += biv != null ? ` Onder ongeveer ${nl(biv, 1)} °C helpt het element (rood vlak). Dat gebeurt ${nl(R.hoursBackup)} uur per jaar, samen ${nl(R.eBackup)} kWh.` : ` De warmtepomp levert bij elke temperatuur genoeg; het element is in een gewoon jaar niet nodig.`;
  if (sys === 'hybride') n += ` Onder ${nl(sw)} °C, of als de afgifte meer dan 55 °C vraagt, levert de ketel (paars vlak).`;
  if (sys !== 'cv') n += ` Advies vermogen: ${nl(M.adviceKw(sys, P.Pd, em.ts))} kW, afgerond naar gangbare maten.`;
  $('#loss-n').textContent = n;
}
function drawHist(L) {
  const el = $('#c-hist'), Cl = M.climate();
  const W = Math.max($('#c-loss').clientWidth, 560), H = 128, m = { l: 62, r: 24, t: 10, b: 48 };
  const hist = new Array(34).fill(0); for (let i = 0; i < 8760; i++) { const b = Math.round(Cl.te[i]) + 15; if (b >= 0 && b < 34) hist[b]++; }
  const xs = d3.scaleLinear().domain([-15, 18]).range([m.l, W - m.r]);
  const ys = d3.scaleLinear().domain([0, d3.max(hist)]).nice().range([H - m.b, m.t]);
  const svg = newSvg(W, H, 'Aantal uren per jaar bij elke buitentemperatuur');
  hGrid(svg, ys, m.l, W - m.r, 3);
  const bw = (xs(1) - xs(0)) * 0.78;
  svg.append('g').selectAll('rect').data(hist).join('rect').attr('x', (d, i) => xs(i - 15) - bw / 2).attr('width', bw).attr('y', d => ys(d)).attr('height', d => ys(0) - ys(d)).attr('rx', 2).attr('fill', css('--node'))
    .append('title').text((d, i) => `${i - 15} °C: ${nl(d)} uur per jaar`);
  styleAxis(svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(xs).ticks(12).tickFormat(d => `${d} °C`)));
  styleAxis(svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(ys).ticks(3).tickFormat(d => nl(d))));
  axTitle(svg, 'Uren per jaar bij die buitentemperatuur (typisch jaar Eelde)', (m.l + W - m.r) / 2, H - 6);
  mount(el, svg);
}

function drawAfgifte(L) {
  const el = $('#c-afg'), { cfg } = L;
  const list = afgList(cfg).map(([a, n]) => ({ a, n, em: M.prep(Object.assign({}, cfg, { afgifte: a })).em }));
  list.forEach(d => { const e = d.em, s = [];
    if (e.two && e.bepalend === 'slaapkamers') s.push(`woonkamer ${nl(e.tsB)} °C, slaapkamers dan ${nl(e.tuB)} °C`); else if (e.two) s.push(`slaapkamers ${nl(Math.min(e.tuB, 22))} °C`);
    if (e.teLim !== null && e.teLim !== undefined) s.push(`vloer te klein onder ${nl(e.teLim)} °C`);
    d.sub = s; });
  const two = list.some(d => d.sub.length > 1);
  const W = Math.max(el.clientWidth, 460), rowH = two ? 62 : 50, m = { l: 190, r: 30, t: 26, b: 40 }, H = m.t + m.b + list.length * rowH;
  const xmax = Math.max(80, d3.max(list, d => d.em.ts) + 4);
  const xs = d3.scaleLinear().domain([25, xmax]).range([m.l, W - m.r]);
  const svg = newSvg(W, H, 'Benodigde aanvoertemperatuur bij −10 °C per afgiftesysteem');
  for (const [v, lab] of [[55, '55 °C: goed voor all-electric'], [60, 'max. warmtepomp']]) {
    svg.append('line').attr('x1', xs(v)).attr('x2', xs(v)).attr('y1', m.t - 6).attr('y2', H - m.b).attr('stroke', css('--muted')).attr('stroke-dasharray', '4 3');
    svg.append('text').attr('x', xs(v) + (v === 55 ? -4 : 4)).attr('y', m.t - 10).attr('text-anchor', v === 55 ? 'end' : 'start').attr('font-size', 11).style('fill', css('--muted')).text(lab);
  }
  list.forEach((d, i) => {
    const y = m.t + i * rowH + 8, cur = d.a === cfg.afgifte, e = d.em, c = css('--' + tsClass(e.ts));
    svg.append('text').attr('x', m.l - 10).attr('y', y + 13).attr('text-anchor', 'end').attr('font-size', 12.5).attr('font-weight', cur ? 700 : 500).text(d.n);
    svg.append('rect').attr('x', xs(25)).attr('y', y).attr('width', Math.max(2, xs(e.ts) - xs(25))).attr('height', 18).attr('rx', 4).attr('fill', c).attr('fill-opacity', cur ? 0.9 : 0.55).attr('stroke', cur ? css('--ink') : 'none').attr('stroke-width', 1.5);
    svg.append('text').attr('class', 'halo').attr('x', xs(e.ts) + 6).attr('y', y + 13).attr('font-size', 12.5).attr('font-weight', 700).text(`${nl(e.ts)} °C`);
    if (e.two && e.bepalend === 'slaapkamers') svg.append('line').attr('x1', xs(e.tsB)).attr('x2', xs(e.tsB)).attr('y1', y - 3).attr('y2', y + 21).attr('stroke', css('--ink')).attr('stroke-width', 2);
    d.sub.forEach((t, j) => svg.append('text').attr('x', xs(25)).attr('y', y + 33 + 14 * j).attr('font-size', 11.5).style('fill', css(/vloer/.test(t) ? '--warn' : '--muted')).text(t));
  });
  styleAxis(svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(xs).ticks(6).tickFormat(d => `${d} °C`)));
  axTitle(svg, 'Aanvoertemperatuur bij −10 °C buiten', (m.l + W - m.r) / 2, H - 6);
  mount(el, svg);
  const vb = list.find(d => d.a === 'vvbeneden'), vv = list.find(d => d.a === 'vv');
  $('#afg-n').textContent = `Voor deze woning met de huidige isolatie. Het streepje in een balk is wat de woonkamer alleen nodig heeft; is de balk langer, dan bepalen de slaapkamers de temperatuur.`
    + (vb && vb.em.two ? ` Vloerverwarming beneden: ${nl(vb.em.tsB)} °C is genoeg voor de woonkamer; met de oude radiatoren boven worden de slaapkamers dan ${nl(vb.em.tuB)} °C. Met vloerverwarming overal is ${nl(vv.em.ts)} °C nodig.` : '')
    + ` Vloerverwarming geeft hooguit ongeveer 100 W per m² (vloer niet warmer dan 29 °C); is dat te weinig, dan staat erbij onder welke buitentemperatuur de woonkamer geen 20 °C meer haalt.`;
}

function drawZones(L) {
  const el = $('#c-zone'), { cfg, P } = L, em = P.em;
  if (!em.two) { el.innerHTML = '<p class="empty">Deze woning ligt op één verdieping: er is één temperatuurzone. Bij eengezinswoningen en maisonnettes rekent het model met een woonzone beneden en slaapkamers boven.</p>'; $('#zone-n').textContent = ''; return; }
  const W = Math.max(el.clientWidth, 420), H = 320, m = { l: 56, r: 20, t: 22, b: 48 };
  const cv = em.curve;
  const ymin = Math.max(0, Math.floor(Math.min(d3.min(cv, d => d[1]), em.TU) - 1)), ymax = 23;
  const xs = d3.scaleLinear().domain([30, 75]).range([m.l, W - m.r]);
  const ys = d3.scaleLinear().domain([ymin, ymax]).range([H - m.b, m.t]);
  const svg = newSvg(W, H, 'Slaapkamertemperatuur bij −10 °C tegen de aanvoertemperatuur');
  hGrid(svg, ys, m.l, W - m.r, 6);
  svg.append('rect').attr('x', m.l).attr('width', W - m.l - m.r).attr('y', ys(20)).attr('height', ys(16) - ys(20)).attr('fill', css('--good-soft'));
  svg.append('text').attr('x', W - m.r - 6).attr('y', ys(20) + 14).attr('text-anchor', 'end').attr('font-size', 11).style('fill', css('--good')).text('gangbaar 16–20 °C');
  svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', ys(em.TU)).attr('y2', ys(em.TU)).attr('stroke', css('--ink')).attr('stroke-dasharray', '5 4');
  svg.append('text').attr('x', m.l + 6).attr('y', ys(em.TU) - 6).attr('font-size', 11.5).attr('font-weight', 600).text(`jouw minimum ${nl(em.TU)} °C`);
  svg.append('path').datum(cv).attr('fill', 'none').attr('stroke', css('--c-in2')).attr('stroke-width', 2.8).attr('d', d3.line().x(d => xs(d[0])).y(d => ys(Math.min(d[1], ymax))).curve(d3.curveMonotoneX));
  svg.append('line').attr('x1', xs(em.tsB)).attr('x2', xs(em.tsB)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', css('--c-heat')).attr('stroke-dasharray', '3 3');
  svg.append('text').attr('x', xs(em.tsB) + 5).attr('y', m.t + 10).attr('font-size', 11.5).style('fill', css('--muted')).text(`woonkamer: ${nl(em.tsB)} °C`);
  svg.append('circle').attr('cx', xs(em.tsB)).attr('cy', ys(Math.min(em.tuB, ymax))).attr('r', 6).attr('fill', css('--c-heat')).attr('stroke', css('--paper')).attr('stroke-width', 2);
  svg.append('text').attr('x', xs(em.tsB) + 9).attr('y', ys(Math.min(em.tuB, ymax)) + 17).attr('font-size', 12).attr('font-weight', 600).text(`slaapkamers ${nl(em.tuB, 1)} °C`);
  if (em.bepalend === 'slaapkamers') {
    svg.append('circle').attr('cx', xs(em.ts)).attr('cy', ys(em.TU)).attr('r', 6).attr('fill', css('--c-in2')).attr('stroke', css('--paper')).attr('stroke-width', 2);
    svg.append('text').attr('x', xs(em.ts) + 9).attr('y', ys(em.TU) + 17).attr('font-size', 12).attr('font-weight', 600).text(`nodig: ${nl(em.ts)} °C`);
  }
  styleAxis(svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(xs).ticks(9).tickFormat(d => `${d} °C`)));
  styleAxis(svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(ys).ticks(6).tickFormat(d => `${d} °C`)));
  axTitle(svg, 'Aanvoertemperatuur', (m.l + W - m.r) / 2, H - 8);
  axTitle(svg, 'Slaapkamers bij −10 °C', 14, (m.t + H - m.b) / 2, true);
  mount(el, svg);
  $('#zone-n').textContent = `Woonkamer 20 °C, buiten −10 °C. De slaapkamers krijgen warmte van beneden via de tussenvloer en het trapgat, samen ongeveer ${nl(em.Hc)} W per graad verschil. De lijn laat zien hoe warm de slaapkamers worden bij elke aanvoertemperatuur, met de ${M.AFGIFTE[cfg.afgifte].naam.toLowerCase()}. `
    + (em.bepalend === 'slaapkamers' ? `Voor de woonkamer is ${nl(em.tsB)} °C genoeg; om de slaapkamers minimaal ${nl(em.TU)} °C te geven is ${nl(em.ts)} °C nodig. Accepteer je koelere slaapkamers op de koudste dagen, dan kan de aanvoer omlaag.` : `De woonkamer bepaalt de aanvoertemperatuur; de slaapkamers halen dan ${nl(Math.min(em.tuB, 22))} °C.`);
}

function drawStook(L) {
  const el = $('#c-stook'), { cfg, P, R } = L, sys = cfg.system;
  const W = Math.max(el.clientWidth, 560), H = 320, m = { l: 62, r: 62, t: 22, b: 50 };
  const fit = demandFit(R), T = d3.range(-15, 18.01, 0.5);
  const rows = T.map(te => Object.assign({ te }, hpAt(L, te, fit(te)))).filter(r => r.q > 0.03);
  rows.forEach(r => { if (r.cop == null) r.cop = r.copAir; });
  const tmax = sys === 'hybride' ? 55 : M.HP_TMAX;
  const xs = d3.scaleLinear().domain([-15, 18]).range([m.l, W - m.r]);
  const ys = d3.scaleLinear().domain([20, Math.max(70, d3.max(rows, r => r.ts) + 4)]).nice().range([H - m.b, m.t]);
  const yc = d3.scaleLinear().domain([0, 7]).range([H - m.b, m.t]);
  const svg = newSvg(W, H, 'Benodigde aanvoertemperatuur en rendement van de warmtepomp per buitentemperatuur');
  hGrid(svg, ys, m.l, W - m.r, 6);
  if (sys !== 'cv') {
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', ys(tmax)).attr('y2', ys(tmax)).attr('stroke', css('--muted')).attr('stroke-dasharray', '5 4');
    svg.append('text').attr('class', 'halo').attr('x', W - m.r - 6).attr('y', ys(tmax) - 6).attr('text-anchor', 'end').attr('font-size', 11.5).style('fill', css('--muted')).text(`max. ${nl(tmax)} °C uit de warmtepomp${sys === 'hybride' ? ' (hybride)' : ''}`);
  }
  svg.append('path').datum(rows).attr('fill', 'none').attr('stroke', css('--c-heat')).attr('stroke-width', 2.8).attr('d', d3.line().x(r => xs(r.te)).y(r => ys(r.ts)));
  svg.append('path').datum(rows).attr('fill', 'none').attr('stroke', css('--c-hp')).attr('stroke-width', 2.2).attr('stroke-dasharray', sys === 'cv' ? '2 3' : null).attr('d', d3.line().x(r => xs(r.te)).y(r => yc(r.cop)));
  const emts = P.em.ts;
  if (emts <= ys.domain()[1]) {
    svg.append('circle').attr('cx', xs(-10)).attr('cy', ys(emts)).attr('r', 5.5).attr('fill', css('--paper')).attr('stroke', css('--c-heat')).attr('stroke-width', 2.5);
    svg.append('text').attr('class', 'halo').attr('x', xs(-10) + 9).attr('y', ys(emts) - 8).attr('font-size', 11.5).attr('font-weight', 600).text(`ontwerppunt: ${nl(emts)} °C`);
  }
  const r0 = rows[0];
  if (r0) {
    svg.append('text').attr('x', xs(r0.te) + 4).attr('y', ys(r0.ts) - 8).attr('font-size', 12).attr('font-weight', 600).style('fill', css('--c-heat')).text(`aanvoer ${nl(r0.ts)} °C`);
    svg.append('text').attr('x', xs(r0.te) + 4).attr('y', yc(r0.cop) + 16).attr('font-size', 12).attr('font-weight', 600).style('fill', css('--c-hp')).text(`COP ${nl(r0.cop, 1)}`);
  }
  styleAxis(svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(xs).ticks(12).tickFormat(d => `${d} °C`)));
  styleAxis(svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(ys).ticks(6).tickFormat(d => `${d} °C`)));
  const ar = svg.append('g').attr('transform', `translate(${W - m.r},0)`).call(d3.axisRight(yc).ticks(7)); styleAxis(ar); ar.selectAll('text').style('fill', css('--c-hp'));
  axTitle(svg, 'Buitentemperatuur (°C, daggemiddeld)', (m.l + W - m.r) / 2, H - 8);
  axTitle(svg, 'Aanvoertemperatuur', 16, (m.t + H - m.b) / 2, true);
  axTitle(svg, 'Rendement (COP)', W - 14, (m.t + H - m.b) / 2, true).style('fill', css('--c-hp'));
  mount(el, svg);
  $('#stook-lg').innerHTML = `<span><i style="--c:var(--c-heat);height:3px"></i>Benodigde aanvoertemperatuur (stooklijn)</span><span><i style="--c:var(--c-hp);height:3px"></i>${sys === 'cv' ? 'Rendement als hier een lucht/water-warmtepomp stond' : 'Rendement van de warmtepomp (COP)'}</span>`;
  $('#stook-n').textContent = `De stooklijn volgt de gemiddelde warmtevraag per dag: bij zachter weer is minder vermogen nodig, dus kan het water koeler. Het open rondje is het ontwerppunt: ${nl(P.em.ts)} °C bij −10 °C zonder hulp van zon en apparaten, de waarde in het overzicht. Hoe lager de aanvoertemperatuur en hoe zachter het weer, hoe hoger het rendement van een warmtepomp. Het rendement is inclusief ontdooien en systeemverliezen; het seizoensgemiddelde (SPF) ${R.spf ? `is hier ${nl(R.spf, 1)}` : 'staat bij Overzicht zodra je een warmtepomp kiest'}.`;
}

// ---- doorsnede
function drawHouse(L) {
  const el = $('#c-huis'), { cfg, P } = L, dw = P.dw, em = P.em;
  const te = UI.secTe, lp = M.designParts(cfg, dw, te, 4.5);
  const tot = M.sumObj(lp), ts = M.stooklijn(em, tot / P.Pd);
  const W = 760, H = 470, ink = css('--ink'), muted = css('--muted'), line = css('--line'), paper = css('--bg'), heat = css('--c-heat'), air = css('--c-air');
  const maxW = Math.max(...Object.values(lp).map(Math.abs), 400);
  const swd = w => 3 + 20 * Math.abs(w) / maxW;
  const s = [];
  const arrow = (x1, y1, x2, y2, w, lab, lx, ly, anchor = 'start') => {
    if (!(w > 0)) return;
    const t = swd(w), hw = t / 2 + 5 + t * 0.35, hl = 12 + t * 0.5, Lg = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / Lg, uy = (y2 - y1) / Lg, px = -uy, py = ux;
    const bx = x2 - ux * hl, by = y2 - uy * hl, Pt = (a, b) => `${a.toFixed(1)},${b.toFixed(1)}`;
    const pts = [Pt(x1 + px * t / 2, y1 + py * t / 2), Pt(bx + px * t / 2, by + py * t / 2), Pt(bx + px * hw, by + py * hw), Pt(x2, y2), Pt(bx - px * hw, by - py * hw), Pt(bx - px * t / 2, by - py * t / 2), Pt(x1 - px * t / 2, y1 - py * t / 2)];
    s.push(`<polygon points="${pts.join(' ')}" fill="${heat}" opacity="0.82"/>`);
    s.push(`<text x="${lx}" y="${ly}" text-anchor="${anchor}" font-size="13" font-weight="500">${lab}</text><text x="${lx}" y="${ly + 16}" text-anchor="${anchor}" font-size="13" font-weight="600" style="font-variant-numeric:tabular-nums">${nl(Math.round(w))} W</text>`);
  };
  const radiator = (x, y) => { for (let k = 0; k < 6; k++) s.push(`<rect x="${x + k * 6}" y="${y}" width="4" height="22" rx="2" fill="${heat}" opacity="0.7"/>`); };
  const eg = !isMg(cfg);
  s.push(`<rect x="0" y="372" width="${W}" height="98" fill="${line}" opacity="0.55"/>`);
  if (eg) {
    s.push(`<rect x="200" y="372" width="360" height="40" fill="${paper}" stroke="${muted}" stroke-dasharray="4 3"/><text x="455" y="397" text-anchor="middle" font-size="12" fill="${muted}">kruipruimte ≈ ${nl(0.4 * te + 7.5)} °C</text>`);
    s.push(`<path d="M200 372 V150 H560 V372" fill="${paper}" stroke="${muted}" stroke-width="2"/><line x1="200" y1="262" x2="560" y2="262" stroke="${ink}" stroke-width="1.5"/><path d="M186 152 L380 40 L574 152 Z" fill="${paper}" stroke="${muted}" stroke-width="2" stroke-linejoin="round"/>`);
    const buren = { vrijstaand: '', twee1kap: 'buren aan één zijde', hoek: 'buren aan één zijde', tussen: 'buren aan beide zijden' }[cfg.type];
    if (buren) s.push(`<line x1="560" y1="150" x2="560" y2="372" stroke="${ink}" stroke-width="5" opacity="0.35"/><text x="568" y="166" font-size="10.5" fill="${muted}">${buren}</text>`);
    s.push(`<rect x="215" y="295" width="40" height="46" fill="${air}" opacity="0.25" stroke="${ink}"/><rect x="215" y="185" width="40" height="44" fill="${air}" opacity="0.25" stroke="${ink}"/><rect x="470" y="300" width="30" height="72" fill="none" stroke="${ink}"/>`);
    radiator(300, 340); radiator(300, 232);
    s.push(`<text x="400" y="318" text-anchor="middle" font-size="15" font-weight="600">woonkamer 20 °C</text><text x="400" y="336" text-anchor="middle" font-size="12" fill="${muted}">aanvoer ${nl(ts)} °C</text>`);
    s.push(`<text x="400" y="206" text-anchor="middle" font-size="14" font-weight="600">slaapkamers ${nl(em.TU)} °C</text><text x="400" y="223" text-anchor="middle" font-size="11.5" fill="${muted}">+ warmte van beneden</text>`);
    s.push(`<text x="20" y="100" font-size="14" font-weight="600">buiten ${nl(te)} °C</text><text x="20" y="118" font-size="12" fill="${muted}">${M.TYPES[cfg.type].naam.toLowerCase()}, ${M.PERIOD_LABEL[cfg.period]}</text>`);
    arrow(214, 318, 128, 318, lp.ramen, 'Ramen', 118, 314, 'end');
    arrow(200, 205, 118, 205, lp.gevel, 'Gevels', 108, 201, 'end');
    arrow(500, 336, 618, 336, lp.deur, 'Deuren', 628, 332);
    arrow(290, 96, 236, 46, lp.dak, 'Dak', 222, 40, 'end');
    arrow(300, 372, 300, 452, lp.vloer, 'Vloer', 318, 440);
    arrow(470, 96, 548, 40, lp.vent, 'Ventilatie en kieren', 562, 36);
    arrow(562, 232, 640, 232, lp.kb, 'Koudebruggen', 650, 228);
  } else {
    const pos = cfg.positie, rows = 4, y0 = 92, fh = 70, bx = 180, bw = 400;
    const my = pos === 'boven' ? 0 : pos === 'onder' ? rows - 1 : 1;
    const lev = M.TYPES[cfg.type].lagen;
    for (let r = 0; r < rows; r++) { const y = y0 + r * fh; s.push(`<rect x="${bx}" y="${y}" width="${bw}" height="${fh}" fill="${paper}" stroke="${muted}" stroke-width="1.5"/>`); }
    const hy = y0 + Math.min(my, rows - lev) * fh, hh = fh * lev;
    s.push(`<rect x="${bx + 2}" y="${hy + 2}" width="${bw - 4}" height="${hh - 4}" fill="${css('--accent-soft')}" stroke="${css('--accent')}" stroke-width="2"/>`);
    s.push(`<text x="${bx + bw / 2}" y="${hy + hh / 2 - 4}" text-anchor="middle" font-size="15" font-weight="600">20 °C</text><text x="${bx + bw / 2}" y="${hy + hh / 2 + 14}" text-anchor="middle" font-size="12" fill="${muted}">aanvoer ${nl(ts)} °C</text>`);
    s.push(`<rect x="${bx + 14}" y="${hy + 18}" width="40" height="34" fill="${air}" opacity="0.25" stroke="${ink}"/>`);
    radiator(bx + 80, hy + hh - 28);
    s.push(`<text x="${bx + bw + 8}" y="${y0 + 14}" font-size="10.5" fill="${muted}">${cfg.type === 'galerij' ? 'galerij' : cfg.type === 'portiek' ? 'trappenhuis' : 'galerij/trap'}</text>`);
    s.push(`<text x="20" y="70" font-size="14" font-weight="600">buiten ${nl(te)} °C</text><text x="20" y="88" font-size="12" fill="${muted}">${M.TYPES[cfg.type].naam.toLowerCase()}, ${M.PERIOD_LABEL[cfg.period]}</text>`);
    const yc = hy + hh / 2;
    arrow(bx, yc + 10, bx - 86, yc + 10, lp.ramen, 'Ramen', bx - 96, yc + 6, 'end');
    arrow(bx, yc - 22, bx - 86, yc - 50, lp.gevel, 'Gevels', bx - 96, yc - 58, 'end');
    arrow(bx + bw, yc + 16, bx + bw + 86, yc + 16, (lp.deur || 0) + (lp.binnen || 0), cfg.type === 'galerij' ? 'Voordeur en wand' : 'Deur en trappenhuis', bx + bw + 96, yc + 12);
    if (lp.dak) arrow(bx + bw / 2 - 60, hy, bx + bw / 2 - 60, hy - 60, lp.dak, 'Dak', bx + bw / 2 - 48, hy - 50);
    if (lp.vloer) arrow(bx + bw / 2 - 60, hy + hh, bx + bw / 2 - 60, hy + hh + 60, lp.vloer, 'Vloer', bx + bw / 2 - 48, hy + hh + 50);
    arrow(bx + bw - 60, yc - 20, bx + bw + 40, yc - 70, lp.vent, 'Ventilatie en kieren', bx + bw + 50, yc - 80);
    arrow(bx + bw / 2 + 60, hy + hh - 10, bx + bw / 2 + 140, hy + hh + 50, lp.kb, 'Koudebruggen', bx + bw / 2 + 150, hy + hh + 50);
  }
  s.push(`<text x="${W - 10}" y="${H - 10}" text-anchor="end" font-size="12" fill="${muted}">totaal ${nl(Math.round(tot))} W (rekenwaarde)</text>`);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;min-width:500px" role="img" aria-label="Doorsnede met warmteverlies per bouwdeel">${s.join('')}</svg>`;
}

// ---- warmtestromen (Sankey, jaar)
function drawSankey(L) {
  const el = $('#c-sankey'), { cfg, R } = L;
  const W = Math.max(el.clientWidth, 600), Hh = 470, ml = W < 760 ? 170 : 200, mr = W < 760 ? 170 : 200;
  const col = { air: css('--c-air'), el: css('--c-el'), heat: css('--c-heat'), sun: css('--c-sun'), people: css('--c-people'), loss: css('--c-loss'), gas: css('--c-gas'), elem: css('--c-elem') };
  const N = [], idx = {}, Lk = [];
  const add = (id, name, color) => { idx[id] = N.length; N.push({ id, name, color }); };
  const link = (a, b, v, c) => { if (v > 5) Lk.push({ source: idx[a], target: idx[b], value: v, color: c }); };
  const sys = cfg.system;
  const boilerQ = sys === 'cv' ? R.qSH : sys === 'hybride' ? R.qBoiler : 0;
  if (R.qHP > 5) { add('amb', sys === 'ae_bodem' ? 'Bodem' : 'Buitenlucht', col.air); add('ehp', 'Stroom warmtepomp', col.el); add('hp', 'Warmtepomp', col.heat); }
  if (R.eBackup > 5) add('elem', 'Elektrisch element', col.elem);
  if (boilerQ > 5) add('gas', 'Cv-ketel (gas)', col.gas);
  add('int', 'Bewoners en apparaten', col.people); add('sol', 'Zon door ramen', col.sun);
  add('huis', 'Woning', col.heat);
  const order = ['ramen', 'vent', 'gevel', 'dak', 'vloer', 'deur', 'binnen', 'kb'];
  order.forEach(k => { if (R.loss[k] > 5) add(k, LNAME[k], col.loss); });
  if (R.qHP > 5) { link('amb', 'hp', R.qHP - R.eHP, col.air); link('ehp', 'hp', R.eHP, col.el); link('hp', 'huis', R.qHP, col.heat); }
  if (R.eBackup > 5) link('elem', 'huis', R.eBackup, col.elem);
  if (boilerQ > 5) link('gas', 'huis', boilerQ, col.gas);
  link('int', 'huis', R.gainsUsedInt, col.people); link('sol', 'huis', R.gainsUsedSol, col.sun);
  order.forEach(k => { if (R.loss[k] > 5) link('huis', k, R.loss[k], col.heat); });
  const sk = d3.sankey().nodeWidth(10).nodePadding(20).nodeAlign(d3.sankeyJustify).extent([[ml, 18], [W - mr, Hh - 12]]).nodeSort(null);
  const g = sk({ nodes: N.map(n => Object.assign({}, n)), links: Lk.map(l => Object.assign({}, l)) });
  const svg = newSvg(W, Hh, 'Warmtestromen van de woning per jaar');
  svg.append('g').attr('fill', 'none').selectAll('path').data(g.links).join('path').attr('d', d3.sankeyLinkHorizontal()).attr('stroke', d => d.color).attr('stroke-opacity', 0.55).attr('stroke-width', d => Math.max(1.5, d.width)).append('title').text(d => `${d.source.name} → ${d.target.name}: ${nl(d.value)} kWh`);
  const nd = svg.append('g').selectAll('g').data(g.nodes).join('g');
  nd.append('rect').attr('x', d => d.x0).attr('y', d => d.y0).attr('width', d => d.x1 - d.x0).attr('height', d => Math.max(2, d.y1 - d.y0)).attr('rx', 3).attr('fill', d => d.color);
  const mid = d => d.sourceLinks.length && d.targetLinks.length;
  const tx = d => d.x0 < W / 2 ? (mid(d) ? d.x1 + 6 : d.x0 - 8) : d.x1 + 8;
  const ta = d => d.x0 < W / 2 && !mid(d) ? 'end' : 'start';
  nd.append('text').attr('x', tx).attr('y', d => (d.y0 + d.y1) / 2).attr('dy', '-0.15em').attr('text-anchor', ta).attr('font-size', 13).attr('font-weight', 500).text(d => d.name);
  nd.append('text').attr('x', tx).attr('y', d => (d.y0 + d.y1) / 2).attr('dy', '1.05em').attr('text-anchor', ta).attr('font-size', 12.5).attr('font-weight', 600).style('font-variant-numeric', 'tabular-nums').text(d => nl(d.value));
  mount(el, svg);
}
