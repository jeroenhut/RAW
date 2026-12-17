
// ---------------- energierekening ----------------
function renderRekening(L) { drawCosts(L); renderBattery(L); }
const COSTK = [['stroom', 'Stroom', '--c-el'], ['gas', 'Gas', '--c-gas'], ['net', 'Netbeheer', '--c-loss'], ['vast', 'Vaste leveringskosten', '--c-base'], ['terug', 'Teruglevering', '--c-sun'], ['korting', 'Vermindering energiebelasting', '--c-people']];
function drawCosts(L) {
  const el = $('#c-cost'), { K, K0, R, scen, U, Knb } = L;
  const rows = [
    { lab: UI.pin ? 'Vastgezet, vast contract' : 'Gemiddeld met cv-ketel, vast', d: K0.vast },
    ...(Knb ? [{ lab: 'Jouw keuze zonder batterij, vast', d: Knb.vast }] : []),
    { lab: 'Jouw keuze, vast contract', d: K.vast, b: true },
    { lab: 'Jouw keuze, dynamisch', d: K.dyn, b: true }
  ];
  const W = Math.max(el.clientWidth, 520), bh = 30, gap = 26, m = { l: 214, r: 92, t: 8, b: 28 }, H = m.t + m.b + rows.length * (bh + gap) - gap;
  const minv = d3.min(rows, r => (r.d.terug || 0) + (r.d.korting || 0)), maxv = d3.max(rows, r => COSTK.filter(k => r.d[k[0]] > 0).reduce((a, k) => a + r.d[k[0]], 0));
  const xs = d3.scaleLinear().domain([Math.min(minv, 0) * 1.05, maxv * 1.05]).nice().range([m.l, W - m.r]);
  const svg = newSvg(W, H, 'Opbouw van de energierekening');
  svg.append('g').selectAll('line').data(xs.ticks(6)).join('line').attr('x1', d => xs(d)).attr('x2', d => xs(d)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', css('--line'));
  rows.forEach((r, i) => {
    const y = m.t + i * (bh + gap);
    let pos = 0, neg = 0;
    COSTK.forEach(([k, n, c]) => { const v = r.d[k] || 0; if (Math.abs(v) < 0.5) return; let x0, x1; if (v >= 0) { x0 = pos; x1 = pos + v; pos = x1; } else { x1 = neg; x0 = neg + v; neg = x0; }
      svg.append('rect').attr('x', xs(x0)).attr('y', y).attr('width', Math.max(0.5, xs(x1) - xs(x0))).attr('height', bh).attr('rx', 3).attr('fill', css(c)).append('title').text(`${n}: ${eur(v)}`); });
    svg.append('text').attr('x', m.l - 10).attr('y', y + bh / 2 + 4).attr('text-anchor', 'end').attr('font-size', 12.5).attr('font-weight', r.b ? 600 : 500).text(r.lab);
    svg.append('text').attr('x', xs(pos) + 6).attr('y', y + bh / 2 + 4).attr('font-size', 13).attr('font-weight', 700).style('font-variant-numeric', 'tabular-nums').text(eur(r.d.totaal));
  });
  svg.append('line').attr('x1', xs(0)).attr('x2', xs(0)).attr('y1', m.t - 4).attr('y2', H - m.b + 4).attr('stroke', css('--ink')).attr('stroke-width', 1);
  styleAxis(svg.append('g').attr('transform', `translate(0,${H - m.b + 4})`).call(d3.axisBottom(xs).ticks(6).tickFormat(d => eur(d))), true);
  mount(el, svg);
  $('#cost-lg').innerHTML = COSTK.map(([k, n, c]) => `<span><i style="--c:var(${c})"></i>${n}</span>`).join('');
  const kv = [
    ['Stroom vast contract', `€ ${nl(scen.elVast, 3)} per kWh`],
    ['Stroom dynamisch, jouw gemiddelde', `€ ${nl(K.gemStroomDyn, 3)} per kWh`],
    ['Teruglevering vast / dynamisch', `€ ${nl(K.terugVast, 3)} / € ${nl(K.terugDyn, 3)} per kWh`],
    ['Gas vast / dynamisch', `€ ${nl(scen.gasVast, 2)} / € ${nl(K.gasPrijsDyn, 2)} per m³`]
  ];
  if (U) kv.push(['Bandbreedte (gedrag en woning)', `${eur(U.bill.lo)} – ${eur(U.bill.hi)} per jaar`], ['Koud jaar / zacht jaar', `${eur(U.bill.cold)} / ${eur(U.bill.warm)}`]);
  $('#cost-kv').innerHTML = kv.map(([a, b]) => `<span>${a}</span><b>${b}</b>`).join('');
  const dif = K.dyn.totaal - K.vast.totaal;
  $('#cost-n').textContent = `Vanaf 2027 bestaat salderen niet meer: teruggeleverde stroom levert bij een vast contract minimaal de helft van het kale tarief op, min terugleverkosten. Bij een dynamisch contract volgt alles de uurprijs; ${R.pv > 1 ? 'zonnestroom levert dan vooral op als je hem zelf gebruikt, want midden op de dag is de beursprijs laag. ' : ''}Dynamisch is hier ${dif < 0 ? eur(-dif) + ' goedkoper' : eur(dif) + ' duurder'} dan vast${C.slim || C.evMode === 'slim' || (C.batKwh > 0 && C.batMode === 'dyn') ? ', inclusief slim laden en sturen' : '; met slim laden en sturen op de uurprijs kan dat beter'}. Netbeheer: Enexis 2027 (tariefvoorstel), aansluiting tot 3×25A en G4/G6.`;
}
function drawSelf(L) {
  const el = $('#c-self'), { R, Rnb } = L, bat = !!Rnb;
  const kp = [['Zelfvoorzienend over het jaar', pct(Math.max(0, R.selfSuff)), bat ? `zonder batterij ${pct(Math.max(0, Rnb.selfSuff))}` : 'deel van je verbruik uit eigen opwek'],
    ['Eigen gebruik zonnestroom', R.pv > 1 ? pct(R.selfCons) : '—', R.pv > 1 ? `${nl(R.pv)} kWh opgewekt` : 'geen zonnepanelen'],
    ['Van het net', nl(R.imp) + ' kWh', bat ? `zonder batterij ${nl(Rnb.imp)} kWh` : `verbruik ${nl(R.cons)} kWh`],
    ['Teruggeleverd', nl(R.exp) + ' kWh', bat ? `zonder batterij ${nl(Rnb.exp)} kWh` : '']];
  $('#self-kpi').innerHTML = kp.map(([k, v, s]) => `<div class="kpi"><span class="k">${k}</span><span class="v">${v}</span><span class="s">${s}</span></div>`).join('');
  if (R.pv < 1 && !bat) { el.innerHTML = '<p class="empty">Zonder zonnepanelen of batterij komt alle stroom van het net. Zet zonnepanelen aan in het linkerpaneel om de zelfvoorziening per maand te zien.</p>'; $('#self-lg').innerHTML = ''; $('#self-n').textContent = ''; return; }
  const W = Math.max(el.clientWidth, 520), H = 290, m = { l: 52, r: 14, t: 18, b: 40 };
  const xs = d3.scaleBand().domain(d3.range(12)).range([m.l, W - m.r]).padding(0.22);
  const ys = d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t]);
  const svg = newSvg(W, H, 'Zelfvoorziening per maand');
  hGrid(svg, ys, m.l, W - m.r, 5);
  const series = bat ? [['zonder', Rnb, '--c-sun', 0.5], ['met', R, '--c-bat', 0.95]] : [['met', R, '--c-sun', 0.9]];
  const sb = d3.scaleBand().domain(series.map(s => s[0])).range([0, xs.bandwidth()]).padding(0.08);
  series.forEach(([id, RR, c, op]) => {
    svg.append('g').selectAll('rect').data(RR.monthly).join('rect').attr('x', (d, i) => xs(i) + sb(id)).attr('width', sb.bandwidth()).attr('y', d => ys(Math.max(0, d.self))).attr('height', d => ys(0) - ys(Math.max(0, d.self))).attr('rx', 3).attr('fill', css(c)).attr('fill-opacity', op)
      .append('title').text((d, i) => `${MON[i]} ${id === 'met' && bat ? 'met batterij' : id === 'zonder' ? 'zonder batterij' : ''}: ${pct(Math.max(0, d.self))}`);
  });
  if (bat) svg.append('g').selectAll('text').data(R.monthly).join('text').attr('x', (d, i) => xs(i) + sb('met') + sb.bandwidth() / 2).attr('y', d => ys(Math.max(0, d.self)) - 4).attr('text-anchor', 'middle').attr('font-size', 10.5).attr('font-weight', 600).text(d => nl(100 * Math.max(0, d.self)));
  else svg.append('g').selectAll('text').data(R.monthly).join('text').attr('x', (d, i) => xs(i) + xs.bandwidth() / 2).attr('y', d => ys(Math.max(0, d.self)) - 4).attr('text-anchor', 'middle').attr('font-size', 10.5).attr('font-weight', 600).text(d => nl(100 * Math.max(0, d.self)));
  styleAxis(svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(xs).tickFormat(i => MON[i])));
  styleAxis(svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(ys).ticks(5).tickFormat(d => nl(100 * d) + '%')));
  mount(el, svg);
  $('#self-lg').innerHTML = bat ? `<span><i style="--c:var(--c-sun)"></i>Zonder batterij</span><span><i style="--c:var(--c-bat)"></i>Met batterij (${nl(C.batKwh)} kWh)</span>` : `<span><i style="--c:var(--c-sun)"></i>Zelfvoorzienend</span>`;
  const win = (R.monthly[0].self + R.monthly[1].self + R.monthly[11].self) / 3, sum = (R.monthly[5].self + R.monthly[6].self) / 2;
  $('#self-n').textContent = `Zelfvoorzienend: welk deel van het stroomverbruik in die maand niet van het net komt. In de zomer ${pct(Math.max(0, sum))}, in de winter ${pct(Math.max(0, win))}: dan schijnt de zon weinig en draait de warmtepomp het meest.${bat ? ' Een batterij schuift zonnestroom van de middag naar de avond en nacht, maar niet van de zomer naar de winter.' : ''}${bat && C.batMode === 'dyn' ? ' In de stand slim handelen laadt de batterij ook van het net; dat telt hier als afname.' : ''}`;
}
const payback = (inv, s) => s <= 1 ? 'verdient zich niet terug' : inv / s > 30 ? 'meer dan 30 jaar' : nl(inv / s, inv / s < 10 ? 1 : 0) + ' jaar';
const BATNAME = { nom: 'Nul-op-de-meter', dyn: 'Slim handelen', piek: 'Netbewust' };
function renderBattery(L) {
  const box = $('#bat-body'), { cfg, R, Rnb, K, Knb } = L;
  if (!(cfg.batKwh > 0)) {
    $('#bat-u').textContent = '';
    box.innerHTML = `<p class="empty">Er is geen thuisbatterij ingesteld. Zet hem aan bij <b>5 Thuisbatterij</b> in het linkerpaneel voor de opbrengst, de terugverdientijd en een vergelijking van de standen.${cfg.panelen ? '' : ' Zonder zonnepanelen verdient een batterij alleen iets met een dynamisch contract, door te laden als stroom goedkoop is.'}</p>`;
    return;
  }
  const inv = cfg.batKwh * cfg.batPrijs, sv = Knb.vast.totaal - K.vast.totaal, sd = Knb.dyn.totaal - K.dyn.totaal;
  $('#bat-u').textContent = `${nl(cfg.batKwh)} kWh, ${nl(cfg.batKw, 1)} kW, stand ${BATNAME[cfg.batMode].toLowerCase()}`;
  const kp = [['Investering', eur(inv), `€ ${nl(cfg.batPrijs)} per kWh, inclusief installatie`],
    ['Besparing, vast contract', eur(sv) + ' /jaar', 'terugverdientijd ' + payback(inv, sv)],
    ['Besparing, dynamisch', eur(sd) + ' /jaar', 'terugverdientijd ' + payback(inv, sd)],
    ['Zelfvoorzienend', pct(Math.max(0, R.selfSuff)), `was ${pct(Math.max(0, Rnb.selfSuff))}`],
    ['Laadcycli per jaar', nl(R.cycles), `${nl(R.batDis)} kWh uit de batterij`],
    ['Hoogste uur afname', nl(R.peakImp, 1) + ' kW', `was ${nl(Rnb.peakImp, 1)} kW`]];
  let h = `<div class="kpis">${kp.map(([k, v, s]) => `<div class="kpi"><span class="k">${k}</span><span class="v">${v}</span><span class="s">${s}</span></div>`).join('')}</div>`;
  const modes = peek('modes' + L.ks);
  if (modes) {
    h += `<h2 class="subh" style="margin-top:8px">Welke stand past?</h2><div class="tblwrap"><table class="tbl"><thead><tr><th>Stand</th><th>Zelfvoorzienend</th><th>Besparing vast</th><th>Besparing dynamisch</th><th>Terugverdientijd (beste contract)</th><th>Hoogste uur afname</th><th>Hoogste uur teruglevering</th></tr></thead><tbody>`
      + modes.map(x => `<tr class="${x.md === cfg.batMode ? 'cur' : ''}"><td><b>${BATNAME[x.md]}</b><small>${x.md === 'nom' ? 'eigen zonnestroom zelf gebruiken' : x.md === 'dyn' ? 'laden in goedkope, ontladen in dure uren' : `begrenzing ${nl(cfg.batLimit, 1)} kW`}</small></td><td>${pct(Math.max(0, x.R.selfSuff))}</td><td>${eur(x.sv)}</td><td>${eur(x.sd)}</td><td>${payback(inv, Math.max(x.sv, x.sd))}</td><td>${nl(x.R.peakImp, 1)} kW</td><td>${nl(x.R.peakExp, 1)} kW</td></tr>`).join('')
      + `<tr><td>Zonder batterij</td><td>${pct(Math.max(0, Rnb.selfSuff))}</td><td>—</td><td>—</td><td>—</td><td>${nl(Rnb.peakImp, 1)} kW</td><td>${nl(Rnb.peakExp, 1)} kW</td></tr></tbody></table></div>`;
  } else h += '<p class="loading">Standen worden vergeleken…</p>';
  h += `<p class="note">Besparing per jaar ten opzichte van dezelfde woning zonder batterij, met de prijzen van 2027 en zonder salderen. Terugverdientijd = investering gedeeld door de besparing, zonder rente, prijsstijging of slijtage. Een thuisbatterij gaat ongeveer 10 tot 15 jaar mee; reken met een rendement van ongeveer 90% heen en terug. Nul-op-de-meter levert vooral op met een vast contract, slim handelen met een dynamisch contract. Slim handelen kan wel nieuwe pieken geven als veel batterijen tegelijk in de goedkope uren laden (zie Netimpact). De netbewuste stand vlakt juist de pieken af die het net in Drenthe het zwaarst belasten, maar levert de eigenaar het minst op.</p>`;
  box.innerHTML = h;
}

// ---------------- netimpact ----------------
function renderNet(L) { drawYear(L); drawDur(L); drawSelf(L); drawDhwZon(L); drawPeaks(L); drawDay(L); drawConn(L); drawComp(L); }
// warm water uit eigen zon: per sturing een lijn over het aantal panelen, met de 70%-lijn
const STUR_KLEUR = { comfort: '--muted', tijd: '--c-heat', zon: '--c-sun', prijs: '--c-hp' };
const STUR_STREEP = { comfort: '6 4', tijd: '2 3', zon: null, prijs: null };   // lijnsoort, zodat de lijnen ook zonder kleur te onderscheiden zijn
function drawDhwZon(L) {
  const { cfg, R } = L, panel = $('#dhwzon-panel');
  if (!isVat(cfg)) { panel.hidden = true; return; }
  panel.hidden = false;
  const st = cfg.boilerSturing || 'comfort', Z = cfg.panelen > 0 ? peek(ztKey(cfg)) : null;
  const alt = st === 'zon' ? 'prijs' : 'zon', n70 = Z ? Z.cross[st] : null, n70z = Z ? Z.cross[alt] : null;
  $('#dhwzon-kpi').innerHTML = [
    ['Nu uit eigen zon', R.pv > 1 ? pct(R.dhwZonDeel || 0) : '0%', `${M.BOILER_STURING[st].toLowerCase()}, ${cfg.panelen} panelen${cfg.batKwh > 0 ? ' en batterij' : ''}`],
    ['Stroom voor warm water', nl(R.eDHW) + ' kWh', `per jaar, met stilstandsverlies${cfg.tapwater !== 'eboiler' ? ' en legionellaprogramma' : ''}`],
    ['70% uit eigen zon', !Z ? (cfg.panelen > 0 ? '…' : '—') : n70 ? `≈ ${n70} panelen` : 'niet haalbaar', !Z ? (cfg.panelen > 0 ? 'wordt berekend' : 'zet zonnepanelen aan') : n70 ? 'met deze sturing' : 'met deze sturing, ook niet met 40 panelen'],
    [alt === 'zon' ? 'Met sturing op eigen zon' : 'Met sturing op de uurprijs', !Z ? '…' : n70z ? `≈ ${n70z} panelen` : 'niet haalbaar', alt === 'zon' ? 'voor 70%' : 'voor 70% (dynamisch contract)']
  ].map(([k, v, s2]) => `<div class="kpi"><span class="k">${k}</span><span class="v">${v}</span><span class="s">${s2}</span></div>`).join('');
  const el = $('#c-dhwzon');
  if (!Z) { el.innerHTML = cfg.panelen > 0 ? '<p class="loading">Bezig met doorrekenen…</p>' : '<p class="empty">Zet zonnepanelen aan om te zien hoeveel warm water uit eigen zonnestroom kan komen.</p>'; $('#dhwzon-lg').innerHTML = ''; $('#dhwzon-n').textContent = ''; return; }
  const W = Math.max(el.clientWidth, 520), H = 280, m = { l: 52, r: 18, t: 14, b: 42 };
  const xs = d3.scaleLinear().domain([0, 40]).range([m.l, W - m.r]), ys = d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t]);
  const svg = newSvg(W, H, 'Deel van de stroom voor warm water uit eigen zonnestroom, per aantal zonnepanelen en per sturing');
  hGrid(svg, ys, m.l, W - m.r, 5);
  svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', ys(0.7)).attr('y2', ys(0.7)).attr('stroke', css('--ink')).attr('stroke-dasharray', '5 4').attr('opacity', 0.6);
  svg.append('text').attr('x', m.l + 6).attr('y', ys(0.7) - 5).attr('font-size', 11).style('fill', css('--muted')).text('doel 70%');
  const line = d3.line().x(d => xs(d.n)).y(d => ys(d.deel)).curve(d3.curveMonotoneX);
  for (const k of Object.keys(M.BOILER_STURING)) {
    svg.append('path').attr('d', line(Z.curves[k])).attr('fill', 'none').attr('stroke', css(STUR_KLEUR[k])).attr('stroke-width', k === st ? 3 : 1.8).attr('opacity', k === st ? 1 : 0.75).attr('stroke-dasharray', STUR_STREEP[k]);
  }
  if (R.pv > 1) svg.append('circle').attr('cx', xs(Math.min(40, cfg.panelen))).attr('cy', ys(R.dhwZonDeel || 0)).attr('r', 5.5).attr('fill', css(STUR_KLEUR[st])).attr('stroke', css('--paper')).attr('stroke-width', 2).append('title').text(`Nu: ${pct(R.dhwZonDeel || 0)} bij ${cfg.panelen} panelen`);
  styleAxis(svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(xs).ticks(8)));
  styleAxis(svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(ys).ticks(5).tickFormat(d => nl(100 * d) + '%')));
  axTitle(svg, 'aantal zonnepanelen (430 Wp)', (m.l + W - m.r) / 2, H - 6);
  mount(el, svg);
  $('#dhwzon-lg').innerHTML = Object.entries(M.BOILER_STURING).map(([k, n]) => `<span><i style="--c:var(${STUR_KLEUR[k]})${k === st ? ';height:4px' : ''}"></i>${n}${k === st ? ' (gekozen)' : ''}</span>`).join('');
  $('#dhwzon-n').textContent = `Welk deel van de stroom voor warm water uit je eigen zonnepanelen komt${cfg.batKwh > 0 ? ' of uit de batterij, voor zover die met zonnestroom is geladen' : ''}. Per uur telt de zonnestroom naar rato mee voor alles wat dan aanstaat. Direct na gebruik bijwarmen gebeurt vooral ’s ochtends en ’s avonds; daarom blijft het aandeel dan laag, hoeveel panelen je ook neemt. Op eigen zonnestroom warmt de boiler overdag op en houdt een reserve voor de avond aan. In de winter is er te weinig zon: 100% haal je nooit. Ligging: ${M.PV_RICHTING[M.pvRichting(cfg)].toLowerCase()}. Gerekend met elke derde dag van het jaar; de stip is de volledige berekening.`;
}
// vaste kleuren, in licht en donker gelijk (zie HEAT_ZON e.v.): teruglevering 0–8 kW, wit = netneutraal (bijna nul),
// groen = afname tot wat de cv-woning in dat uur vraagt, rood = meer dan de cv-woning (licht tot +1 kW, donker vanaf +10 kW)
const HEAT_TERUG = 8, HEAT_BOVEN = [0, 1, 3, 10];
// Kleurenblind-vriendelijk (geel/oranje tegenover blauw, de as die ook bij rood-groenblindheid goed te zien is):
// teruglevering = zon: lichtgeel → oranje; netneutraal = wit; afname tot de cv-woning = lichtblauw → middenblauw;
// meer dan de cv-woning = duidelijk donkerder blauw → bijna zwart. De grens bij de cv-woning is een sprong in helderheid.
const HEAT_WIT = '#ffffff', HEAT_ZON = ['#fff1b8', '#f7b32b', '#c8510a'], HEAT_LAAG = ['#e4eef8', '#86afd9'], HEAT_HOOG = ['#3f6db3', '#27468f', '#16235e', '#07091f'];
function heatColors() {
  const blauwS = d3.scaleLinear().domain([0, 0.5, 1]).range(HEAT_ZON).interpolate(d3.interpolateRgb).clamp(true);
  const blauw = t => blauwS(Math.sqrt(clamp(t, 0, 1)));
  const tot = t => d3.interpolateRgb(HEAT_LAAG[0], HEAT_LAAG[1])(clamp(t, 0, 1));
  const boven = d3.scaleLinear().domain(HEAT_BOVEN).range(HEAT_HOOG).interpolate(d3.interpolateRgb).clamp(true);
  return { paper: HEAT_WIT, rood: HEAT_HOOG[1], groen: HEAT_LAAG[1], boven, blauw, tot, of: (v, r) => v < -M.NET_NUL ? blauw(-v / HEAT_TERUG) : v <= M.NET_NUL ? HEAT_WIT : v <= r + M.NET_NUL ? tot(v / Math.max(r, 0.05)) : boven(v - r) };   // binnen 0,05 kW van de cv-woning telt als gelijk
}
function drawYear(L) {
  const el = $('#c-year'), { R } = L, hv = R.hourly;
  if (!hv) { el.innerHTML = '<p class="loading">Bezig…</p>'; return; }
  const R0 = refFor(L.cfg), rv = R0.hourly;
  const KAL = M.kalender(M.profielVan(L.cfg));
  const W = Math.max(el.clientWidth, 620), m = { l: 50, r: 16, t: KAL ? 24 : 10, b: 92 }, ch = 9, ph = 24 * ch, H = m.t + ph + m.b, pw = W - m.l - m.r;
  const HC = heatColors();
  el.innerHTML = '';
  const box = document.createElement('div'); box.style.cssText = `position:relative;width:${W}px;height:${H}px`;
  const cv = document.createElement('canvas'); cv.width = 365; cv.height = 24; cv.style.cssText = `position:absolute;left:${m.l}px;top:${m.t}px;width:${pw}px;height:${ph}px;image-rendering:pixelated;image-rendering:crisp-edges;border-radius:4px`;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(365, 24);
  for (let d = 0; d < 365; d++) for (let h = 0; h < 24; h++) { const i0 = d * 24 + h, c = d3.rgb(HC.of(hv[i0], rv[i0])); const i = (h * 365 + d) * 4; img.data[i] = c.r; img.data[i + 1] = c.g; img.data[i + 2] = c.b; img.data[i + 3] = 255; }
  ctx.putImageData(img, 0, 0);
  box.appendChild(cv);
  const xs = d3.scaleLinear().domain([0, 365]).range([m.l, W - m.r]), ys = d3.scaleLinear().domain([0, 24]).range([m.t, m.t + ph]);
  const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Afname en teruglevering per uur over het hele jaar, vergeleken met dezelfde woning met cv-ketel').style('position', 'absolute').style('left', 0).style('top', 0);
  styleAxis(svg.append('g').attr('transform', `translate(0,${m.t + ph})`).call(d3.axisBottom(xs).tickValues(DSTART.map(d => d + 15)).tickFormat((d, i) => MON[i]).tickSize(0)), true);
  styleAxis(svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(ys).tickValues([0, 6, 12, 18, 24]).tickFormat(d => `${d}:00`)), true);
  if (KAL) {   // vakanties (weg) en schoolvakanties boven de heatmap
    const blok = (test, y, hgt, fill, op) => { let a = null; for (let d = 0; d <= 365; d++) { const on = d < 365 && test(d); if (on && a === null) a = d; if (!on && a !== null) { svg.append('rect').attr('x', xs(a)).attr('y', y).attr('width', Math.max(2, xs(d) - xs(a))).attr('height', hgt).attr('rx', 2).attr('fill', fill).attr('fill-opacity', op); a = null; } } };
    blok(d => M.SCHOOLVAK.has(d), 6, 4, css('--muted'), 0.35);
    blok(d => KAL.type[d] === 'weg', 4, 8, css('--ink'), 0.75);
    const first = KAL.type.indexOf('weg');
    if (first >= 0) svg.append('text').attr('x', xs(first) - 4).attr('y', 11).attr('text-anchor', 'end').attr('font-size', 10.5).style('fill', css('--muted')).text('weg');
  }
  // legenda in drie delen met vaste schaal
  const gy = m.t + ph + 36, gx = m.l, seg3 = Math.min(190, (pw - 40) / 3), defs = svg.append('defs');
  const part = (x, id, stops, labL, labR, title) => {
    const lg = defs.append('linearGradient').attr('id', id); stops.forEach(([o, c]) => lg.append('stop').attr('offset', o).attr('stop-color', c));
    svg.append('rect').attr('x', x).attr('y', gy).attr('width', seg3).attr('height', 10).attr('rx', 3).attr('fill', `url(#${id})`).attr('stroke', css('--line'));
    svg.append('text').attr('x', x).attr('y', gy - 6).attr('font-size', 11.5).attr('font-weight', 600).style('fill', css('--ink')).text(title);
    svg.append('text').attr('x', x).attr('y', gy + 24).attr('font-size', 11).style('fill', css('--muted')).text(labL);
    svg.append('text').attr('x', x + seg3).attr('y', gy + 24).attr('text-anchor', 'end').attr('font-size', 11).style('fill', css('--muted')).text(labR);
  };
  const uid = Math.round(Math.random() * 1e6);
  part(gx, 'gy1' + uid, d3.range(0, 1.001, 0.1).map(t => [t, t > 0.97 ? HEAT_WIT : HC.blauw(1 - t)]), `${HEAT_TERUG} kW`, '0 = wit', 'Teruglevering');
  part(gx + seg3 + 20, 'gy2' + uid, d3.range(0, 1.001, 0.1).map(t => [t, t < 0.03 ? HEAT_WIT : HC.tot(t)]), '0', 'zoals cv-woning', 'Afname tot de cv-woning');
  part(gx + 2 * seg3 + 40, 'gy3' + uid, d3.range(0, 1.001, 0.05).map(t => [t, HC.boven(t * 10)]), '+0', '+10 kW', 'Meer dan de cv-woning');
  const hl = svg.append('rect').attr('fill', 'none').attr('stroke', css('--ink')).attr('stroke-width', 1.5).style('display', 'none');
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', pw).attr('height', ph).attr('fill', 'transparent')
    .on('mousemove', ev => {
      const [mx, my] = d3.pointer(ev); const d = clamp(Math.floor((mx - m.l) / pw * 365), 0, 364), h = clamp(Math.floor((my - m.t) / ch), 0, 23), i = d * 24 + h, v = hv[i], r = rv[i];
      hl.style('display', null).attr('x', xs(d)).attr('y', ys(h)).attr('width', Math.max(2, xs(d + 1) - xs(d))).attr('height', ch);
      showTip(`<div class="tt">${dateOf(d)}, ${h}:00–${h + 1}:00</div>` + trow(v >= 0 ? 'Afname van het net' : 'Teruglevering', nl(Math.abs(v), 2) + ' kW') + trow('Cv-woning, dit uur', nl(r, 2) + ' kW')
        + (v > r ? trow('Meer dan de cv-woning', '+' + nl(v - r, 2) + ' kW (' + nl(v / Math.max(r, 0.01), 1) + '×)') : '') + trow('Buitentemperatuur', nl(M.climate().te[i], 1) + ' °C'), ev);
    }).on('mouseleave', () => { hl.style('display', 'none'); hideTip(); });
  box.appendChild(svg.node());
  el.appendChild(box);
  let mi = 0, me = 0, nBoven = 0, nBoven3 = 0; for (let i = 0; i < 8760; i++) { if (hv[i] > hv[mi]) mi = i; if (hv[i] < hv[me]) me = i; if (hv[i] > rv[i] + 0.05) nBoven++; if (hv[i] > rv[i] + 3) nBoven3++; }
  $('#year-n').textContent = `Elk vakje is één uur van het typische jaar. De kleuren liggen vast, zodat je woningen en keuzes kunt vergelijken: geel en oranje is teruglevering (zonnestroom), wit is netneutraal (bijna niets van of naar het net), lichtblauw is afname tot wat dezelfde woning met cv-ketel, gas koken en zonder auto en panelen in dat uur vraagt, en donkerblauw tot zwart is meer dan die cv-woning (hoe donkerder, hoe meer). De kleuren zijn te onderscheiden bij rood-groenblindheid. ${nl(nBoven)} uur per jaar vraagt deze woning meer dan de cv-woning, ${nl(nBoven3)} uur meer dan 3 kW extra. Het hoogste uur afname is ${nl(hv[mi], 1)} kW (${dateOf(Math.floor(mi / 24))}, ${mi % 24}:00), het hoogste uur teruglevering ${nl(-hv[me], 1)} kW (${dateOf(Math.floor(me / 24))}, ${me % 24}:00). Per jaar ${nl(R.imp)} kWh afname en ${nl(R.exp)} kWh teruglevering.${R.ev ? ` De auto laadt thuis gemiddeld ${nl(R.ev.perWeek, 1)} keer per week, ${nl(R.ev.kwhSessie)} kWh per keer, ${L.cfg.evMode === 'slim' ? 'in de goedkoopste nachturen' : 'vanaf thuiskomst'} op ${nl(+L.cfg.evKw, 1)} kW.` : ''} Koken, oven, vaatwasser, wasmachine en droger staan erin op de momenten dat ze draaien.${KAL ? ` Leefritme ${M.PROFIELEN[L.cfg.profiel].naam.toLowerCase()}: ${nl(KAL.nWeg)} dagen weg (zwarte balkjes boven de grafiek; grijs zijn de schoolvakanties). Dan laadt de auto niet thuis en draait alleen wat altijd aanstaat; na terugkomst volgt een grote laadbeurt en extra was.` : ''} Dit zijn uurgemiddelden: een waterkoker van een paar minuten valt weg.`;
}
// uren per jaar in banden van netbelasting, met de cv-woning als maat
const BANDEN = [
  ['terugHoog', 'Teruglevering, meer dan 1×', t => HEAT_ZON[2]],
  ['terug', 'Teruglevering, tot 1×', t => HEAT_ZON[1]],
  ['nul', 'Bijna nul (netneutraal)', t => HEAT_WIT],
  ['x1', 'Afname tot 1× (zoals de cv-woning)', t => HEAT_LAAG[1]],
  ['x2', '1 tot 2×', t => HEAT_HOOG[0]],
  ['x3', '2 tot 3×', t => HEAT_HOOG[1]],
  ['xMeer', 'Meer dan 3×', t => HEAT_HOOG[2]]
];
function drawDur(L) {
  const elB = $('#c-bands'), el = $('#c-dur'), { R, cfg } = L, hv = R.hourly;
  const R0 = hv ? refFor(cfg) : null;
  if (!hv || !R0) { elB.innerHTML = ''; el.innerHTML = '<p class="loading">De cv-woning wordt doorgerekend…</p>'; $('#dur-lg').innerHTML = ''; $('#dur-n').textContent = ''; return; }
  const B = M.netBanden(hv, R0.hourly), ref = B.ref, bd = B.banden;
  const col = Object.fromEntries(BANDEN.map(([k, , f]) => [k, f()]));
  // 1. gestapelde balken: jouw woning en de cv-woning
  {
    const W = Math.max(elB.clientWidth, 480), rowH = 30, m = { l: 150, r: 16, t: 6, b: 24 }, H = m.t + 2 * rowH + 10 + m.b;
    const xs = d3.scaleLinear().domain([0, 8760]).range([m.l, W - m.r]);
    const svg = newSvg(W, H, 'Uren per jaar per niveau van netbelasting, jouw woning en dezelfde woning met cv-ketel');
    const ref0 = M.netBanden(R0.hourly, R0.hourly).banden;
    [['Jouw woning', bd, 700], ['Met cv-ketel', ref0, 500]].forEach(([lab, b, fw], r) => {
      const y = m.t + r * (rowH + 10);
      svg.append('text').attr('x', m.l - 10).attr('y', y + rowH / 2 + 4).attr('text-anchor', 'end').attr('font-size', 12.5).attr('font-weight', fw).text(lab);
      let x = 0;
      BANDEN.forEach(([k, n]) => {
        const v = b[k]; if (!v) return;
        const rect = svg.append('rect').attr('x', xs(x)).attr('y', y).attr('width', Math.max(0, xs(x + v) - xs(x) - 1)).attr('height', rowH).attr('rx', 3).attr('fill', col[k]).attr('stroke', k === 'nul' ? css('--muted') : 'none').attr('stroke-opacity', 0.5);
        if (k === 'nul') rect.attr('stroke', css('--muted')).attr('stroke-opacity', 0.5);
        rect.on('mousemove', ev => showTip(`<div class="tt">${lab}</div>` + trow(n, nl(v) + ' uur') + trow('Deel van het jaar', pct(v / 8760)), ev)).on('mouseleave', hideTip);
        if (xs(x + v) - xs(x) > 40) svg.append('text').attr('x', (xs(x) + xs(x + v)) / 2).attr('y', y + rowH / 2 + 4).attr('text-anchor', 'middle').attr('font-size', 11.5).attr('font-weight', 600).style('fill', d3.lab(col[k]).l > 62 ? '#1e2633' : '#fff').style('pointer-events', 'none').text(nl(v));
        x += v;
      });
    });
    styleAxis(svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(xs).tickValues([0, 2000, 4000, 6000, 8000]).tickFormat(d => nl(d))), true);
    mount(elB, svg);
  }
  $('#dur-lg').innerHTML = BANDEN.map(([k, n]) => `<span><i style="--c:${col[k]}${k === 'nul' ? ';outline:1px solid var(--muted)' : ''}"></i>${n}</span>`).join('') + `<span><i style="--c:var(--ink);height:2px;opacity:.6"></i>Cv-woning</span>`;
  // 2. belastingduurkromme: alle uren van hoog naar laag
  const W = Math.max(el.clientWidth, 620), H = 300, m = { l: 56, r: 16, t: 14, b: 40 };
  const s = B.sorted, s0 = B.refSorted, step = 4, pts = d3.range(0, 8760, step).concat([8759]);
  const top = Math.max(s[0], 3 * ref) * 1.05, bot = Math.min(s[8759], 0) * 1.05;
  const xs = d3.scaleLinear().domain([0, 8760]).range([m.l, W - m.r]);
  const ys = d3.scaleSymlog().constant(1).domain([bot, top]).range([H - m.b, m.t]);
  const svg = newSvg(W, H, 'Netbelasting van alle uren van het jaar, gesorteerd van hoog naar laag');
  const yt = [-20, -10, -5, -2, -1, 0, 1, 2, 5, 10, 20].filter(v => v >= bot && v <= top);
  svg.append('g').selectAll('line').data(yt).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', d => ys(d)).attr('y2', d => ys(d)).attr('stroke', css('--line'));
  // vlak in de kleur van de band (harde overgangen op 0, 1×, 2× en 3×)
  const gid = 'g-dur' + Math.round(Math.random() * 1e6), lg = svg.append('defs').append('linearGradient').attr('id', gid).attr('gradientUnits', 'userSpaceOnUse').attr('x1', 0).attr('x2', 0).attr('y1', ys(top)).attr('y2', ys(bot));
  const off = v => clamp((ys(v) - ys(top)) / (ys(bot) - ys(top)), 0, 1);
  const stops = [[top, 'xMeer'], [3 * ref, 'xMeer'], [3 * ref, 'x3'], [2 * ref, 'x3'], [2 * ref, 'x2'], [ref, 'x2'], [ref, 'x1'], [0, 'x1'], [0, 'terug'], [-ref, 'terug'], [-ref, 'terugHoog'], [bot, 'terugHoog']];
  stops.forEach(([v, k]) => lg.append('stop').attr('offset', off(v)).attr('stop-color', col[k]));
  svg.append('path').datum(pts).attr('d', d3.area().x(i => xs(i)).y0(ys(0)).y1(i => ys(s[i]))).attr('fill', `url(#${gid})`).attr('fill-opacity', 0.9);
  svg.append('path').datum(pts).attr('fill', 'none').attr('stroke', css('--c-imp')).attr('stroke-width', 1.5).attr('d', d3.line().x(i => xs(i)).y(i => ys(s[i])));
  svg.append('path').datum(pts).attr('fill', 'none').attr('stroke', css('--ink')).attr('stroke-opacity', 0.6).attr('stroke-width', 1.5).attr('stroke-dasharray', '4 3').attr('d', d3.line().x(i => xs(i)).y(i => ys(s0[i])));
  svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', ys(0)).attr('y2', ys(0)).attr('stroke', css('--ink'));
  [[1, B.boven[0]], [2, B.boven[1]], [3, B.boven[2]]].forEach(([f, n]) => {
    const v = f * ref; if (v > top) return;
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', ys(v)).attr('y2', ys(v)).attr('stroke', css('--ink')).attr('stroke-opacity', 0.55).attr('stroke-dasharray', '2 3');
    svg.append('text').attr('class', 'halo').attr('x', W - m.r - 4).attr('y', ys(v) - 4).attr('text-anchor', 'end').attr('font-size', 11.5).attr('font-weight', 600).style('fill', css('--muted')).text(`${f}× cv-woning (${nl(v, 1)} kW): ${nl(n)} uur erboven`);
  });
  const hl = svg.append('line').attr('stroke', css('--ink')).attr('stroke-width', 1).style('display', 'none');
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
    .on('mousemove', ev => { const [mx] = d3.pointer(ev); const i = clamp(Math.round(xs.invert(mx)), 0, 8759); hl.style('display', null).attr('x1', xs(i)).attr('x2', xs(i)).attr('y1', m.t).attr('y2', H - m.b);
      showTip(`<div class="tt">${nl(i + 1)} uur per jaar</div>` + trow(s[i] >= 0 ? 'Jouw woning, afname minstens' : 'Jouw woning, teruglevering', nl(Math.abs(s[i]), 2) + ' kW') + trow('Cv-woning, afname minstens', nl(s0[i], 2) + ' kW'), ev); })
    .on('mouseleave', () => { hl.style('display', 'none'); hideTip(); });
  styleAxis(svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(xs).tickValues([0, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000]).tickFormat(d => nl(d))), true);
  styleAxis(svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(ys).tickValues(yt).tickFormat(d => nl(d))));
  axTitle(svg, 'kW', 16, (m.t + H - m.b) / 2, true);
  axTitle(svg, 'uren per jaar, van het zwaarste naar het lichtste uur', (m.l + W - m.r) / 2, H - 6);
  mount(el, svg);
  const teruguren = bd.terug + bd.terugHoog;
  $('#dur-n').textContent = `De maat is het zwaarste uur van dezelfde woning met een cv-ketel, gas koken en zonder auto, panelen en batterij: ${nl(ref, 2)} kW. Zo’n woning blijft het hele jaar onder 1×; daarvoor is het net in de wijk ooit aangelegd. `
    + `Jouw woning vraagt ${nl(B.boven[0])} uur per jaar meer dan dat, ${nl(B.boven[1])} uur meer dan 2× en ${nl(B.boven[2])} uur meer dan 3×. `
    + (bd.nul > 0 ? `${nl(bd.nul)} uur is de uitwisseling met het net bijna nul (minder dan 0,05 kW): dan is de woning netneutraal. ` : 'Er zijn geen uren waarin de woning netneutraal is (bijna nul uitwisseling met het net). ')
    + (teruguren > 0 ? `${nl(teruguren)} uur levert de woning terug, waarvan ${nl(bd.terugHoog)} uur meer dan 1×. ` : '')
    + `De onderste grafiek zet alle 8.760 uren op volgorde, van zwaar naar licht; de verticale as is samengedrukt bij grote waarden, zodat de lage banden leesbaar blijven. Beide woningen hebben hetzelfde gemiddelde huishoudprofiel: pieken van bijvoorbeeld een wasdroger zitten in geen van beide.`;
}
function drawPeaks(L) {
  const el = $('#c-peaks'), { R, Rnb, G, Gz } = L;
  const W = Math.max(el.clientWidth, 620), H = 320, m = { l: 56, r: 16, t: 18, b: 40 };
  const imp = Array.from(R.dayMaxImp), exp = Array.from(R.dayMaxExp);
  const top = Math.max(d3.max(imp), Rnb ? d3.max(Rnb.dayMaxImp) : 0, 3), bot = Math.max(d3.max(exp), Rnb ? d3.max(Rnb.dayMaxExp) : 0, 1);
  const xs = d3.scaleLinear().domain([0, 364]).range([m.l, W - m.r]);
  const ys = d3.scaleLinear().domain([-bot * 1.15, top * 1.15]).nice().range([H - m.b, m.t]);
  const svg = newSvg(W, H, 'Hoogste uur afname en teruglevering per dag over het jaar');
  hGrid(svg, ys, m.l, W - m.r, 8);
  svg.append('path').datum(imp).attr('d', d3.area().x((d, i) => xs(i)).y0(ys(0)).y1(d => ys(d))).attr('fill', css('--c-imp')).attr('fill-opacity', 0.55).attr('stroke', css('--c-imp')).attr('stroke-width', 1);
  svg.append('path').datum(exp).attr('d', d3.area().x((d, i) => xs(i)).y0(ys(0)).y1(d => ys(-d))).attr('fill', css('--c-exp')).attr('fill-opacity', 0.55).attr('stroke', css('--c-exp')).attr('stroke-width', 1);
  if (Rnb) {
    svg.append('path').datum(Array.from(Rnb.dayMaxImp)).attr('fill', 'none').attr('stroke', css('--ink')).attr('stroke-opacity', 0.55).attr('stroke-width', 1).attr('stroke-dasharray', '2 2').attr('d', d3.line().x((d, i) => xs(i)).y(d => ys(d)));
    svg.append('path').datum(Array.from(Rnb.dayMaxExp)).attr('fill', 'none').attr('stroke', css('--ink')).attr('stroke-opacity', 0.55).attr('stroke-width', 1).attr('stroke-dasharray', '2 2').attr('d', d3.line().x((d, i) => xs(i)).y(d => ys(-d)));
  }
  svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', ys(0)).attr('y2', ys(0)).attr('stroke', css('--ink'));
  const ref = (v, lab, dash, anchorRight) => { if (v > ys.domain()[1] || v < ys.domain()[0]) return; svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', ys(v)).attr('y2', ys(v)).attr('stroke', css('--ink')).attr('stroke-dasharray', dash).attr('stroke-opacity', 0.75); svg.append('text').attr('class', 'halo').attr('x', anchorRight ? W - m.r - 4 : m.l + 6).attr('y', ys(v) - 5).attr('text-anchor', anchorRight ? 'end' : 'start').attr('font-size', 11.5).attr('font-weight', 600).style('fill', css('--muted')).text(lab); };
  ref(5.7, '1×25A · 5,7 kW', '6 3', true); ref(8, '1×35A · 8 kW', '6 3', true); ref(17.3, '3×25A · 17,3 kW', '6 3', true);
  ref(G.peakDiv, `gemiddeld per woning in de straat, koudste dag: ${nl(G.peakDiv, 1)} kW`, '2 3', false);
  if (Gz.peakExp > 0.05) ref(-Gz.peakExp, `teruglevering per woning, zonnige dag: ${nl(Gz.peakExp, 1)} kW`, '2 3', false);
  styleAxis(svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(xs).tickValues(DSTART.map(d => d + 15)).tickFormat((d, i) => MON[i]).tickSize(0)), true);
  styleAxis(svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(ys).ticks(8).tickFormat(d => nl(d))));
  axTitle(svg, 'kW', 16, (m.t + H - m.b) / 2, true);
  mount(el, svg);
  $('#peaks-lg').innerHTML = `<span><i style="--c:var(--c-imp)"></i>Hoogste uur afname</span><span><i style="--c:var(--c-exp)"></i>Hoogste uur teruglevering</span>` + (Rnb ? `<span><i style="--c:var(--ink);height:2px;opacity:.6"></i>Zonder batterij</span>` : '') + `<span><i style="--c:var(--muted);height:2px"></i>Gemiddeld per woning in de straat</span>`;
  $('#peaks-n').textContent = `Per dag het zwaarste uur van jouw woning. Voor het net telt vooral wat veel woningen tegelijk doen: dat is lager dan de piek van één woning, omdat niet iedereen tegelijk kookt, laadt of stookt (gestippelde lijnen). In Drenthe zit het net vooral vol bij teruglevering op zonnige middagen en, met meer warmtepompen en auto’s, op koude winteravonden.`;
}
const PARTK = [['basis', 'Huishouden', '--c-base'], ['apparaten', 'Wassen, drogen, vaat, oven', '--c-people'], ['wp', 'Warmtepomp', '--c-hp'], ['airco', 'Airco (verwarmen)', '--c-air'], ['element', 'Elektrisch element', '--c-elem'], ['tapwater', 'Warm water', '--c-dhw'], ['koken', 'Koken', '--c-cook'], ['auto', 'Elektrische auto', '--c-ev'], ['batLaad', 'Batterij laden', '--c-bat']];
function drawDay(L) {
  const el = $('#c-day');
  const G = UI.dayView === 'koud' ? L.G.koudste : L.Gz;
  const W = Math.max(el.clientWidth, 480), H = 300, m = { l: 48, r: 14, t: 12, b: 38 };
  const rows = d3.range(24).map(h => { const o = { h }; PARTK.forEach(([k]) => o[k] = k === 'batLaad' ? Math.max(0, G.parts.batterij[h]) : Math.max(0, G.parts[k][h])); o.zon = G.parts.zon[h]; o.batOnt = Math.min(0, G.parts.batterij[h]); o.net = G.div[h]; return o; });
  const st = d3.stack().keys(PARTK.map(k => k[0]))(rows);
  const ymax = Math.max(d3.max(st[st.length - 1], d => d[1]), 1) * 1.1, ymin = Math.min(d3.min(rows, d => d.zon + d.batOnt), 0) * 1.1;
  const xs = d3.scaleLinear().domain([0, 23]).range([m.l, W - m.r]);
  const ys = d3.scaleLinear().domain([ymin, ymax]).nice().range([H - m.b, m.t]);
  const svg = newSvg(W, H, 'Stroomvraag per uur, gemiddeld over veel woningen van dit type');
  hGrid(svg, ys, m.l, W - m.r, 6);
  svg.append('g').selectAll('path').data(st).join('path').attr('d', d3.area().x(d => xs(d.data.h)).y0(d => ys(d[0])).y1(d => ys(d[1])).curve(d3.curveStep)).attr('fill', (d, i) => css(PARTK[i][2])).attr('fill-opacity', 0.9);
  svg.append('path').datum(rows).attr('d', d3.area().x(d => xs(d.h)).y0(ys(0)).y1(d => ys(d.zon)).curve(d3.curveStep)).attr('fill', css('--c-sun')).attr('fill-opacity', 0.85);
  svg.append('path').datum(rows).attr('d', d3.area().x(d => xs(d.h)).y0(d => ys(d.zon)).y1(d => ys(d.zon + d.batOnt)).curve(d3.curveStep)).attr('fill', css('--c-bat')).attr('fill-opacity', 0.6);
  svg.append('path').datum(rows).attr('fill', 'none').attr('stroke', css('--ink')).attr('stroke-width', 2).attr('d', d3.line().x(d => xs(d.h)).y(d => ys(d.net)).curve(d3.curveStep));
  svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', ys(0)).attr('y2', ys(0)).attr('stroke', css('--ink'));
  const pk = UI.dayView === 'koud' ? d3.maxIndex(rows, d => d.net) : d3.minIndex(rows, d => d.net);
  svg.append('circle').attr('cx', xs(pk)).attr('cy', ys(rows[pk].net)).attr('r', 5).attr('fill', css('--ink'));
  svg.append('text').attr('x', xs(pk) + (pk > 18 ? -8 : 8)).attr('y', ys(rows[pk].net) + (UI.dayView === 'koud' ? -8 : 16)).attr('text-anchor', pk > 18 ? 'end' : 'start').attr('font-size', 12.5).attr('font-weight', 600).text(`${nl(Math.abs(rows[pk].net), 1)} kW ${UI.dayView === 'koud' ? 'afname' : 'teruglevering'}`);
  styleAxis(svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(xs).ticks(12).tickFormat(d => `${d}:00`)));
  styleAxis(svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(ys).ticks(6).tickFormat(d => nl(d, 1))));
  axTitle(svg, 'kW per woning', 14, (m.t + H - m.b) / 2, true);
  mount(el, svg);
  $('#day-lg').innerHTML = PARTK.filter(([k]) => d3.max(rows, r => r[k]) > 0.01).map(([k, n, c]) => `<span><i style="--c:var(${c})"></i>${n}</span>`).join('') + (d3.min(rows, r => r.zon) < -0.01 ? `<span><i style="--c:var(--c-sun)"></i>Zonnepanelen</span>` : '') + (d3.min(rows, r => r.batOnt) < -0.01 ? `<span><i style="--c:var(--c-bat);opacity:.6"></i>Batterij ontladen</span>` : '') + `<span><i style="--c:var(--ink);height:2px"></i>Netto van het net</span>`;
  const g = L.G;
  $('#day-n').textContent = UI.dayView === 'koud'
    ? `Gemiddelde stroomvraag per uur van veel woningen zoals deze op de koudste dag die eens per vijf jaar voorkomt (daggemiddeld −7 °C). Middelen over veel woningen dempt de pieken van koken en laden. ${g.tmean === -7 ? 'Dit is ook de zwaarste dag voor het net.' : `De zwaarste dag voor het net is een dag rond ${nl(g.tmean)} °C (${nl(g.peakDiv, 1)} kW om ${g.peakHour}:00), omdat de hybride warmtepomp bij strengere vorst de ketel laat bijspringen.`} Bij extreme kou (daggemiddeld −12 °C, zoals in 1987) wordt het ${nl(g.extreem.peakDiv, 1)} kW.`
    : `Een zonnige dag in juni: de panelen leveren midden op de dag terug. Piek teruglevering ${nl(L.Gz.peakExp, 1)} kW per woning.`;
}
function drawConn(L) {
  const el = $('#c-conn'), inst = L.G.inst;
  const keys = [['basis', 'Apparaten', '--c-base'], ['koken', 'Inductie', '--c-cook'], ['oven', 'Oven', '--c-people'], ['wp', 'Warmtepomp', '--c-hp'], ['airco', 'Airco', '--c-air'], ['element', 'Element', '--c-elem'], ['tapwater', L.cfg.tapwater === 'wpvat' ? 'Legionella' : 'E-boiler', '--c-dhw'], ['auto', 'Laden', '--c-ev']];
  const W = Math.max(el.clientWidth, 480), H = 100, m = { l: 10, r: 14, t: 28, b: 26 };
  const bruto = keys.reduce((a, [k]) => a + (inst[k] || 0), 0), tot = inst.totaal, xmax = Math.max(18.5, bruto * 1.08);
  const xs = d3.scaleLinear().domain([0, xmax]).range([m.l, W - m.r]);
  const svg = newSvg(W, H, 'Gelijktijdig vermogen in huis tegenover de capaciteit van de aansluiting');
  let x = 0;
  keys.forEach(([k, n, c]) => { const v = inst[k] || 0; if (v < 0.01) return; svg.append('rect').attr('x', xs(x)).attr('y', m.t).attr('width', xs(x + v) - xs(x)).attr('height', 24).attr('rx', 3).attr('fill', css(c)).append('title').text(`${n}: ${nl(v, 1)} kW`); if (xs(x + v) - xs(x) > 58) svg.append('text').attr('x', xs(x) + 6).attr('y', m.t + 16).attr('font-size', 11.5).attr('font-weight', 600).style('fill', '#1e2633').text(n); x += v; });
  if (inst.batterij) svg.append('rect').attr('x', xs(tot)).attr('y', m.t).attr('width', xs(bruto) - xs(tot)).attr('height', 24).attr('fill', css('--c-bat')).attr('fill-opacity', 0.35).attr('stroke', css('--c-bat')).attr('stroke-dasharray', '3 2').append('title').text(`Batterij vangt ${nl(-inst.batterij, 1)} kW op`);
  [[5.7, '1×25A · 5,7 kW', -1], [8, '1×35A · 8 kW', 1], [17.3, '3×25A · 17,3 kW', -1]].forEach(([v, lab, side]) => {
    svg.append('line').attr('x1', xs(v)).attr('x2', xs(v)).attr('y1', m.t - 8).attr('y2', m.t + 32).attr('stroke', css('--ink')).attr('stroke-dasharray', '3 2');
    svg.append('text').attr('x', xs(v)).attr('y', side < 0 ? m.t - 12 : m.t + 46).attr('text-anchor', 'middle').attr('font-size', 11).style('fill', css('--muted')).text(lab);
  });
  svg.append('text').attr('x', xs(bruto) + 6).attr('y', m.t + 16).attr('font-size', 12.5).attr('font-weight', 700).text(`${nl(tot, 1)} kW`);
  mount(el, svg);
  const nacht = L.G.instMoment === 'nacht';
  $('#conn-n').textContent = (nacht
    ? `Wat er in een koude nacht tegelijk aan kan staan als de auto slim laadt: apparaten (0,5 kW), de warmtepomp op vol vermogen${inst.element ? ', het elektrisch element' : ''}${inst.tapwater ? (L.cfg.tapwater === 'wpvat' ? ', het legionella-element van het boilervat (1,5 kW, eens per week ’s nachts)' : ', de e-boiler') : ''} en de laadpaal op vol vermogen`
    : `Wat er op een koude avond tegelijk aan kan staan: apparaten, ${L.cfg.koken === 'gas' ? '' : 'inductie op een gemiddelde stand (2,5 kW), '}de oven (2 kW), de warmtepomp op vol vermogen${inst.element ? ', het elektrisch element' : ''}${inst.auto ? ' en de laadpaal' : ''}`)
    + `${inst.batterij ? ', min wat de batterij in de netbewuste stand opvangt' : ''}. Dat past op ${connOf(tot)}. ${tot > 8 && tot <= 17.3 ? 'Op een 1-fase-aansluiting is dan vermogensbegrenzing nodig, zoals een slimme laadpaal. ' : ''}${tot > 17.3 ? `Verzwaren naar 3×35A kost ongeveer € 1.500 per jaar extra aan capaciteitstarief; ${nacht ? 'een laadpaal die terugregelt als de rest van het huis veel vraagt' : 'slim laden of een laadpaal die terugregelt'} houdt het binnen 3×25A. ` : ''}Bron vermogens: RVO, 2026; oven${nacht ? ' en apparaten ’s nachts' : ''} is een aanname.`;
}
function drawComp(L) {
  const el = $('#c-comp'), { cfg, G } = L;
  const comp = peek('comp' + compKey(cfg));
  if (!comp) { el.innerHTML = '<p class="loading">Alle 56 modelwoningen worden doorgerekend…</p>'; $('#comp-n').textContent = ''; $('#comp-lg').innerHTML = ''; return; }
  const W = Math.max(el.clientWidth, 480), rowH = 38, m = { l: 112, r: 18, t: 24, b: 34 }, H = m.t + m.b + M.TYPE_KEYS.length * rowH;
  const xmax = Math.max(d3.max(comp, d => Math.max(d.v, d.v0)), G.peakDiv, 3) * 1.08;
  const xs = d3.scaleLinear().domain([0, xmax]).nice().range([m.l, W - m.r]);
  const pcol = d3.scaleSequential(t => d3.interpolateRgb(css('--c-air'), css('--accent'))(t)).domain([0, M.PERIODS.length - 1]);
  const svg = newSvg(W, H, 'Gelijktijdige netbelasting van alle modelwoningen met dezelfde installatie');
  svg.append('g').selectAll('line').data(xs.ticks(6)).join('line').attr('x1', d => xs(d)).attr('x2', d => xs(d)).attr('y1', m.t - 6).attr('y2', H - m.b).attr('stroke', css('--line'));
  for (const [v, lab, a] of [[1.7, 'gemeten hybride 1,7', 'end'], [2.8, 'gemeten all-electric 2,8', 'start']]) { if (v > xmax) continue; svg.append('line').attr('x1', xs(v)).attr('x2', xs(v)).attr('y1', m.t - 6).attr('y2', H - m.b).attr('stroke', css('--muted')).attr('stroke-dasharray', '4 3'); svg.append('text').attr('x', xs(v) + (a === 'end' ? -4 : 4)).attr('y', m.t - 10).attr('text-anchor', a).attr('font-size', 10.5).style('fill', css('--muted')).text(lab); }
  M.TYPE_KEYS.forEach((t, r) => {
    const y = m.t + r * rowH + rowH / 2;
    svg.append('text').attr('x', m.l - 10).attr('y', y + 4).attr('text-anchor', 'end').attr('font-size', 12.5).attr('font-weight', t === cfg.type ? 700 : 500).text(M.TYPES[t].kort);
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y).attr('y2', y).attr('stroke', css('--line')).attr('stroke-dasharray', '1 3');
    comp.filter(d => d.t === t).forEach(d => {
      const pi = M.PERIODS.indexOf(d.p);
      svg.append('circle').attr('cx', xs(d.v0)).attr('cy', y + 7).attr('r', 3).attr('fill', css('--c-gas')).attr('fill-opacity', 0.55);
      svg.append('circle').attr('cx', xs(d.v)).attr('cy', y - 4).attr('r', 5).attr('fill', pcol(pi)).attr('stroke', css('--paper')).attr('stroke-width', 1).append('title').text(`${M.TYPES[t].kort} ${M.PERIOD_LABEL[d.p]}: ${nl(d.v, 2)} kW (met cv-ketel ${nl(d.v0, 2)} kW)`);
    });
    if (t === cfg.type) {
      svg.append('circle').attr('cx', xs(G.peakDiv)).attr('cy', y - 4).attr('r', 10).attr('fill', 'none').attr('stroke', css('--ink')).attr('stroke-width', 2.5);
      svg.append('text').attr('x', xs(G.peakDiv)).attr('y', y - 18).attr('text-anchor', 'middle').attr('font-size', 11.5).attr('font-weight', 700).text('jouw woning');
    }
  });
  styleAxis(svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(xs).ticks(6).tickFormat(d => nl(d, 1) + ' kW')));
  mount(el, svg);
  $('#comp-lg').innerHTML = `<span><i style="--c:var(--c-air);border-radius:50%;width:10px;height:10px"></i>oud</span><span>→</span><span><i style="--c:var(--accent);border-radius:50%;width:10px;height:10px"></i>nieuw bouwjaar, met jouw installatie</span><span><i style="--c:var(--c-gas);border-radius:50%;width:8px;height:8px"></i>dezelfde woning met cv-ketel</span>`;
  const higher = comp.filter(d => d.v > G.peakDiv + 1e-6).length, avg = d3.mean(comp, d => d.v), avg0 = d3.mean(comp, d => d.v0);
  $('#comp-n').textContent = `Gelijktijdige piek per woning op de zwaarste koude dag, voor alle ${comp.length} modelwoningen met jouw installatie, huishouden, auto en batterij, elk met de gemiddelde isolatie van het bouwjaar. ${higher} modelwoningen belasten het net zwaarder dan jouw woning, ${comp.length - higher} minder of gelijk. Gemiddeld ${nl(avg, 1)} kW per woning, tegen ${nl(avg0, 1)} kW met een cv-ketel. Ter vergelijking: RVO mat in 2023–24 gemiddeld 1,7 kW bij hybride en 2,8 kW bij all-electric woningen (zachte winter, deels met auto en panelen).`;
}

// ---------------- zomer en hitte ----------------
function renderZomer(L) { renderRisk(L); drawHeatwave(L); renderMeasures(L); drawSummerYear(L); }
function renderRisk(L) {
  const v = $('#risk'), S = L.S;
  if (!S) { v.style.setProperty('--vc', 'var(--line)'); v.innerHTML = '<p class="loading">Zomer wordt doorgerekend…</p>'; return; }
  const r = M.heatRisk(S.n, S.hw), col = r.klasse === 'laag' ? '--good' : r.klasse === 'verhoogd' ? '--warn' : '--bad', z = S.n.two ? 'slaapkamers' : 'woning';
  v.style.setProperty('--vc', `var(${col})`);
  v.innerHTML = `<p class="t">Risico op hitte in huis: ${r.klasse}</p><p>In een gewone zomer is het in de ${z} ${nl(S.n.hU25)} uur warmer dan 25 °C en ${nl(S.n.hU27)} uur warmer dan 27 °C, met uitschieters tot ${nl(S.n.maxU)} °C. Tijdens een hittegolf van tien dagen tot 35 °C buiten loopt het op tot ${nl(S.hw.maxU)} °C (woonkamer ${nl(S.hw.maxB)} °C), met ${nl(S.hw.nachtenU26)} nachten waarin het gemiddeld boven 26 °C blijft. ${S.n.coolCap > 50 ? `Met koelen via ${[S.n.coolCapWP > 50 ? 'de warmtepomp' : '', S.n.coolCapAir > 0 ? 'de airco' : ''].filter(Boolean).join(' en ')} (${nl(S.n.coolCap / 1000, 1)} kW koelvermogen, ongeveer ${nl(S.n.coolEl)} kWh stroom per zomer; die zit in de stroom per jaar en de rekening).` : ''} Slaapexperts houden 15 tot 20 °C aan als beste slaapkamertemperatuur; voor bestaande woningen is er geen norm voor oververhitting.</p>`;
}
function drawHeatwave(L) {
  const el = $('#c-hw'), S = L.S;
  if (!S) { el.innerHTML = '<p class="loading">Bezig…</p>'; return; }
  const hw = S.hw, n = hw.te.length;
  const W = Math.max(el.clientWidth, 600), H = 320, m = { l: 54, r: 16, t: 18, b: 44 };
  const xs = d3.scaleLinear().domain([0, n]).range([m.l, W - m.r]);
  const ys = d3.scaleLinear().domain([Math.min(12, d3.min(hw.te) - 1), Math.max(36, d3.max(hw.tu) + 1)]).nice().range([H - m.b, m.t]);
  const svg = newSvg(W, H, 'Binnen- en buitentemperatuur tijdens een hittegolf');
  hGrid(svg, ys, m.l, W - m.r, 6);
  for (let d = 0; d < n / 24; d++) if (d % 2) svg.append('rect').attr('x', xs(d * 24)).attr('width', xs(24) - xs(0)).attr('y', m.t).attr('height', H - m.t - m.b).attr('fill', css('--soft')).attr('fill-opacity', 0.6);
  for (const [v, lab] of [[25, '25 °C'], [27, '27 °C']]) { svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', ys(v)).attr('y2', ys(v)).attr('stroke', css('--warn')).attr('stroke-dasharray', '5 4'); svg.append('text').attr('class', 'halo').attr('x', m.l + 6).attr('y', ys(v) - 4).attr('text-anchor', 'start').attr('font-size', 11).style('fill', css('--warn')).text(lab); }
  const line = (arr, c, w, dash) => svg.append('path').datum(arr).attr('fill', 'none').attr('stroke', css(c)).attr('stroke-width', w).attr('stroke-dasharray', dash || null).attr('d', d3.line().x((d, i) => xs(i)).y(d => ys(d)));
  line(hw.te, '--muted', 1.6, '3 2'); if (S.n.two) line(hw.tb, '--c-in1', 2.4); line(hw.tu, '--c-in2', 2.8);
  styleAxis(svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(xs).tickValues(d3.range(12, n, 24)).tickFormat((d, i) => `dag ${i + 1}`).tickSize(0)), true);
  styleAxis(svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(ys).ticks(6).tickFormat(d => `${d} °C`)));
  const hov = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', css('--ink')).style('display', 'none');
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
    .on('mousemove', ev => { const [mx] = d3.pointer(ev); const i = clamp(Math.round(xs.invert(mx)), 0, n - 1); hov.style('display', null).attr('x1', xs(i)).attr('x2', xs(i)); showTip(`<div class="tt">Dag ${Math.floor(i / 24) + 1}, ${i % 24}:00</div>` + trow('Buiten', nl(hw.te[i], 1) + ' °C') + (S.n.two ? trow('Woonkamer', nl(hw.tb[i], 1) + ' °C') : '') + trow(S.n.two ? 'Slaapkamers' : 'Woning', nl(hw.tu[i], 1) + ' °C'), ev); })
    .on('mouseleave', () => { hov.style('display', 'none'); hideTip(); });
  mount(el, svg);
  $('#hw-lg').innerHTML = `<span><i style="--c:var(--muted);height:2px"></i>Buiten</span>` + (S.n.two ? `<span><i style="--c:var(--c-in1);height:3px"></i>Woonkamer</span><span><i style="--c:var(--c-in2);height:3px"></i>Slaapkamers</span>` : `<span><i style="--c:var(--c-in2);height:3px"></i>Woning</span>`);
  $('#hw-n').textContent = `Een hittegolf zoals in 2006 of 2019: tien dagen oplopend tot 35 °C, onbewolkt, warme nachten. Het huis warmt dag na dag verder op omdat het ’s nachts niet genoeg afkoelt. Ter vergelijking: tijdens een warme periode in augustus 2019 (tot 32,5 °C buiten) mat de Hogeschool van Amsterdam in bestaande woningen slaapkamers van gemiddeld rond 24 °C, met uitschieters tot 31 °C en zolderkamers van gemiddeld 28 °C.`;
}
function renderMeasures(L) {
  const box = $('#maat'), rows = peek('maat' + L.kc);
  if (!rows) { box.innerHTML = '<p class="loading">Maatregelen worden doorgerekend…</p>'; $('#maat-n').textContent = ''; return; }
  const b = rows[0], d = (v, v0, dec, unit) => { const x = v - v0; return `${nl(v, dec)}${unit || ''}${Math.abs(x) >= (dec ? 0.15 : 1) && rows[0] !== null ? `<small>${x > 0 ? '+' : '−'}${nl(Math.abs(x), dec)}${unit || ''}</small>` : ''}`; };
  box.innerHTML = `<table class="tbl"><thead><tr><th>Maatregel</th><th>Uren boven 25 °C</th><th>Uren boven 27 °C</th><th>Hoogste temperatuur in hittegolf</th><th>Warme nachten (&gt;26 °C)</th><th>Risico</th></tr></thead><tbody>`
    + rows.map(r => `<tr class="${r.cur ? 'cur' : ''}"><td><b>${r.naam}</b>${r.cool ? `<small>${r.n.coolCap > 50 ? `${nl(r.n.coolCap / 1000, 1)} kW koelvermogen, ${nl(r.n.coolEl)} kWh stroom per zomer` : 'met deze afgifte vrijwel geen koelvermogen'}</small>` : ''}</td><td>${r.cur ? nl(r.n.hU25) : d(r.n.hU25, b.n.hU25, 0)}</td><td>${r.cur ? nl(r.n.hU27) : d(r.n.hU27, b.n.hU27, 0)}</td><td>${r.cur ? nl(r.hw.maxU, 1) + ' °C' : d(r.hw.maxU, b.hw.maxU, 1, ' °C')}</td><td>${r.cur ? nl(r.hw.nachtenU26) : d(r.hw.nachtenU26, b.hw.nachtenU26, 0)}</td><td><span class="chip ${r.r.klasse === 'laag' ? 'good' : r.r.klasse === 'verhoogd' ? 'warn' : 'bad'}">${r.r.klasse}</span></td></tr>`).join('')
    + '</tbody></table>';
  $('#maat-n').textContent = `Uren in een gewone zomer (mei tot en met september), gemeten in de ${b.n.two ? 'slaapkamers' : 'woning'}. Buitenzonwering houdt de zon tegen voordat die door het glas komt en werkt daarom veel beter dan gordijnen. Slim ventileren: overdag ramen dicht zodra het buiten warmer is dan binnen, ’s nachts juist wijd open. Isoleren houdt in de zomer de warmte van het dak buiten, maar een goed geïsoleerd huis koelt ’s nachts ook minder af. Koelen met een warmtepomp werkt goed met vloerverwarming of LT-convectoren, nauwelijks met gewone radiatoren.`;
}
function drawSummerYear(L) {
  const el = $('#c-zj'), S = L.S;
  if (!S) { el.innerHTML = '<p class="loading">Bezig…</p>'; return; }
  const dm = S.n.dayMax, d0 = 121;
  const W = Math.max(el.clientWidth, 600), H = 280, m = { l: 54, r: 16, t: 16, b: 38 };
  const xs = d3.scaleLinear().domain([d0, d0 + dm.length - 1]).range([m.l, W - m.r]);
  const ys = d3.scaleLinear().domain([Math.min(10, d3.min(dm, d => d[0]) - 1), Math.max(32, d3.max(dm, d => d[2]) + 1)]).nice().range([H - m.b, m.t]);
  const svg = newSvg(W, H, 'Hoogste temperatuur per dag in een gewone zomer, buiten en binnen');
  hGrid(svg, ys, m.l, W - m.r, 6);
  for (const v of [25, 27]) svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', ys(v)).attr('y2', ys(v)).attr('stroke', css('--warn')).attr('stroke-dasharray', '5 4');
  const line = (j, c, w, dash) => svg.append('path').datum(dm).attr('fill', 'none').attr('stroke', css(c)).attr('stroke-width', w).attr('stroke-dasharray', dash || null).attr('d', d3.line().x((d, i) => xs(d0 + i)).y(d => ys(d[j])));
  line(0, '--muted', 1.4, '3 2'); if (S.n.two) line(1, '--c-in1', 2); line(2, '--c-in2', 2.4);
  styleAxis(svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(xs).tickValues([4, 5, 6, 7, 8].map(i => DSTART[i] + 15)).tickFormat(d => MON[DSTART.findIndex((s, i) => d >= s && (i === 11 || d < DSTART[i + 1]))]).tickSize(0)), true);
  styleAxis(svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(ys).ticks(6).tickFormat(d => `${d} °C`)));
  mount(el, svg);
  $('#zj-lg').innerHTML = `<span><i style="--c:var(--muted);height:2px"></i>Buiten</span>` + (S.n.two ? `<span><i style="--c:var(--c-in1);height:3px"></i>Woonkamer</span><span><i style="--c:var(--c-in2);height:3px"></i>Slaapkamers</span>` : `<span><i style="--c:var(--c-in2);height:3px"></i>Woning</span>`);
  $('#zj-n').textContent = `Het typische jaar voor Eelde, met de ingestelde zonwering en ventilatie. In een warme zomer (gemiddeld anderhalve graad warmer) liggen de binnentemperaturen ongeveer een graad hoger en het aantal warme uren ruim de helft hoger.`;
}

// ---------------- onderbouwing ----------------
function renderOnderbouwing(L) { renderUnc(L); drawValid(); renderMC(); renderHyb(); renderMeth(); }
function renderUnc(L) {
  const U = L.U, box = $('#unc');
  if (!U) { box.innerHTML = '<p class="loading">Bandbreedte wordt berekend…</p>'; return; }
  const R = L.R, hasGas = R.gasTot > 1;
  const row = (n, mid, lo, hi, cold, warm, fmt, sub) => `<tr><td><b>${n}</b>${sub ? `<small>${sub}</small>` : ''}</td><td>${fmt(mid)}</td><td>${fmt(lo)} – ${fmt(hi)}</td><td>${cold == null ? '—' : fmt(cold)}</td><td>${warm == null ? '—' : fmt(warm)}</td></tr>`;
  const m3 = v => nl(v) + ' m³', kwh = v => nl(v) + ' kWh', kW = v => nl(v, 1) + ' kW', gc = v => nl(v) + ' °C';
  box.innerHTML = `<table class="tbl"><thead><tr><th>Uitkomst</th><th>Model</th><th>Bandbreedte gedrag en woning</th><th>Koud jaar</th><th>Zacht jaar</th></tr></thead><tbody>`
    + (hasGas ? row('Gasverbruik', U.gas.mid, U.gas.lo, U.gas.hi, U.gas.cold, U.gas.warm, m3, 'stookgedrag ±20%, isolatie en kieren ±15%, warm water ±25%') : '')
    + row('Stroomverbruik', U.el.mid, U.el.lo, U.el.hi, U.el.cold, U.el.warm, kwh, 'ook huishoudelijk verbruik ±25%')
    + row('Energierekening, vast contract', U.bill.mid, U.bill.lo, U.bill.hi, U.bill.cold, U.bill.warm, eur, 'prijzen gelijk gehouden')
    + row('Warmteverlies bij −10 °C', U.Pd.mid, U.Pd.lo, U.Pd.hi, null, null, v => kw(v), 'werkelijke Rc-waarden en kieren ±15%')
    + row('Aanvoertemperatuur bij −10 °C', U.ts.mid, U.ts.lo, U.ts.hi, null, null, gc, 'zelfde onzekerheid in warmteverlies')
    + row('Netbelasting per woning', U.peak.mid, U.peak.lo, U.peak.hi, U.peak.extreem, null, kW, 'koud jaar = extreme kou, −12 °C daggemiddeld')
    + row('Piek eigen aansluiting', U.inst.mid, U.inst.lo, U.inst.hi, null, null, kW, '')
    + '</tbody></table>';
  $('#unc-n').textContent = `Twee soorten onzekerheid. Gedrag en woning: hoe warm en hoe lang mensen stoken, hoeveel warm water ze gebruiken en hoe goed de isolatie in werkelijkheid is. Ook binnen één CBS-profiel verschilt het gasverbruik tussen huishoudens sterk; de bandbreedte hier is één standaardafwijking (ongeveer twee op de drie huishoudens zit erbinnen). Weer: een koud jaar (ongeveer anderhalve graad kouder dan normaal, zoals 2010) en een zacht jaar (ruim een graad warmer, zoals 2024). Het verbruik voor verwarming schuift daarmee ongeveer 10 tot 15% op. De netbelasting is ook doorgerekend voor een extreem koude dag. Het model zelf is gekalibreerd op CBS-verbruik (hieronder); per profiel wijkt het tot ongeveer 10% af.`;
}
function drawValid() {
  const el = $('#c-val');
  if (!VALID) { el.innerHTML = '<p class="empty">Geen validatiegegevens beschikbaar.</p>'; return; }
  const rows = VALID.cbs, W = Math.max(el.clientWidth, 560), rowH = 34, wide = W >= 820, m = { l: wide ? 300 : 170, r: 70, t: 14, b: 40 }, H = m.t + m.b + rows.length * rowH;
  const xmax = d3.max(rows, r => Math.max(r.max, r.cbs21 || 0, r.cbs)) * 1.05;
  const xs = d3.scaleLinear().domain([0, xmax]).nice().range([m.l, W - m.r]);
  const svg = newSvg(W, H, 'Gasverbruik volgens het model tegenover CBS-profielen');
  svg.append('g').selectAll('line').data(xs.ticks(6)).join('line').attr('x1', d => xs(d)).attr('x2', d => xs(d)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', css('--line'));
  rows.forEach((r, i) => {
    const y = m.t + i * rowH + rowH / 2;
    svg.append('text').attr('x', m.l - 10).attr('y', y + 4).attr('text-anchor', 'end').attr('font-size', 12.5).text(wide ? r.naam : r.kort);
    svg.append('line').attr('x1', xs(r.min)).attr('x2', xs(r.max)).attr('y1', y).attr('y2', y).attr('stroke', css('--accent')).attr('stroke-opacity', 0.35).attr('stroke-width', 6).attr('stroke-linecap', 'round');
    if (r.cbs21) svg.append('circle').attr('cx', xs(r.cbs21)).attr('cy', y).attr('r', 5).attr('fill', 'none').attr('stroke', css('--ink')).attr('stroke-width', 1.5);
    svg.append('circle').attr('cx', xs(r.cbs)).attr('cy', y).attr('r', 5.5).attr('fill', css('--ink'));
    svg.append('path').attr('d', d3.symbol(d3.symbolDiamond, 90)()).attr('transform', `translate(${xs(r.model)},${y})`).attr('fill', css('--accent'));
    const dv = r.model / r.cbs - 1;
    svg.append('text').attr('x', W - m.r + 8).attr('y', y + 4).attr('font-size', 12).attr('font-weight', 600).style('fill', css(Math.abs(dv) <= 0.1 ? '--good' : '--warn')).text(`${dv >= 0 ? '+' : '−'}${nl(Math.abs(100 * dv))}%`);
  });
  styleAxis(svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(xs).ticks(6).tickFormat(d => nl(d) + ' m³')));
  mount(el, svg);
  $('#val-lg').innerHTML = `<span><i style="--c:var(--ink);border-radius:50%;width:10px;height:10px"></i>CBS 2022</span><span><i style="--c:transparent;border:1.5px solid var(--ink);border-radius:50%;width:10px;height:10px"></i>CBS 2021 (vóór de energiecrisis)</span><span><i style="--c:var(--accent);width:10px;height:10px;transform:rotate(45deg)"></i>Model, gewogen gemiddelde</span><span><i style="--c:var(--accent);opacity:.35"></i>Spreiding tussen de modelwoningen in het profiel</span>`;
  const errs = rows.map(r => r.model / r.cbs - 1), rms = Math.sqrt(d3.mean(errs, e => e * e));
  $('#val-n').textContent = `De tien profielen van CBS voor aardgaswoningen (oud: gebouwd tot 1992, nieuw: vanaf 1992; klein tot 100 m², middelgroot 100–150 m², groot vanaf 150 m²; rijwoningen zijn tussen-, hoek- en twee-onder-een-kapwoningen). Het model rekent per profiel alle passende modelwoningen door met een cv-ketel en de gemiddelde isolatie van het bouwjaar, gewogen naar bouwperiode en woningtype. Gemiddelde afwijking ${nl(100 * rms)}% (wortel uit het gemiddelde kwadraat). In 2022 stookten huishoudens door de hoge prijzen ongeveer 14% minder dan in 2021; het model sluit aan bij het verbruik na de crisis. Theoretische warmtebehoefte naar NTA 8800 tegenover de RVO-voorbeeldwoningen: gemiddeld ${nl(VALID.nta.length ? 100 * d3.mean(VALID.nta, r => r.model / r.rvo) : 0)}% van de RVO-waarde.`;
}
function renderMC() {
  if (!VALID) return;
  const TN = { tussen: 'Tussenwoning', hoek: 'Hoekwoning', twee1kap: 'Twee-onder-een-kap', vrijstaand: 'Vrijstaand' };
  $('#mc').innerHTML = `<table class="tbl"><thead><tr><th>Maatregel</th><th>Woning</th><th>Milieu Centraal</th><th>Model</th></tr></thead><tbody>`
    + VALID.mc.map(ms => ms.items.map((it, j) => `<tr><td>${j === 0 ? `<b>${ms.naam}</b>` : ''}</td><td>${TN[it.t]}</td><td>${nl(it.mc)} m³</td><td>${nl(it.model)} m³</td></tr>`).join('')).join('') + '</tbody></table>';
  $('#mc-n').textContent = `Besparing per jaar als een woning uit 1965–1974 zonder isolatie dit ene bouwdeel laat isoleren (dak en vloer naar Rc 3,5, spouw naar Rc 1,7), met cv-ketel en 2,7 bewoners. Milieu Centraal rekent met een standaardwoning en gemiddeld stookgedrag; het model houdt rekening met de lagere binnentemperatuur in slecht geïsoleerde woningen (prebound), waardoor de besparing in de praktijk vaak lager uitvalt.`;
}
function renderHyb() {
  if (!VALID) return;
  const h = VALID.hybride;
  $('#hyb').innerHTML = `<table class="tbl"><thead><tr><th>Kenmerk</th><th>Praktijk</th><th>Model</th></tr></thead><tbody>
    <tr><td><b>Hybride: deel van de verwarming door de warmtepomp</b><small>Installatiemonitor 3.0 (2026), ruim 6.000 woningen</small></td><td>78%</td><td>${pct(h.reductieSH)}</td></tr>
    <tr><td><b>Hybride: extra stroom per bespaarde m³ gas</b><small>Installatiemonitor, eindrapportage 2022</small></td><td>2,1 kWh</td><td>${nl(h.kwhPerM3, 1)} kWh</td></tr>
    <tr><td><b>Hybride: seizoensrendement warmtepomp</b><small>Installatiemonitor, eindrapportage 2022</small></td><td>4,3</td><td>${nl(h.spf, 1)}</td></tr>
    <tr><td><b>Hybride: gasbesparing per woning</b><small>Installatiemonitor 2022; model: eengezinswoningen 1946–1991</small></td><td>755 m³</td><td>${nl(h.besparing)} m³</td></tr>
    <tr><td><b>Netbelasting per woning, gemeten</b><small>RVO Netimpact (2025), winter 2023–24</small></td><td>1,7 kW hybride · 2,8 kW all-electric</td><td>zie Netimpact</td></tr></tbody></table>`;
  $('#hyb-n').textContent = `Het model laat de hybride warmtepomp standaard onder 0 °C overschakelen naar de ketel; daarmee komt het aandeel van de warmtepomp uit op het gemiddelde dat de Installatiemonitor mat. In de praktijk loopt dat aandeel sterk uiteen, afhankelijk van instellingen, vermogen en de temperatuur van de radiatoren.`;
}
function renderMeth() {
  const box = $('#meth'); if (box.dataset.done) return; box.dataset.done = '1';
  const GD = (() => { const Cl = M.climate(); let g = 0; for (let d = 0; d < 365; d++) g += Math.max(0, 18 - Cl.Td[d]); return Math.round(g); })();
  box.innerHTML = `
<p><strong>Weer en uurmodel.</strong> Per uur over een typisch jaar voor Eelde (synthetisch, op basis van de normalen 1991–2020: ${nl(GD)} graaddagen, 900 kWh zonnestroom per kWp, uurprijzen naar het patroon van 2025–2026). Warmteverlies per bouwdeel uit oppervlakken, Rc- en U-waarden en koudebruggen, ventilatie plus infiltratie uit de luchtdichtheid (qv10) en wind. Interne warmte van bewoners, apparaten en tapwater; zonnewarmte door ramen.</p>
<p><strong>Twee zones.</strong> Eengezinswoningen en maisonnettes hebben een woonzone beneden (20 °C bij het ontwerp) en slaapkamers boven op de ingestelde minimumtemperatuur. De zones wisselen warmte uit via de tussenvloer (U ≈ 2,3 W/m²K) en het trapgat (ongeveer 150 m³ lucht per uur). Bij vloerverwarming beneden en radiatoren boven bepaalt dus niet automatisch de radiator boven de aanvoertemperatuur: de slaapkamers krijgen warmte van beneden mee.</p>
<p><strong>Kalibratie.</strong> De rekenwaarden van het warmteverlies zijn met factor 0,80 gekalibreerd. Het stookgedrag volgt uit drie effecten: in slecht geïsoleerde woningen worden minder vertrekken en lager gestookt (prebound, zie PBL), grotere woningen hebben meer onverwarmde ruimte, en kleine huishoudens stoken minder dan grote. Warm water: 1,0 + 1,2 kWh per persoon per dag. Daarmee komt het model per CBS-profiel tot op ongeveer 10% van het gemeten verbruik (zie hierboven). Werkelijk verbruik van één huishouden kan door gedrag 30% of meer afwijken.</p>
<p><strong>Afgifte.</strong> Radiatoren uit het bouwjaar zijn gedimensioneerd op het oorspronkelijke warmteverlies (woonkamer 20 °C inclusief verlies naar boven, slaapkamers 18 °C; tot 1975 op 90/70 °C, daarna 85/65 en 80/60, 2006–2014 op 70/50, vanaf 2015 op 55/45, vanaf 2021 vloerverwarming); moderne radiatoren op 70/50 °C en LT-radiatoren op 45 °C bij het huidige verlies. De aanvoertemperatuur volgt uit de radiatorformule (exponent 1,3) met een warmtepomp-regime van 6 K tussen aanvoer en retour, getoetst aan het werkelijke (gekalibreerde) warmteverlies bij −10 °C. Vloerverwarming geeft 4,2 W/m²K, met een maximum van ongeveer 100 W/m² bij 29 °C vloertemperatuur.</p>
<p><strong>Warmtepomp en element.</strong> Rendement van lucht/water- en bodemwarmtepompen afgeleid van het Carnot-rendement, met ontdooiverlies en 10% systeemverlies; maximaal 60 °C aanvoer (hybride 55 °C). Het vermogen is het typeplaatje bij 7 °C buiten en 35 °C aanvoer, en dat is ook het maximum. Bij kou levert de warmtepomp minder: 1,5% per graad onder 7 °C en 0,6% per graad aanvoer boven 35 °C. Een warmtepomp van 8 kW levert bij −10 °C en 45 °C aanvoer dus ongeveer 5,5 kW. Advies vermogen op 90% van het werkelijke warmteverlies bij −10 °C; op de koudste uren springt het element bij. All-electric warmtepompen hebben een elektrisch element (standaard 3 kW, automatisch 6 of 9 kW als de warmtepomp bij −10 °C tekortschiet) dat bijspringt bij te weinig vermogen of als de afgifte meer dan 60 °C vraagt. Hybride standaard naar de ketel onder 0 °C.</p>
<p><strong>Rendement in de praktijk.</strong> Installatiemonitor 3.0 (RVO, Netbeheer Nederland en Techniek Nederland, 2026) meet bij ruim 6.000 woningen met een slimme meter een SCOP voor ruimteverwarming van 3,2 (all-electric, radiatoren) tot 3,8 (alleen vloerverwarming), en 3,1 tot 3,3 bij hybride warmtepompen. Labwaarden worden in de praktijk niet gehaald (pendelen, inregeling, stooklijn, overdimensionering). Het model rekent daarom met een praktijkfactor op het rendement: 0,89 bij 33 °C aanvoer tot 1,0 bij 50 °C, voor hybride warmtepompen nog 0,80 tot 0,96 extra; ook hybride warmtepompen verliezen nu rendement bij weinig deellast. Daarmee haalt het model voor vergelijkbare woningen 3,2 en 3,8 (all-electric) en 3,0 en 3,4 (hybride), en 2,7 kWh stroom per bespaarde m³ gas bij een hybride (Installatiemonitor: 2,6). Rekenvoorbeeld: een hybride die 3.000 kWh warmte levert, gebruikte in versie 2.3 ongeveer 790 kWh stroom (SCOP 3,8) en nu ongeveer 1.000 kWh (SCOP 3,0).</p>
<p><strong>Toetsing aan gemeten warmtepompwoningen.</strong> RVO (2025) meet bij all-electric woningen met 200–300 m² verliesoppervlak gemiddeld 38 kWh stroom voor de warmtepomp op een dag van 0 °C en 13 kWh bij 10 °C. Het model rekent voor vergelijkbare woningen 19 en 2 kWh: ongeveer de helft, en het stoppen met stoken ligt in het model bij een lagere buitentemperatuur. Ook de gelijktijdige piek in een week rond −1 °C ligt in het model lager: 1,8 tegenover 2,3 tot 2,8 kW per woning (all-electric) en 1,3 tegenover 1,7 kW (hybride). Het model is gekalibreerd op het gasverbruik van gemiddelde huishoudens (CBS); deelnemers aan de Installatiemonitor zijn voorlopers met grotere woningen die het hele huis continu verwarmen. Wat daarvan voor een gemiddelde woning na de overstap geldt, is nog niet bekend. Voor advies over netimpact van all-electric woningen is de uitkomst daarom een ondergrens; meting per woning (fase 1) lost dit op.</p>
<p><strong>Warm tapwater en boiler.</strong> Douchen: gemiddeld 5,7 keer per week per persoon (CBS, Watergebruik thuis 2021; kinderen 5,2), samen 80% van het warme water; de rest volgt een vast tapprofiel. Tijden per leefritme (aanname): werkenden doordeweeks vroeg, kinderen ’s avonds tussen 18:30 en 20:15, gepensioneerden later op de ochtend, in het weekend later. In de winter is het leidingwater kouder (ongeveer 6 °C in februari, 17 °C in augustus; aanname), daardoor kost warm water in februari 19% meer en in augustus 19% minder dan gemiddeld. Boilervat: 150, 200 of 300 liter op 55 °C (warmtepomp, warmtepompboiler) en 80, 120 of 150 liter op 65 °C (elektrische boiler), naar het aantal bewoners. De warmtepompboiler heeft een instelbaar compressorvermogen (standaard 0,45 kW stroom, ongeveer 1 kW warmte). Sturing: direct na gebruik bijwarmen; vanaf een vast uur tot het vat vol is (tijdklok, instelbaar); op eigen zonnestroom (bij overschot, met een reserve van 35%); of op de uurprijs (de goedkoopste uren van de dag, het vat blijft boven 25%). Eens per week een legionellaprogramma met het element. Rekenvoorbeeld: 3 bewoners, all-electric met boilervat en 10 panelen op het zuiden: direct bijwarmen haalt 17% van de stroom voor warm water uit eigen zon, op eigen zonnestroom 57%; 70% haal je met sturing op eigen zon vanaf ongeveer 19 panelen.</p>
<p><strong>Zonnepanelen.</strong> Instraling op het paneelvlak per uur (directe zon, diffuus licht en reflectie van de grond). Zuid op 35° volgt de maandopbrengst van 900 kWh per kWp per jaar (vuistregel 0,9 kWh per Wp). Oost-west op 12° (helft oost, helft west) krijgt dezelfde zon en levert 88% daarvan, meer in de ochtend en aan het eind van de middag en een lagere middagpiek (Zonneplan: oost op 15° 85% van zuid). Een uur komt niet boven 0,85 kW per kWp (omvormer, warme panelen; aanname).</p>
<p><strong>Huishoudstroom per uur.</strong> Het overige verbruik (verlichting, koelkast, tv, computers) volgt het standaardprofiel E1B 2027 van de commissie verbruiksprofielen (kleinverbruik met slimme meter, zonder zonnepanelen), per seizoen en voor werkdag, zaterdag en zondag, min wat het model apart per uur rekent (apparaten, koken, ventilatie, cv-pomp). Het totaal van een gemiddeld huishouden volgt nu het standaardprofiel binnen gemiddeld 6% per uur (was 20%: ’s nachts te laag, rond het eten 30% te hoog). Ventilatie, cv-pomp en regeling zaten ook al in het gemiddelde huishoudverbruik van Nibud en CBS en telden dubbel; het gemiddelde daarvan (360 kWh per jaar) gaat er nu af. Pompen en regeling tijdens het stoken zitten nu ook in de stroom per uur, de afname en de rekening; in versie 2.3 telden ze wel in het jaartotaal maar niet in de afname. Gas per maand volgt het standaardprofiel G1A 2027 (verschil hooguit 1,7 procentpunt per maand) en teruglevering per maand het profiel van woningen met zonnepanelen (1,2 procentpunt).</p>
<p><strong>Leefritme.</strong> Een profiel bepaalt wanneer het huishouden thuis is: werkdagen, thuisdagen, weekend en feestdagen, schoolvakanties regio Noord (2027) en vakanties van huis. Jong gezin: doordeweeks rond 17:15 thuis, vroeg eten, 3 weken weg in de zomervakantie en 1 week in de herfstvakantie. Werkend: 17:30–18:45 thuis, later eten, wassen vooral in het weekend, 3 weken vakantie. Deels thuiswerken: woensdag en vrijdag thuis. Gepensioneerd: meestal thuis, ritjes overdag, 5 weken vakantie buiten de schoolvakanties (vooral mei, juni en september). Op vakantie: auto mee, thermostaat 15 °C, alleen koelkast, vriezer en sluipverbruik (35% van een gewone dag); na terugkomst een grote laadbeurt (60% van de accu) en extra was. Het jaarverbruik voor huishouden, warm water en auto blijft het gemiddelde voor het aantal bewoners; het profiel verschuift alleen wanneer. Voor de straat (gelijktijdige belasting) is het laadpatroon ±1,5 uur uitgesmeerd, omdat niet elk huishouden met dit ritme even laat thuiskomt. Stookgedrag per profiel (bijvoorbeeld de hele dag thuis) is nog niet aangepast; het model is op gemiddeld verbruik gekalibreerd. Tijden en vakanties zijn aannames.</p>
<p><strong>Ventilatie en wtw.</strong> Mechanische afzuiging en kieren (infiltratie) tellen niet gewoon op: de afzuigventilator zuigt lucht naar binnen door dezelfde kieren. Het model telt ze daarom kwadratisch op. Bij balansventilatie komt de infiltratie er wel volledig bij, en de wtw haalt 80% van de warmte terug uit de ventilatielucht (85% van het debiet van afzuiging). In een woning met gemiddelde kierdichting (qv10 1,1) is de lekkage ongeveer even groot als de ventilatie zelf. Dan bespaart wtw tegenover gewone afzuiging maar 40 tot 50 m³ gas per jaar en kost de ventilator ongeveer 150 kWh extra. In een luchtdichte woning (qv10 0,4) is het ongeveer 95 m³. Wtw loont dus pas na kierdichting. Tegenover CO₂-gestuurde afzuiging is het verschil nog kleiner.</p>
<p><strong>Koken en apparaten.</strong> Koken, oven, vaatwasser, wasmachine en droger staan per keer in het uurmodel, op gangbare Nederlandse tijden: koken tussen 16:45 en 19:15 (verschilt per dag), vaatwasser na het eten tot 22:15 (een op de vijf keer ’s ochtends), wassen ’s ochtends, ’s middags of na het eten (weekend vooral ’s ochtends), droger direct na de was. Aantallen: 90 + 60 wasbeurten per persoon per jaar (een gemiddeld huishouden 220), 0,7 kWh per wasbeurt, 160 droogbeurten op 220 wasbeurten (condensdroger 3,0 kWh, warmtepompdroger 1,3 kWh per keer), vaatwasser 150 + 40 keer per persoon, 0,85 kWh per keer, oven 150 keer per jaar, 1 kWh. De standaardset (wasmachine, warmtepompdroger, vaatwasser, oven) zit al in het gemiddelde huishoudverbruik van Nibud en CBS; andere keuzes verhogen of verlagen het verbruik. Wasmachine op warm water: 70% van het opwarmen komt uit de cv-ketel of warmtepomp. Prijsbewust (dynamisch contract): vaatwasser met uitgestelde start tussen 20:00 en 7:00, was en droger tussen 8:00 en 20:00 op het goedkoopste moment. Het vaste contract rekent met de gewone tijden. Tijden en aandelen zijn aannames.</p>
<p><strong>Airco en koelen.</strong> Koelen met de warmtepomp (vloer 25 W/m², LT-convectoren 12 W/m²) en met een airco (instelbaar koelvermogen, binnenunits beneden en boven) rekenen per half uur in het zomermodel. De stroom daarvoor zit in de stroom per jaar, de rekening en de netimpact. Airco koelt tot 24 °C, vloerkoeling tot 25 °C; koelrendement airco ongeveer 5 bij 25 °C buiten, lager bij hitte. Verwarmen met de airco: verwarmingsvermogen 1,1 × het koelvermogen, minder bij vorst, rendement als een warmtepomp op 35 °C (seizoensgemiddeld ongeveer 4). De airco verwarmt de woonkamerzone (80% van de warmtevraag daar) met het deel van het vermogen dat beneden hangt; de rest komt van de cv-ketel of warmtepomp. Daarmee bespaart een airco van 3,5 kW in een gemiddelde eengezinswoning ongeveer een derde van het gas voor verwarming.</p>
<p><strong>Elektrische auto.</strong> Thuis geladen: km × 0,18 kWh per km (inclusief laadverlies; in de praktijk 15 tot 20 kWh per 100 km) × 85% van de kilometers thuis (81% in 2025, 87% in 2026). Het rijden verschilt per dag. De auto gaat aan de lader als er 12 kWh of meer bij moet en laadt dan vol: bij 12.000 km is dat ongeveer 2 keer per week 16 kWh, bij 28.000 km ongeveer 4 keer per week 21 kWh. Metingen bij thuisladers in 2026 geven gemiddeld 20 kWh per keer en 3,5 keer per week. Direct laden begint bij thuiskomst, meestal tussen 16:00 en 20:00. Slim laden kiest de goedkoopste uren tussen 21:00 en vertrek; omdat het rekenjaar elke nacht dezelfde prijsvorm heeft, varieert het model de volgorde licht, zoals echte nachtprijzen doen. Laadgedrag is een aanname, getoetst aan die metingen.</p>
<p><strong>Netbelasting in uren.</strong> De maat is het zwaarste uur van dezelfde woning met cv-ketel, gas koken en zonder auto, panelen en batterij. Elk uur van het jaar valt in een band: teruglevering, bijna nul (minder dan 0,05 kW), tot 1×, 1 tot 2×, 2 tot 3× of meer dan 3× die maat.</p>
<p><strong>Thuisbatterij.</strong> Laad- en ontlaadrendement elk 95% (ongeveer 90% heen en terug), 5% minimale lading en 12 W eigen verbruik. Nul-op-de-meter: laden met overschot, ontladen bij afname. Slim handelen: per dag laden in de goedkope en ontladen in de dure uren, alleen als het verschil de verliezen goedmaakt. Netbewust: per dag een drempel kiezen zodat de batterij de hoogste uren kan afvlakken; op winterdagen laden in de daluren (ook van het net), op zonnige dagen de teruglevering boven de grens opvangen. Terugverdientijd zonder rente, prijsontwikkeling of slijtage.</p>
<p><strong>Zomer.</strong> Twee zones per half uur, warmtecapaciteit 60 Wh/m²K (40 bij houten vloeren van vóór 1945). Zon door ramen (g-waarde, kozijn, invalshoek, belemmering en zonwering), zon op het dak via de zon-luchttemperatuur, interne warmte en ventilatie volgens de gekozen stand. Een gewone zomer is mei tot en met september van het typische jaar; de hittegolf telt tien dagen tot 35 °C. Risico: hoog bij meer dan 350 warme uren, meer dan 33 °C tijdens de hittegolf of zes warme nachten.</p>
<p><strong>Rekening en net.</strong> Energiebelasting 2027: € 0,1065 per kWh en € 0,7457 per m³, vermindering € 628,69, alles inclusief btw; groengasbijmenging € 0,018 per m³. Netbeheer Enexis 2027 (tariefvoorstel): € 544 stroom en € 320 gas per jaar. Geen salderen meer; terugleververgoeding vast contract 50% van het kale tarief min € 0,045 terugleverkosten. Dynamisch: uurprijzen met een dal midden op de dag en een piek in de avond, inkoopvergoeding € 0,02 per kWh. Netbelasting is de gelijktijdige piek per woning in een straat met gelijke woningen.</p>
<p><strong>Bronnen.</strong></p>
<ul class="src">
<li><a href="https://www.rvo.nl/onderwerpen/wetten-en-regels-gebouwen/voorbeeldwoningen-bestaande-bouw">RVO, Voorbeeldwoningen 2022 bestaande bouw</a></li>
<li><a href="https://www.rvo.nl/onderwerpen/wetten-en-regels-gebouwen/standaard-streefwaarden-woningisolatie">RVO, Standaard en streefwaarden woningisolatie</a></li>
<li><a href="https://www.cbs.nl/nl-nl/longread/diversen/2024/de-energierekening-januari-2024/4-verschillen-tussen-huishoudens">CBS, Energierekening januari 2024: profielen van aardgaswoningen</a></li>
<li><a href="https://www.cbs.nl/nl-nl/cijfers/detail/85140NED">CBS, Energieverbruik woningen naar type, bouwjaar en bewoning</a></li>
<li><a href="https://pbl.nl/downloads/pbl-2023-referentieverbruik-warmte-woningen-achtergrondrapport-5168pdf">PBL, Referentieverbruik warmte woningen (2023)</a></li>
<li><a href="https://www.rvo.nl/nieuws/warmtepompen-verlagen-energieverbruik">RVO, Installatiemonitor 3.0: warmtepompen verlagen energieverbruik (2026)</a></li>
<li><a href="https://gaslozewoningen.nl/wp-content/uploads/2022/01/Eindrapportage-installatiemonitor.pdf">Installatiemonitor, eindrapportage (2022)</a></li>
<li><a href="https://blaricum.bestuurlijkeinformatie.nl/Document/View/0dd0c909-6b11-438f-a228-c64f8262cca7">Gemeente Blaricum, kosten en besparing isolatiemaatregelen (kentallen Milieu Centraal)</a></li>
<li><a href="https://www.rijksoverheid.nl/onderwerpen/schoolvakanties/overzicht-schoolvakanties-per-schooljaar/overzicht-schoolvakanties-2026-2027">Rijksoverheid, schoolvakanties 2026–2027</a> en <a href="https://www.rijksoverheid.nl/themas/onderwijs/schoolvakanties/overzicht-schoolvakanties-per-schooljaar/overzicht-schoolvakanties-2027-2028">2027–2028</a></li>
<li><a href="https://www.cbs.nl/-/media/imported/documents/2001/23/index1167.pdf">CBS, vakanties van ouderen (mei en juni, deels september)</a>; <a href="https://www.cbs.nl/nl-nl/nieuws/2024/11/ruim-helft-nederlanders-werkt-weleens-thuis">CBS, thuiswerkers gemiddeld bijna twee dagen per week thuis</a></li>
<li><a href="https://www.coolblue.nl/advies/verbruik-wasmachine.html">Coolblue, verbruik wasmachine (EU-label: 220 wasbeurten per jaar)</a>; <a href="https://pure-energie.nl/kennisbank/verbruik-wasmachine/">Pure Energie, verbruik per wasbeurt</a>; <a href="https://www.cbs.nl/nl-nl/longread/aanvullende-statistische-diensten/2022/watergebruik-thuis--wgt---2021/9-de-was-machine--">CBS, Watergebruik thuis 2021</a></li>
<li><a href="https://www.zonneplan.nl/energie/besparen/hoeveel-stroom-verbruikt-een-wasdroger">Zonneplan, verbruik wasdroger per type (160 droogbeurten)</a>; <a href="https://slimster.nl/wasdrogers/advies/wat-verbruikt-een-wasdroger/">Slimster, verbruik per droogbeurt</a></li>
<li><a href="https://www.coolblue.nl/advies/verbruik-vaatwasser.html">Coolblue, verbruik vaatwasser (EU-label: 280 beurten)</a>; <a href="https://www.anwb.nl/energie/energieverbruik/hoeveel-stroom-verbruikt-een-vaatwasser">ANWB, vaatwasser gemiddeld 230 kWh</a>; <a href="https://www.keuze.nl/energie/stroomverbruik-berekenen/vaatwasser">Keuze.nl, verbruik per programma</a></li>
<li><a href="https://id.nl/energie-en-klimaat/elektriciteit/energiezuinigheid/zo-kies-je-de-zuinigste-huishoudelijke-apparatuur-in-huis">ID.nl, verbruik per apparaat volgens de Rijksoverheid (oven 150 kWh)</a></li>
<li><a href="https://www.consumentenbond.nl/warmtepomp/airco-kopen">Consumentenbond, airco kopen (SEER en SCOP)</a>; <a href="https://slimster.nl/airco/verwarmen-met-airco-en-zonnepanelen/">Slimster, verwarmen met een airco</a></li>
<li><a href="https://edge.sitecorecloud.io/bdrthermea1-platform-production-864a/media/Project/RemehaNL/RemehaNL/Documentatie/Prijslijsten/Product-prijslijst/05_Warmtepompen-voor-de-woningbouw_300125_online.pdf">Remeha, prijslijst warmtepompen 2025 (vermogen bij +7 en +2 °C)</a></li>
<li><a href="https://www.rvo.nl/sites/default/files/2025-09/Nationaal%20Laadonderzoek%202025.pdf">RVO, ElaadNL en VER, Nationaal Laadonderzoek 2025</a> en <a href="https://elaad.nl/wp-content/uploads/downloads/Nationaal-Laadonderzoek-2026.pdf">2026</a></li>
<li><a href="https://www.anwb.nl/energie/energieverbruik/hoeveel-stroom-verbruikt-een-elektrische-auto">ANWB, Hoeveel stroom verbruikt een elektrische auto</a>; <a href="https://publications.tno.nl/publication/34637385/ASSFmq/TNO-2020-R11664.pdf">TNO, praktijkverbruik personenauto’s (2020)</a></li>
<li><a href="https://joulo.nl/blog/thuislaadcurve-nederland-2026">Joulo, De echte thuislaadcurve van Nederland (2026)</a>; <a href="https://joulo.nl/onderzoek/laadstation-stilstand">Joulo, Thuislaadstation staat 18 tot 20 uur per dag stil (2026)</a></li>
<li><a href="https://elaad.nl/wp-content/uploads/downloads/Rapport_Outlook_Laadprofielen.pdf">ElaadNL, Outlook laadprofielen personenauto’s (2023)</a></li>
<li><a href="https://www.rvo.nl/sites/default/files/2025-02/Rapport-Netimpact-woningen-met-warmtepomp.pdf">RVO, Netimpact woningen met warmtepomp (2025)</a></li>
<li><a href="https://energiedatawijzer.nl/onderwerpen/profielen/">Energiedatawijzer, standaardprofielen elektriciteit en aardgas 2027 (commissie verbruiksprofielen)</a></li>
<li><a href="https://www.cbs.nl/nl-nl/longread/aanvullende-statistische-diensten/2022/watergebruik-thuis--wgt---2021/6-de-douche">CBS, Watergebruik thuis 2021: de douche</a>; <a href="https://longreads.cbs.nl/the-netherlands-in-numbers-2023/how-many-litres-of-water-do-we-use-per-day/">CBS, douchebeurten per week naar leeftijd</a></li>
<li><a href="https://www.zonneplan.nl/kenniscentrum/zonnepanelen/beste-richting/zonnepanelen-op-het-oosten/">Zonneplan, rendement per richting en hellingshoek</a>; <a href="https://www.zonneplan.nl/kenniscentrum/zonnepanelen/opbrengst">Zonneplan, hellingshoek oost-west 10–13°</a>; <a href="https://www.stimular.nl/maatregelen/zonnepanelen">Stimular, vuistregel 0,9 kWh per Wp</a></li>
<li><a href="https://www.rvo.nl/sites/default/files/2026-10/Wat-kan-wel-met-een-1-fase-stroomaansluiting.pdf">RVO, Wat kan wel met een 1-fase stroomaansluiting (2026)</a></li>
<li><a href="https://ruimtelijkeadaptatie.nl/publish/pages/183557/woning_hitte_proef_2019.pdf">HvA, Woning hitteproef 2019</a></li>
<li><a href="https://www.hva.nl/binaries/content/assets/subsites/city-net-zero/hitte-symposium/202306_27_raak_hitte_congres.pdf">HvA, RAAK Hitte in de woning (2023)</a></li>
<li><a href="https://www.energievergelijk.nl/onderwerpen/thuisbatterij">Energievergelijk, Kosten thuisbatterij</a></li>
<li><a href="https://www.rijksoverheid.nl/onderwerpen/energie-thuis/salderingsregeling">Rijksoverheid, Salderingsregeling stopt per 2027</a></li>
<li><a href="https://www.keuze.nl/nieuws/energiebelasting-2027-stijgt-toch">Keuze.nl, Energiebelasting 2027 (Belastingplan 2027)</a></li>
<li><a href="https://selectra.nl/energie/nieuws/netbeheerkosten-2027-per-netbeheerder">Selectra, Netbeheerkosten 2027 per netbeheerder</a></li>
<li><a href="https://www.keuze.nl/energie/Energietarieven">Keuze.nl, Energietarieven november 2026</a></li>
<li><a href="https://www.cbs.nl/nl-nl/cijfers/detail/85592NED">CBS, Gemiddelde energietarieven voor consumenten</a></li>
</ul>`;
}

// ---------------- start ----------------
buildTabs();
buildAll();
setTab((location.hash || '').replace('#', '') || 'overzicht', false);
update();
let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (last) renderTab(); }, 150); });
try { new MutationObserver(() => { if (last) renderAll(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); } catch (e) {}
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (last) renderAll(); }); } catch (e) {}
{ const v = document.getElementById('versie'); if (v && M.MODEL_VERSIE) v.textContent = 'Modelversie ' + M.MODEL_VERSIE; }
})();
