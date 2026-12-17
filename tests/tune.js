const M = require('../model.js');
function run(tn) {
  Object.assign(M.TUNE, tn);
  const V = M.validation();
  const errs = V.cbs.map(r => r.model / r.cbs - 1);
  const rms = Math.sqrt(errs.reduce((a, e) => a + e * e, 0) / errs.length);
  return { rms, errs: errs.map(e => (e * 100).toFixed(0)).join(' '), hyb: V.hybride.reductieSH.toFixed(2) };
}
const base = { kEg: 1.5, kMg: 1.0, reb: 0, kArea: 0, p1: 1.8, dhw0: 0.5, dhwP: 1.3, etaDHW: 0.80 };
const trials = JSON.parse(process.argv[2]);
for (const t of trials) { const tn = Object.assign({}, base, t); const r = run(tn); console.log(JSON.stringify(t), 'rms', (r.rms * 100).toFixed(1), '|', r.errs, '| hyb', r.hyb); }
