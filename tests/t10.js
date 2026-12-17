// Plausibiliteitstoets netimpact: laadgedrag auto, uurprofiel, banden en aansluitingstoets.
// Doel: fouten zoals "de auto laadt elke dag precies één uur om 3:00" automatisch vinden.
// Draaien: node tests/t10.js   (stopt met foutcode 1 als een controle faalt)
const M = require('../model.js');
let fails = 0, n = 0;
const ok = (cond, lab, info) => { n++; if (!cond) { fails++; console.log('FOUT  ', lab, info === undefined ? '' : info); } };
const info = (...a) => console.log('      ', ...a);
const corr = (a, b) => { const k = a.length, ma = a.reduce((x, y) => x + y) / k, mb = b.reduce((x, y) => x + y) / k; let s = 0, sa = 0, sb = 0; for (let i = 0; i < k; i++) { s += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2; } return s / Math.sqrt(sa * sb); };

// ---------- A. laadgedrag elektrische auto ----------
console.log('A. Laadgedrag elektrische auto');
for (const mode of ['direct', 'slim']) for (const kw of [3.7, 11]) for (const km of [6000, 12000, 25000]) {
  const lab = `${mode} ${kw} kW ${km} km:`;
  const S = M.evSchedule({ ev: true, evKm: km, evKw: kw, evMode: mode });
  const verwacht = km * M.EV_KWH_KM * M.EV_THUIS;
  ok(Math.abs(S.kwh / verwacht - 1) < 0.01, lab + ' jaarenergie = km × 0,18 × 0,85', `${S.kwh.toFixed(0)} tegen ${verwacht.toFixed(0)}`);
  let mx = 0; for (const v of S.hourly) if (v > mx) mx = v;
  ok(mx <= kw + 1e-6, lab + ' nooit meer dan het laadvermogen per uur', mx.toFixed(2));
  ok(S.perWeek <= 7, lab + ' hoogstens één laadbeurt per dag', S.perWeek.toFixed(2));
  // geen streep: per uur van de dag laadt de auto niet op (bijna) alle dagen. Bij 3,7 kW en veel km is vaak laden onvermijdelijk.
  const fr = new Array(24).fill(0); for (let i = 0; i < 8760; i++) if (S.hourly[i] > 0.01) fr[i % 24]++;
  const maxFr = Math.max(...fr) / 365, grens = kw >= 11 ? 0.45 : 0.6;
  ok(maxFr <= grens, lab + ` geen dagelijkse streep (max ${Math.round(grens * 100)}% van de dagen in hetzelfde uur)`, `${Math.round(maxFr * 100)}% om ${fr.indexOf(Math.max(...fr))}:00`);
  const tot = S.avg.reduce((a, b) => a + b), prof = Array.from(S.avg, x => x / tot);
  if (mode === 'slim') { let nacht = 0; for (let h = 0; h < 24; h++) if (h >= 21 || h < 9) nacht += prof[h]; ok(nacht >= 0.9, lab + ' slim: minstens 90% van de energie tussen 21:00 en 9:00', (nacht * 100).toFixed(0) + '%'); }
  if (km === 12000) { const r = corr(prof, mode === 'slim' ? M.P_EV_SLIM_DIV : M.P_EV_DIV); ok(r >= (mode === 'slim' ? 0.7 : 0.8), lab + ' dagprofiel past bij het straatprofiel in het model', 'r = ' + r.toFixed(2)); }
}
{ // vergelijking met meetdata thuisladen 2026 (Joulo): ~80–90 kWh per week per actief laadstation, gemiddeld 20 kWh per sessie, mediaan 3,5 sessies per week
  const S = M.evSchedule({ ev: true, evKm: 28000, evKw: 11, evMode: 'direct' });
  info(`28.000 km (≈ ${Math.round(S.kwh / 52.14)} kWh per week): ${S.perWeek.toFixed(1)} sessies per week, gemiddeld ${S.kwhSessie.toFixed(1)} kWh, mediaan ${S.mediaanSessie.toFixed(1)} kWh per sessie`);
  ok(S.perWeek >= 3 && S.perWeek <= 5, 'sessies per week bij 28.000 km tussen 3 en 5 (meting: mediaan 3,5, gemiddeld ≈ 4,3)', S.perWeek.toFixed(2));
  ok(S.kwhSessie >= 16 && S.kwhSessie <= 24, 'kWh per sessie bij 28.000 km tussen 16 en 24 (meting: gemiddeld 20)', S.kwhSessie.toFixed(1));
}
{ // simulatie gebruikt het laadschema, ook bij steekproefdagen (stride)
  const c = M.defaultCfg('tussen', '1965-1974', { system: 'ae_lucht', tapwater: 'wpvat', koken: 'inductie', ev: true, evKm: 15000, evMode: 'slim' });
  const R1 = M.simulate(c), R3 = M.simulate(c, { stride: 3 }), S = M.evSchedule(c);
  ok(Math.abs(R1.eEV - S.kwh) < 0.5, 'simulatie: stroom auto = laadschema', `${R1.eEV.toFixed(0)} / ${S.kwh.toFixed(0)}`);
  ok(Math.abs(R3.eEV / R1.eEV - 1) < 0.01, 'simulatie met steekproefdagen: stroom auto binnen 1%', `${R3.eEV.toFixed(0)} / ${R1.eEV.toFixed(0)}`);
}

// ---------- B. uurprofiel en aansluiting ----------
console.log('B. Uurprofiel, banden en aansluitingstoets');
const CASES = [];
for (const t of ['tussen', 'vrijstaand', 'galerij']) for (const p of ['1946-1964', '1975-1991', '2015-2020'])
  for (const v of [
    { system: 'cv' },
    { system: 'hybride' },
    { system: 'ae_lucht', tapwater: 'wpvat', koken: 'inductie' },
    { system: 'ae_lucht', tapwater: 'wpvat', koken: 'inductie', panelen: 10, ev: true, evKm: 25000, evMode: 'slim' },
    { system: 'ae_lucht', tapwater: 'eboiler', koken: 'inductie', panelen: 10, ev: true, evKm: 12000, evKw: 11, evMode: 'direct', batKwh: 10, batMode: 'piek' },
    { system: 'ae_bodem', tapwater: 'wpvat', koken: 'inductie', panelen: 14, batKwh: 10, batMode: 'nom', ev: true, evKw: 3.7, evMode: 'slim' }
  ]) CASES.push([t, p, v]);
const strepen = {};
let peakOver = [], batNote = [];
for (const [t, p, v] of CASES) {
  const c = M.defaultCfg(t, p, v), lab = `${t} ${p} ${JSON.stringify(v)}`;
  const R = M.simulate(c, { keepHourly: true }), hv = R.hourly;
  let imp = 0, exp = 0, mx = 0; for (const x of hv) { if (x >= 0) imp += x; else exp -= x; if (x > mx) mx = x; }
  ok(Math.abs(imp - R.imp) <= 0.005 * Math.max(1, R.imp) && Math.abs(exp - R.exp) <= 0.005 * Math.max(1, R.exp), lab + ': uurwaarden tellen op tot jaarafname en -teruglevering');
  // banden: tellen op tot 8.760 uur; de referentie (cv-woning) zit per definitie het hele jaar in 'tot 1×'
  const R0 = M.simulate(M.refNetCfg(c), { keepHourly: true }), B = M.netBanden(hv, R0.hourly), B0 = M.netBanden(R0.hourly, R0.hourly);
  const som = Object.values(B.banden).reduce((a, b) => a + b, 0);
  ok(som === 8760, lab + ': banden tellen op tot 8.760 uur', som);
  ok(B0.banden.x1 === 8760, 'referentie zelf: alle uren tot 1×', JSON.stringify(B0.banden));
  ok(B.boven[0] === B.banden.x2 + B.banden.x3 + B.banden.xMeer, lab + ': uren boven 1× kloppen met de banden');
  ok(R0.gasTot > 0 && !R0.ev && R0.pv === 0, 'referentie is een gaswoning zonder auto en panelen');
  // aansluitingstoets: het zwaarste uur van het jaar (uurgemiddelde) mag niet boven wat er tegelijk aan kan staan uitkomen
  // (zonder de aftrek voor een netbewuste batterij: die is niet elk uur van het jaar beschikbaar, zie meldingen hieronder)
  const G = M.gridDay(c, 'koud'), bruto = G.inst.totaal - (G.inst.batterij || 0);
  if (mx > bruto + 0.3) peakOver.push(`${lab}: zwaarste uur ${mx.toFixed(1)} kW > aansluitingstoets ${bruto.toFixed(1)} kW (${G.instMoment})`);
  if (G.inst.batterij && mx > G.inst.totaal + 0.3) batNote.push(`${t} ${p}: toets rekent ${(-G.inst.batterij).toFixed(1)} kW batterij af tot ${G.inst.totaal.toFixed(1)} kW, maar het zwaarste uur is ${mx.toFixed(1)} kW`);
  if (c.ev) ok((G.inst.auto || 0) > 0, lab + ': aansluitingstoets telt de laadpaal mee (ook bij slim laden)');
  // streepdetector: een uur van de dag dat op meer dan 80% van de dagen minstens 1 kW boven beide buren ligt
  for (let h = 0; h < 24; h++) {
    let k = 0; for (let d = 0; d < 365; d++) { const i = d * 24 + h, a = hv[(i + 8759) % 8760], b = hv[(i + 1) % 8760]; if (hv[i] - Math.max(a, b) > 1) k++; }
    if (k / 365 > 0.8) { const key = `${v.tapwater || 'combi'} om ${h}:00`; strepen[key] = (strepen[key] || 0) + 1; }
  }
}
ok(peakOver.length === 0, 'zwaarste uur ≤ aansluitingstoets', '\n        ' + peakOver.slice(0, 8).join('\n        ') + (peakOver.length > 8 ? `\n        … en nog ${peakOver.length - 8}` : ''));
for (const x of batNote) info('let op, batterij in de aansluitingstoets: ' + x);
// bekende vaste tijden (timer): losse warmtepompboiler midden op de dag, e-boiler op nachtstroom. Andere strepen zijn een fout.
const TOEGESTAAN = /^wpboiler om 1[0-6]:00$|^eboiler om (23|0|1|2|3|4):00$/;
for (const [k, c] of Object.entries(strepen)) { if (TOEGESTAAN.test(k)) info(`vaste tijd (timer, bewust): ${k} in ${c} gevallen`); else ok(false, 'onverklaarde dagelijkse streep', `${k} in ${c} gevallen`); }


// ---------- C. vermogen warmtepomp, element, apparaten, airco en koelen ----------
console.log('C. Warmtepomp, element, apparaten, airco en koelen');
{ // nooit meer dan het typeplaatje
  let mx = 0; for (let te = -20; te <= 25; te += 0.5) for (let ts = 25; ts <= 60; ts += 1) mx = Math.max(mx, M.capAir(8000, te, ts), M.capGround(8000, ts));
  ok(mx <= 8000 + 1e-6, 'vermogen warmtepomp nooit boven het typeplaatje (8 kW)', (mx / 1000).toFixed(2) + ' kW');
}
{ // element 'geen': instelling 'ook onder 0 °C' mag niets veranderen
  const b = M.defaultCfg('tussen', '1965-1974', { system: 'ae_lucht', tapwater: 'wpvat', koken: 'inductie', hpKw: 4, elementKw: 0 });
  const r = ['tekort', -5, 0].map(e => M.simulate(Object.assign({}, b, { elOnder: e })));
  ok(r.every(x => Math.abs(x.eTot - r[0].eTot) < 0.01 && Math.abs(x.unmetKWh - r[0].unmetKWh) < 0.01), 'zonder element: elementinstelling verandert stroom en tekort niet', r.map(x => x.eTot.toFixed(0)).join(' / '));
  const g = ['tekort', -5, 0].map(e => M.gridDay(Object.assign({}, b, { elOnder: e }), 'koud').peakDiv);
  ok(g.every(x => Math.abs(x - g[0]) < 1e-6), 'zonder element: elementinstelling verandert de netpiek niet', g.map(x => x.toFixed(2)).join(' / '));
}
for (const p of [1, 2, 3, 5]) { // apparaten: standaardset telt op tot het gemiddelde huishoudverbruik, jaartotalen kloppen
  const c = M.defaultCfg('tussen', '1975-1991', { personen: p, koken: 'inductie' });
  const R = M.simulate(c);
  ok(Math.abs(R.eBase + R.eApp + M.INST_GEM - M.huishoudStroom(p)) < 1, `${p} pers.: overig + apparaten + gemiddelde installatie = gemiddeld huishoudverbruik`, `${(R.eBase + R.eApp + M.INST_GEM).toFixed(0)} / ${M.huishoudStroom(p).toFixed(0)}`);
  ok(Math.abs(R.eKook - M.kookElKWh(p)) < 1, `${p} pers.: inductie per jaar`, R.eKook.toFixed(0));
}
{
  const base = M.defaultCfg('tussen', '1975-1991', { koken: 'inductie' });
  const kw = M.appKWhYear(Object.assign({}, base, { droger: 'condens' })), kw2 = M.appKWhYear(Object.assign({}, base, { droger: 'geen' }));
  ok(kw.droog > 400 && kw.droog < 700 && kw2.droog === 0, 'condensdroger 400–700 kWh per jaar (praktijk ca. 560), geen droger 0', kw.droog.toFixed(0));
  const S = M.appSchedule(base), Sp = M.appSchedule(Object.assign({}, base, { apparaten: 'prijs' }));
  const share = (arr, f) => { let a = 0, t = 0; for (let i = 0; i < 8760; i++) { t += arr[i]; if (f(i % 24)) a += arr[i]; } return a / t; };
  ok(share(S.A.kook, h => h >= 17 && h < 20) > 0.7, 'koken: meer dan 70% tussen 17:00 en 20:00', (100 * share(S.A.kook, h => h >= 17 && h < 20)).toFixed(0) + '%');
  let mx = 0; for (let i = 0; i < 8760; i++) mx = Math.max(mx, S.A.kook[i] + S.A.oven[i]);
  ok(mx > 0.6 && mx < 3.5, 'koken en oven: hoogste uur tussen 0,6 en 3,5 kWh (geen uitgesmeerd gemiddelde)', mx.toFixed(2));
  ok(share(Sp.A.vaat, h => h >= 20 || h < 8) > 0.9, 'prijsbewust: vaatwasser tussen 20:00 en 8:00', (100 * share(Sp.A.vaat, h => h >= 20 || h < 8)).toFixed(0) + '%');
  ok(share(Sp.A.was, h => h >= 8 && h < 22) > 0.95, 'prijsbewust: wasmachine overdag', (100 * share(Sp.A.was, h => h >= 8 && h < 22)).toFixed(0) + '%');
  const tot = o => Object.values(o.A).reduce((a, arr) => a + arr.reduce((x, y) => x + y, 0), 0);
  ok(Math.abs(tot(S) - tot(Sp)) < 1, 'prijsbewust verschuift alleen, het verbruik blijft gelijk', tot(S).toFixed(0) + ' / ' + tot(Sp).toFixed(0));
  const ww = M.simulate(Object.assign({}, base, { wasmachine: 'warmwater', system: 'cv', tapwater: 'combi' })), wn = M.simulate(Object.assign({}, base, { system: 'cv', tapwater: 'combi' }));
  ok(ww.eApp < wn.eApp && ww.gasDHW > wn.gasDHW, 'wasmachine op warm water: minder stroom, meer gas voor warm water', `${(wn.eApp - ww.eApp).toFixed(0)} kWh minder, ${(ww.gasDHW - wn.gasDHW).toFixed(0)} m³ meer`);
}
{ // airco en koelen zitten in stroom en rekening
  const b = M.defaultCfg('twee1kap', '1975-1991', {});
  const R0 = M.simulate(b), Ra = M.simulate(Object.assign({}, b, { airco: true, aircoKw: 3.5 })), Rh = M.simulate(Object.assign({}, b, { airco: true, aircoKw: 3.5, aircoVerwarmen: true }));
  const Sa = M.summerSim(Object.assign({}, b, { airco: true, aircoKw: 3.5 }), 'normaal');
  ok(Math.abs(Ra.eKoel - Sa.coolEl) < 0.5 && Ra.eKoel > 10, 'koelstroom airco zit in de jaarsimulatie (en dus de rekening)', `${Ra.eKoel.toFixed(0)} / ${Sa.coolEl.toFixed(0)} kWh`);
  ok(Math.abs(Ra.gasTot - R0.gasTot) < 0.5, 'airco alleen koelen: gas gelijk');
  const besp = 1 - Rh.gasSH / R0.gasSH;
  ok(besp > 0.15 && besp < 0.5, 'airco verwarmt woonkamer: 15–50% minder gas voor verwarming (praktijk: tot ca. 35%)', (100 * besp).toFixed(0) + '%');
  ok(Rh.eAirco > 0 && Rh.qAirco / Rh.eAirco > 3 && Rh.qAirco / Rh.eAirco < 5, 'airco verwarmen: seizoensrendement 3–5', (Rh.qAirco / Rh.eAirco).toFixed(2));
  const G = M.gridDay(Object.assign({}, b, { airco: true, aircoVerwarmen: true }), 'koud');
  ok(G.parts.airco.some(x => x > 0) && (G.inst.airco || 0) > 0, 'airco verwarmen zit in het dagprofiel en de aansluitingstoets');
  const P = M.gridProfile(b, M.prep(b), M.coldDay(-7), 'koud');
  let maxd = 0; for (let h = 0; h < 24; h++) { const sm = Object.entries(P.parts).reduce((a, [k, v]) => a + (k === 'zon' || k === 'batterij' ? v[h] : v[h]), 0); maxd = Math.max(maxd, Math.abs(sm - P.div[h])); }
  ok(maxd < 1e-6, 'dagprofiel: delen tellen op tot het totaal', maxd.toExponential(1));
}


// ---------- D. leefritme (gebruiksprofielen) ----------
console.log('D. Leefritme');
{
  const base = { type: 'twee1kap', period: '1975-1991' };
  const ref = M.simulate(M.defaultCfg('twee1kap', '1975-1991', { system: 'ae_lucht', tapwater: 'wpvat', koken: 'inductie', ev: true, evKm: 15000, personen: 3 }));
  for (const pr of M.PROFIEL_KEYS.filter(k => k !== 'gemiddeld')) {
    const K = M.kalender(pr), lab = pr + ':';
    const c = M.defaultCfg('twee1kap', '1975-1991', { system: 'ae_lucht', tapwater: 'wpvat', koken: 'inductie', ev: true, evKm: 15000, personen: 3, profiel: pr });
    const R = M.simulate(c, { keepHourly: true }), S = M.evSchedule(c), A = M.appSchedule(c);
    ok(Math.abs(S.kwh / M.evYearKWh(c) - 1) < 0.01, lab + ' auto: jaarenergie gelijk aan km × 0,18 × 0,85', S.kwh.toFixed(0));
    ok(Math.abs(R.eBase - ref.eBase) < 1 && Math.abs(R.eApp - ref.eApp) < 1 && Math.abs(R.qDHW - ref.qDHW) < 1, lab + ' huishouden, apparaten en warm water per jaar gelijk aan gemiddeld', `${R.eBase.toFixed(0)} / ${R.eApp.toFixed(0)} / ${R.qDHW.toFixed(0)}`);
    let evWeg = 0, appWeg = 0, nWeg = 0; for (let d = 0; d < 365; d++) if (K.type[d] === 'weg') { nWeg++; for (let h = 0; h < 24; h++) { evWeg += S.hourly[d * 24 + h]; appWeg += A.app[d * 24 + h] + A.A.kook[d * 24 + h]; } }
    ok(nWeg > 14 && evWeg === 0, lab + ' op vakantie laadt de auto niet thuis', `${nWeg} dagen weg, ${evWeg.toFixed(1)} kWh`);
    ok(appWeg < 3, lab + ' op vakantie draaien de apparaten niet (hooguit uitloop van de avond ervoor)', appWeg.toFixed(1) + ' kWh');
    const terug = []; for (let d = 0; d < 365; d++) if (K.terug[d]) terug.push(d);
    ok(terug.every(d => S.sessions.some(x => x.d === d && x.E > 25)), lab + ' na terugkomst een grote laadbeurt (> 25 kWh)', terug.map(d => (S.sessions.find(x => x.d === d) || { E: 0 }).E.toFixed(0)).join(', '));
    ok(R.qSH <= ref.qSH + 1 && R.qSH > ref.qSH * 0.97, lab + ' verwarming: hooguit 3% minder door de thermostaat op vakantie', `${R.qSH.toFixed(0)} / ${ref.qSH.toFixed(0)} kWh`);
    if (pr === 'pensioen') {
      ok([...Array(365).keys()].every(d => K.type[d] !== 'weg' || !M.SCHOOLVAK.has(d)), lab + ' vakanties buiten de schoolvakanties');
      const byH = new Array(24).fill(0); for (let i = 0; i < 8760; i++) byH[i % 24] += S.hourly[i];
      const dag = byH.slice(10, 17).reduce((a, b) => a + b) / byH.reduce((a, b) => a + b);
      ok(dag > 0.35, lab + ' direct laden: meer dan 35% overdag (10–17 uur)', (100 * dag).toFixed(0) + '%');
    }
    if (pr === 'gezin') {
      ok([...Array(365).keys()].every(d => K.type[d] !== 'weg' || M.SCHOOLVAK.has(d)), lab + ' vakanties binnen de schoolvakanties');
      const werk = S.sessions.filter(x => K.type[x.d] === 'werk' && !K.vertrek[x.d]), op = werk.filter(x => x.t0 % 24 >= 17 && x.t0 % 24 <= 17.6);
      ok(werk.length > 20 && op.length / werk.length > 0.95, lab + ' doordeweeks laden start tussen 17:00 en 17:36', `${op.length} van ${werk.length}`);
    }
  }
  const G0 = M.gridDay(M.defaultCfg('tussen', '1975-1991', { ev: true }), 'koud').peakDiv, Gg = M.gridDay(M.defaultCfg('tussen', '1975-1991', { ev: true, profiel: 'gezin', personen: 4 }), 'koud').peakDiv;
  ok(Gg > G0 && Gg < G0 + 1.5, 'straat met jonge gezinnen: hogere maar geen absurde avondpiek', `${G0.toFixed(2)} → ${Gg.toFixed(2)} kW`);
}

console.log(`\n${n} controles, ${fails} fout`);
process.exit(fails ? 1 : 0);
