// tests/t11.js — toetsen versie 2.4.0: standaardprofielen 2027, Installatiemonitor 3.0, RVO netimpact, nieuwe functies
// Gebruik: node tests/t11.js   (grenzen staan bij elke toets; INFO-regels tellen niet mee)
const M = require('../model.js');
const REF = require('./ref_profielen.json');
let n = 0, fout = 0;
const ok = (c, lab, info) => { n++; if (!c) fout++; console.log((c ? 'ok     ' : 'FOUT   ') + lab + (info ? '  ' + info : '')); };
const info = (lab, v) => console.log('INFO   ' + lab + '  ' + v);
const MDAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const monthOf = (() => { const a = new Int8Array(8760); let i = 0; for (let m = 0; m < 12; m++) for (let k = 0; k < MDAYS[m] * 24; k++) a[i++] = m; return a; })();
const corr = (a, b) => { const ma = a.reduce((x, y) => x + y, 0) / a.length, mb = b.reduce((x, y) => x + y, 0) / b.length; let s = 0, sa = 0, sb = 0; for (let i = 0; i < a.length; i++) { s += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2; } return s / Math.sqrt(sa * sb); };

console.log('A. Huishoudstroom tegenover het standaardprofiel E1B 2027');
{
  // gemiddeld huishouden: cv-ketel, geen panelen of auto, half gas en half inductie, huishoudgrootte volgens CBS (aanname 38/33/12/12/5%)
  const h = new Float64Array(8760);
  for (const koken of ['gas', 'inductie']) for (const [p, w] of [[1, 0.38], [2, 0.33], [3, 0.12], [4, 0.12], [5, 0.05]]) {
    const R = M.simulate(M.defaultCfg('tussen', '1975-1991', { system: 'cv', tapwater: 'combi', panelen: 0, ev: false, koken, personen: p }), { keepHourly: true });
    for (let i = 0; i < 8760; i++) h[i] += 0.5 * w * R.hourly[i];
  }
  const masks = [[[0, 1, 10, 11], false], [[0, 1, 10, 11], true], [[5, 6, 7], false], [[5, 6, 7], true]];
  const mod = [];
  for (const [mons, wk] of masks) for (let hr = 0; hr < 24; hr++) { let s = 0, c = 0; for (let d = 0; d < 365; d++) { const dow = (d + 4) % 7; if (!mons.includes(monthOf[d * 24]) || (dow >= 5) !== wk) continue; s += h[d * 24 + hr]; c++; } mod.push(s / c); }
  const mm = mod.reduce((a, b) => a + b, 0) / mod.length, m1 = mod.map(x => x / mm), ref = REF.e1b_dag.waarden;
  const r = corr(m1, ref), mad = m1.reduce((a, x, i) => a + Math.abs(x - ref[i]) / ref[i], 0) / ref.length;
  const nacht = (m1[3] + m1[4] + m1[5]) / (ref[3] + ref[4] + ref[5]), avond = (m1[17] + m1[18]) / (ref[17] + ref[18]);
  ok(r >= 0.93, 'dagprofiel (4 × 24 uur) correlatie ≥ 0,93', r.toFixed(3));
  ok(mad <= 0.10, 'gemiddelde afwijking per uur ≤ 10%', (100 * mad).toFixed(1) + '%');
  ok(Math.abs(nacht - 1) <= 0.15, 'winternacht 3–6 uur binnen 15%', nacht.toFixed(2) + '×');
  ok(Math.abs(avond - 1) <= 0.15, 'winteravond 17–19 uur binnen 15%', avond.toFixed(2) + '×');
  const tot = h.reduce((a, b) => a + b, 0), mf = Array.from({ length: 12 }, (_, m) => { let s = 0; for (let i = 0; i < 8760; i++) if (monthOf[i] === m) s += h[i]; return s / tot / (MDAYS[m] / 365); });
  const dm = Math.max(...mf.map((x, m) => Math.abs(x - REF.e1b_maand[m])));
  ok(dm <= 0.08, 'maandfactoren binnen 0,08', dm.toFixed(3));
}

console.log('B. Gas en teruglevering per maand tegenover G1A en E1B (met zonnepanelen) 2027');
{
  const g = new Float64Array(12); let n2 = 0;
  for (const t of M.TYPE_KEYS) for (const p of M.PERIODS) { if (p === '2015-2020' || p === '2021+') continue;
    const R = M.simulate(M.defaultCfg(t, p, { system: 'cv', tapwater: 'combi', koken: 'gas' }), { stride: 1 }); R.monthly.forEach((x, m) => { g[m] += x.gas / R.gasTot; }); n2++; }
  const gm = Array.from(g, x => x / n2), r = corr(gm, REF.g1a_maand), dmax = Math.max(...gm.map((x, m) => Math.abs(x - REF.g1a_maand[m])));
  ok(r >= 0.98, 'gas per maand: correlatie met G1A ≥ 0,98', r.toFixed(4));
  ok(dmax <= 0.025, 'gas per maand: afwijking ≤ 2,5 procentpunt', (100 * dmax).toFixed(1) + ' pp');
  info('zomer (jun–aug) aandeel gas', `model ${(100 * (gm[5] + gm[6] + gm[7])).toFixed(1)}%, G1A ${(100 * (REF.g1a_maand[5] + REF.g1a_maand[6] + REF.g1a_maand[7])).toFixed(1)}%`);
  const ex = new Array(12).fill(0);
  for (const r2 of ['zuid', 'oostwest']) { const R = M.simulate(M.defaultCfg('tussen', '1975-1991', { panelen: 10, pvRichting: r2 })); R.monthly.forEach((x, m) => { ex[m] += x.exp; }); }
  const se = ex.reduce((a, b) => a + b, 0), em = ex.map(x => x / se), de = Math.max(...em.map((x, m) => Math.abs(x - REF.e1b_teruglevering_maand[m])));
  ok(de <= 0.025, 'teruglevering per maand: afwijking ≤ 2,5 procentpunt van E1B_AMI_I', (100 * de).toFixed(1) + ' pp');
}

console.log('C. Warmtepompen tegenover Installatiemonitor 3.0 (2026)');
{
  const set = [['tussen', '1965-1974'], ['tussen', '1975-1991'], ['tussen', '1992-2005'], ['hoek', '1965-1974'], ['hoek', '1975-1991'], ['hoek', '1992-2005'], ['twee1kap', '1965-1974'], ['twee1kap', '1975-1991'], ['twee1kap', '1992-2005'], ['vrijstaand', '1965-1974'], ['vrijstaand', '1975-1991'], ['vrijstaand', '1992-2005']];
  const scop = (sys, afg) => { let s = 0, kpm = 0; for (const [t, p] of set) { const c = M.defaultCfg(t, p, { system: sys, afgifte: afg, tapwater: sys === 'hybride' ? 'combi' : 'wpvat', panelen: 0 }); const R = M.simulate(c, { stride: 3 }); s += R.qHP / (R.eHP + R.eBackup); if (sys === 'hybride') { const R0 = M.simulate(Object.assign({}, c, { system: 'cv' }), { stride: 3 }); kpm += R.eHP / (R0.gasTot - R.gasTot); } } return [s / set.length, kpm / set.length]; };
  const [aeR] = scop('ae_lucht', 'bestaand'), [aeV] = scop('ae_lucht', 'vv'), [hyR, kpm] = scop('hybride', 'bestaand'), [hyV] = scop('hybride', 'vv');
  ok(Math.abs(aeR - 3.2) <= 0.15, 'SCOP all-electric, radiatoren 3,2 ± 0,15', aeR.toFixed(2));
  ok(Math.abs(aeV - 3.8) <= 0.15, 'SCOP all-electric, vloerverwarming 3,8 ± 0,15', aeV.toFixed(2));
  ok(Math.abs(hyR - 3.1) <= 0.2, 'SCOP hybride, radiatoren 3,1 ± 0,2', hyR.toFixed(2));
  ok(Math.abs(hyV - 3.3) <= 0.2, 'SCOP hybride, vloerverwarming 3,3 ± 0,2', hyV.toFixed(2));
  ok(Math.abs(kpm - 2.6) <= 0.3, 'hybride: kWh stroom per bespaarde m³ gas 2,6 ± 0,3', kpm.toFixed(2));
  const Rd = M.simulate(M.defaultCfg('twee1kap', '1975-1991', { system: 'ae_lucht', tapwater: 'wpvat', personen: 3 }));
  ok(Math.abs(Rd.qDHW / Rd.eDHW - 2.3) <= 0.35, 'SCOP tapwater wp-vat (met verliezen) 2,3 ± 0,35', (Rd.qDHW / Rd.eDHW).toFixed(2));
  let sc = 0; for (const [t, p] of [['twee1kap', '1975-1991'], ['twee1kap', '1992-2005'], ['hoek', '1992-2005'], ['vrijstaand', '1992-2005']]) sc += M.simulate(M.defaultCfg(t, p, { system: 'ae_lucht', tapwater: 'wpvat', panelen: 12 }), { stride: 2 }).selfCons / 4;
  ok(Math.abs(sc - 0.364) <= 0.06, 'eigen gebruik zonnestroom all-electric, 5,2 kWp: 36% ± 6 pp', (100 * sc).toFixed(0) + '%');
}

console.log('D. RVO Netimpact woningen met warmtepomp (2025), verliesoppervlak 200–300 m² (alleen ter informatie)');
{
  const C = M.climate(), bins = [0, 5, 10], rvo = [38, 21, 13], acc = bins.map(() => [0, 0]);
  for (const [t, p] of [['twee1kap', '1975-1991'], ['twee1kap', '1992-2005'], ['hoek', '1992-2005']]) for (const afg of ['bestaand', 'vv']) {
    const R = M.simulate(M.defaultCfg(t, p, { system: 'ae_lucht', tapwater: 'wpvat', afgifte: afg }));
    for (let d = 0; d < 365; d++) bins.forEach((b, i) => { if (Math.abs(C.Td[d] - b) <= 1.25) { acc[i][0] += R.dailyHP[d]; acc[i][1]++; } });
  }
  bins.forEach((b, i) => info(`stroom warmtepomp per dag bij ${b} °C`, `model ${(acc[i][0] / acc[i][1]).toFixed(1)} kWh, gemeten ${rvo[i]} kWh`));
  info('conclusie', 'het model rekent voor all-electric woningen ongeveer de helft van wat Installatiemonitor-deelnemers meten; zie WIJZIGINGEN.md');
}

console.log('E. Zonnepanelen: zuid en oost-west');
{
  const C = M.climate(), s = a => a.reduce((x, y) => x + y, 0);
  const z = s(C.pvOr.zuid), o = s(C.pvOr.oostwest);
  ok(Math.abs(z - 900) < 5, 'zuid: 900 kWh per kWp per jaar', z.toFixed(0));
  ok(o / z >= 0.83 && o / z <= 0.90, 'oost-west 83–90% van zuid (Zonneplan: oost 15° 85%)', (o / z).toFixed(3));
  ok(Math.max(...C.pvOr.zuid) <= 0.851 && Math.max(...C.pvOr.oostwest) < Math.max(...C.pvOr.zuid), 'hoogste uur ≤ 0,85 kW/kWp, oost-west lager dan zuid', `${Math.max(...C.pvOr.zuid).toFixed(2)} / ${Math.max(...C.pvOr.oostwest).toFixed(2)}`);
  let ochtendZ = 0, ochtendO = 0; for (let d = 120; d < 240; d++) for (const h of [7, 8, 18, 19]) { ochtendZ += C.pvOr.zuid[d * 24 + h]; ochtendO += C.pvOr.oostwest[d * 24 + h]; }
  ok(ochtendO > 1.2 * ochtendZ, 'oost-west levert in de zomer meer om 7–9 en 18–20 uur', `${(ochtendO / ochtendZ).toFixed(2)}×`);
  const Rz = M.simulate(M.defaultCfg('tussen', '1975-1991', { panelen: 10, pvRichting: 'zuid' })), Ro = M.simulate(M.defaultCfg('tussen', '1975-1991', { panelen: 10, pvRichting: 'oostwest' }));
  ok(Ro.peakExp < Rz.peakExp && Ro.selfCons > Rz.selfCons, 'oost-west: lagere terugleverpiek en meer eigen gebruik', `${Ro.peakExp.toFixed(2)} < ${Rz.peakExp.toFixed(2)} kW, ${(100 * Ro.selfCons).toFixed(0)}% > ${(100 * Rz.selfCons).toFixed(0)}%`);
}

console.log('F. Boiler, tapschema en warm water uit eigen zon');
{
  for (const [p, prof] of [[1, 'gemiddeld'], [3, 'gemiddeld'], [4, 'gezin'], [2, 'pensioen'], [2, 'werkend']]) {
    const T = M.tapSchedule(M.defaultCfg('tussen', '1975-1991', { personen: p, profiel: prof })), K = M.kalender(M.profielVan({ profiel: prof }));
    let bad = 0; for (let d = 0; d < 365; d++) { let s = 0; for (let h = 0; h < 24; h++) s += T[d * 24 + h]; const weg = K && K.type[d] === 'weg'; if (weg ? s !== 0 : Math.abs(s - 1) > 1e-9) bad++; }
    ok(bad === 0, `tapschema ${p} pers. ${prof}: elke dag samen 1 (weg: 0)`, bad + ' dagen fout');
  }
  { const T = M.tapSchedule(M.defaultCfg('tussen', '1975-1991', { personen: 4, profiel: 'gezin' })); let och = 0, avo = 0; for (let d = 0; d < 365; d++) { const dow = (d + 4) % 7; if (dow >= 5) continue; for (let h = 6; h < 9; h++) och += T[d * 24 + h]; for (let h = 18; h < 21; h++) avo += T[d * 24 + h]; } ok(avo > 0.25 * (och + avo), 'jong gezin: kinderen douchen ’s avonds (deel 18–21 uur > 25%)', (100 * avo / (och + avo)).toFixed(0) + '%'); }
  const base = { system: 'ae_lucht', panelen: 10, personen: 3 };
  for (const tw of ['wpvat', 'wpboiler', 'eboiler']) {
    const R = {}; for (const st of ['comfort', 'zon', 'prijs']) R[st] = M.simulate(M.defaultCfg('twee1kap', '1975-1991', Object.assign({ tapwater: tw, boilerSturing: st }, base)));
    const e = ['comfort', 'zon', 'prijs'].map(s => R[s].eDHW);
    ok(Math.max(...e) / Math.min(...e) < 1.06, `${tw}: stroom voor warm water gelijk (±6%) bij elke sturing`, e.map(x => x.toFixed(0)).join(' / '));
    ok(R.zon.dhwZonDeel > R.comfort.dhwZonDeel + 0.1, `${tw}: sturing op zon geeft meer warm water uit eigen zon`, `${(100 * R.comfort.dhwZonDeel).toFixed(0)}% → ${(100 * R.zon.dhwZonDeel).toFixed(0)}%`);
    ok(R.prijs.costDyn < R.comfort.costDyn, `${tw}: sturing op de uurprijs verlaagt de dynamische stroomkosten`, `${R.comfort.costDyn.toFixed(0)} → ${R.prijs.costDyn.toFixed(0)} (relatief)`);
    ok(R.comfort.dhwTekort < 1 && R.prijs.dhwTekort < 1, `${tw}: comfort en prijs: geen koude douche`, `${R.comfort.dhwTekort.toFixed(1)} / ${R.prijs.dhwTekort.toFixed(1)} kWh`);
    ok(Math.abs(R.comfort.eTot - R.comfort.cons) < 0.5, `${tw}: stroom per uur sluit aan op het jaartotaal`, `${R.comfort.eTot.toFixed(0)} / ${R.comfort.cons.toFixed(0)}`);
  }
  { const r = t => M.simulate(M.defaultCfg('twee1kap', '1975-1991', { system: 'ae_lucht', tapwater: 'wpvat', panelen: 10, personen: 3, boilerSturing: 'tijd', boilerTijd: t })), a = r(10), b = r(22);
    ok(a.dhwZonDeel > b.dhwZonDeel + 0.2, 'vast tijdstip: 10:00 haalt meer uit eigen zon dan 22:00', `${(100 * a.dhwZonDeel).toFixed(0)}% / ${(100 * b.dhwZonDeel).toFixed(0)}%`);
    ok(a.dhwTekort < 5 && Math.abs(a.eDHW / b.eDHW - 1) < 0.06, 'vast tijdstip: warm water genoeg en evenveel stroom', `tekort ${a.dhwTekort.toFixed(1)} kWh, ${a.eDHW.toFixed(0)} / ${b.eDHW.toFixed(0)} kWh`); }
  { const lo = M.simulate(M.defaultCfg('twee1kap', '1975-1991', { system: 'ae_lucht', tapwater: 'wpboiler', personen: 5, wpbKw: 0.25 })), hi = M.simulate(M.defaultCfg('twee1kap', '1975-1991', { system: 'ae_lucht', tapwater: 'wpboiler', personen: 5, wpbKw: 1.0 }));
    ok(hi.dhwTekort <= lo.dhwTekort, 'warmtepompboiler: meer vermogen, niet meer tekort', `${lo.dhwTekort.toFixed(0)} → ${hi.dhwTekort.toFixed(0)} kWh`); }
  { const c = M.defaultCfg('twee1kap', '1975-1991', { system: 'ae_lucht', tapwater: 'wpvat', boilerSturing: 'zon' }); const cu = M.zonTapwaterCurve(c);
    ok(cu.every((x, i) => i === 0 || x.deel >= cu[i - 1].deel - 0.02), 'meer panelen, niet minder warm water uit zon', cu.map(x => Math.round(100 * x.deel)).join(' '));
    const k = M.kruising(cu, 0.7), r = M.panelenVoorZonTapwater(c);
    ok(k !== null && r.haalbaar && Math.abs(k - r.n) <= 3, '70%: lijn en zoeken komen overeen (±3 panelen)', `${k} / ${r.n}`); }
  { const c = M.defaultCfg('twee1kap', '1975-1991', { system: 'ae_lucht', tapwater: 'wpvat', boilerSturing: 'comfort', panelen: 10 }), Rn = M.simulate(c, { noBat: true }), Rb = M.simulate(Object.assign({}, c, { batKwh: 10 }));
    ok(Rb.dhwZonDeel > Rn.dhwZonDeel, 'batterij geladen met zon telt mee', `${(100 * Rn.dhwZonDeel).toFixed(0)}% → ${(100 * Rb.dhwZonDeel).toFixed(0)}%`); }
}

console.log('G. Energiebalans en huishouden');
{
  for (const sys of ['cv', 'hybride', 'ae_lucht', 'ae_bodem']) {
    const c = M.defaultCfg('hoek', '1965-1974', { system: sys, tapwater: sys === 'cv' || sys === 'hybride' ? 'combi' : 'wpvat', panelen: 8 }), R = M.simulate(c);
    ok(Math.abs(R.eTot - R.cons) < 0.5, `${sys}: pompen en regeling zitten in het uurprofiel`, `${R.eTot.toFixed(0)} / ${R.cons.toFixed(0)}`);
    ok(Math.abs((R.imp - R.exp) - (R.cons - R.pv + R.curtail)) < 1, `${sys}: afname − teruglevering = verbruik − opwek`, `${(R.imp - R.exp).toFixed(0)} / ${(R.cons - R.pv + R.curtail).toFixed(0)}`);
  }
  for (const p of [1, 2, 3, 4, 5]) ok(M.restStroom(p) > 400, `${p} pers.: overig verbruik blijft positief na aftrek installaties`, M.restStroom(p).toFixed(0) + ' kWh');
  { let s = 0; const RJ = M.restJaar(); for (let i = 0; i < 8760; i++) s += RJ[i]; ok(Math.abs(s - 1) < 1e-9, 'jaarprofiel overig verbruik telt op tot 1', s.toFixed(9)); }
  { let s = 0; for (const x of M.DHW_SEIZ) s += x; ok(Math.abs(s - 365) < 1e-6 && M.DHW_SEIZ[45] > 1.15 && M.DHW_SEIZ[228] < 0.85, 'warm water: winter meer, zomer minder, jaar gelijk', `feb ${M.DHW_SEIZ[45].toFixed(2)}, aug ${M.DHW_SEIZ[228].toFixed(2)}`); }
}
console.log(`\n${n} controles, ${fout} fout`);
process.exitCode = fout ? 1 : 0;
