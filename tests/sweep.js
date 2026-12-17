const M = require('../model.js');
let bad = 0, n = 0; const t0 = Date.now();
const chk = (lab, v) => { n++; if (!isFinite(v)) { bad++; if (bad < 15) console.log('NaN/Inf', lab, v); } };
for (const t of M.TYPE_KEYS) for (const p of M.PERIODS) for (const s of ['cv', 'hybride', 'ae_lucht', 'ae_bodem']) for (const a of ['bestaand', 'vvbeneden', 'lt']) {
  const c = M.defaultCfg(t, p, { system: s, afgifte: a, tapwater: s === 'cv' || s === 'hybride' ? 'combi' : 'wpvat', panelen: 8, batKwh: p === '2021+' ? 10 : 0, batMode: ['nom', 'dyn', 'piek'][M.PERIODS.indexOf(p) % 3], tslaap: [14, 16, 18, 20][M.PERIODS.indexOf(p) % 4], koelen: s.startsWith('ae') });
  const R = M.simulate(c, { stride: 4 });
  const pr = R.pr;
  chk(t + p + s + a + ' ts', pr.em.ts); chk('Pd', pr.Pd); chk('gas', R.gasTot); chk('el', R.eTot); chk('imp', R.imp);
  const K = M.costs(c, R, M.PRIJS.nu); chk('kost', K.vast.totaal); chk('kostdyn', K.dyn.totaal);
  if (s === 'ae_lucht' && a === 'lt') { const S = M.summerSim(c, 'normaal'), H = M.summerSim(c, 'hittegolf'); chk('zomer', S.hU25 + H.maxU); const G = M.gridDay(c, 'koud'); chk('grid', G.peakDiv + G.inst.totaal + G.extreem.peakDiv); }
}
for (const t of M.TYPE_KEYS) { const c = M.defaultCfg(t, '1965-1974'); const U = M.uncertainty(c, M.simulate(c), M.PRIJS.nu); chk('unc ' + t, U.gas.lo + U.el.hi + U.bill.hi + U.peak.hi + U.ts.hi); const RT = M.route(c); chk('route ' + t, RT[RT.length - 1].ts); }
console.log('checks', n, 'bad', bad, 'ms', Date.now() - t0);
process.exitCode = bad ? 1 : 0;
