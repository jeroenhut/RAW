const M = require('../model.js');
const t0 = Date.now();
for (const [t, p] of [['tussen','1965-1974'],['tussen','1946-1964'],['twee1kap','1975-1991'],['vrijstaand','tot1945'],['portiek','1965-1974'],['tussen','2006-2014']]) {
  const row = [];
  for (const af of ['bestaand','modern','groter','lt','vvbeneden','vv']) {
    const c = M.defaultCfg(t, p, { afgifte: af });
    const pr = M.prep(c);
    row.push(`${af}:${pr.em.ts.toFixed(0)}/${pr.em.tsB.toFixed(0)}(${pr.em.tuB.toFixed(1)})${pr.em.note?'!':''}`);
  }
  const pr = M.prep(M.defaultCfg(t, p));
  console.log(t, p, 'Pd', (pr.Pd/1000).toFixed(1), 'LB', (pr.em.LB/1000).toFixed(1), 'LU', (pr.em.LU/1000).toFixed(1), row.join(' '));
}
// after insulation
for (const [t, p] of [['tussen','1965-1974'],['twee1kap','1946-1964']]) {
  const row = [];
  for (const af of ['bestaand','groter','lt','vvbeneden','vv']) {
    const c = M.defaultCfg(t, p, { afgifte: af, rcGevel: 1.7, rcDak: 4, rcVloer: 3.5, uRaam: 1.8, qv10: 0.8 });
    const pr = M.prep(c);
    row.push(`${af}:${pr.em.ts.toFixed(0)}/${pr.em.tsB.toFixed(0)}(${pr.em.tuB.toFixed(1)})${pr.em.note?'!':''}`);
  }
  console.log('geïsoleerd', t, p, row.join(' '));
}
console.log('prep ms', Date.now() - t0);
