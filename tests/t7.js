const M = require('../model.js');
const f0 = x => Math.round(x), f1 = x => x.toFixed(1), f2 = x => x.toFixed(2);
let t0 = Date.now();
const c = M.defaultCfg('tussen', '1965-1974');
const R = M.simulate(c, { keepHourly: true });
console.log('sim ms', Date.now() - t0, 'gas', f0(R.gasTot), 'SH', f0(R.gasSH), 'dhw', f0(R.gasDHW), 'el', f0(R.eTot), 'imp', f0(R.imp));
// all-electric with element
for (const af of ['bestaand', 'groter', 'lt', 'vvbeneden', 'vv']) {
  const ca = M.defaultCfg('tussen', '1965-1974', { system: 'ae_lucht', tapwater: 'wpvat', afgifte: af });
  const Ra = M.simulate(ca);
  console.log('AE', af, 'hp', Ra.pr.hp, 'elem', Ra.pr.elemKw, 'ts', f0(Ra.pr.em.ts), 'eHP', f0(Ra.eHP), 'eBk', f0(Ra.eBackup), 'hBk', Ra.hoursBackup, 'unmet', Ra.unmetH, 'SPF', f2(Ra.spf), 'peak', f1(Ra.peakImp), 'maxEl', Ra.maxElemStage);
}
// element forced below -5
const cb = M.defaultCfg('tussen', '1965-1974', { system: 'ae_lucht', tapwater: 'wpvat', afgifte: 'lt', hpKw: 4, elementKw: 6 });
const Rb = M.simulate(cb);
console.log('AE 4kW+6', 'eBk', f0(Rb.eBackup), 'hBk', Rb.hoursBackup, 'unmet', Rb.unmetH, 'SPF', f2(Rb.spf), 'maxEl', Rb.maxElemStage);
// hybrid
for (const sw of [-3, 0, 1, 3, 5]) {
  const ch = M.defaultCfg('tussen', '1965-1974', { system: 'hybride', hybSwitch: sw });
  const Rh = M.simulate(ch);
  console.log('hyb sw', sw, 'gasSH', f0(Rh.gasSH), 'share', f2(Rh.qHP / Rh.qSH), 'eHP', f0(Rh.eHP), 'spf', f2(Rh.spf));
}
// battery modes
for (const mode of ['nom', 'dyn', 'piek']) {
  const cp = M.defaultCfg('tussen', '1965-1974', { system: 'ae_lucht', tapwater: 'wpvat', afgifte: 'lt', panelen: 10, batKwh: 10, batKw: 5, batMode: mode, ev: true });
  t0 = Date.now();
  const Rp = M.simulate(cp), R0 = M.simulate(Object.assign({}, cp, { batKwh: 0 }));
  const K = M.costs(cp, Rp, M.PRIJS.nu), K0 = M.costs(cp, R0, M.PRIJS.nu);
  console.log(mode, 'ms', Date.now() - t0, 'self', f2(Rp.selfSuff), 'vs', f2(R0.selfSuff), 'imp', f0(Rp.imp), f0(R0.imp), 'exp', f0(Rp.exp), f0(R0.exp), 'cyc', f0(Rp.cycles), 'vast', f0(K0.vast.totaal - K.vast.totaal), 'dyn', f0(K0.dyn.totaal - K.dyn.totaal), 'peakImp', f1(Rp.peakImp), f1(R0.peakImp), 'peakExp', f1(Rp.peakExp), f1(R0.peakExp));
  console.log('  monthly self', Rp.monthly.map(m => f0(m.self * 100)).join(' '), '| zonder', R0.monthly.map(m => f0(m.self * 100)).join(' '));
}
// grid day
const g = M.gridDay(M.defaultCfg('tussen', '1965-1974', { system: 'ae_lucht', tapwater: 'wpvat', afgifte: 'lt' }), 'koud');
console.log('grid koud', f2(g.peakDiv), 'tm', g.tmean, 'extreem', f2(g.extreem.peakDiv), 'inst', JSON.stringify(Object.fromEntries(Object.entries(g.inst).map(([k, v]) => [k, f1(v)]))));
// summer
t0 = Date.now();
for (const zw of ['geen', 'binnen', 'buiten']) for (const kind of ['normaal', 'hittegolf']) {
  const S = M.summerSim(M.defaultCfg('tussen', '1965-1974', { zonwering: zw }), kind);
  console.log('zomer', zw, kind, 'hB25', S.hB25, 'hU25', S.hU25, 'hU27', S.hU27, 'maxB', f1(S.maxB), 'maxU', f1(S.maxU), 'nachten26', S.nachtenU26);
}
for (const [t, p] of [['tussen', '2021+'], ['galerij', '2015-2020'], ['vrijstaand', 'tot1945'], ['portiek', '1965-1974']]) {
  const S = M.summerSim(M.defaultCfg(t, p), 'normaal'), H = M.summerSim(M.defaultCfg(t, p), 'hittegolf');
  console.log('zomer', t, p, 'hU25', S.hU25, 'hU27', S.hU27, 'maxU', f1(S.maxU), '| hittegolf maxU', f1(H.maxU), 'maxB', f1(H.maxB), 'nachten26', H.nachtenU26);
}
const Sc = M.summerSim(M.defaultCfg('tussen', '2021+', { koelen: true }), 'hittegolf');
console.log('koelen 2021+ hittegolf maxU', f1(Sc.maxU), 'coolKWh', f0(Sc.coolKWh), 'el', f0(Sc.coolEl));
console.log('summer ms', Date.now() - t0);
t0 = Date.now();
const U = M.uncertainty(c, R, M.PRIJS.nu);
console.log('unc ms', Date.now() - t0, JSON.stringify(U, (k, v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v));
