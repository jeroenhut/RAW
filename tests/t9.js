const M = require('../model.js');
let t0 = Date.now();
const V = M.validation();
console.log('validation ms', Date.now() - t0);
for (const r of V.cbs) console.log(r.naam.padEnd(40), 'CBS', r.cbs, 'model', Math.round(r.model), `(${Math.round(r.min)}–${Math.round(r.max)})`, ((r.model / r.cbs - 1) * 100).toFixed(0) + '%');
for (const r of V.mc) console.log(r.naam, r.items.map(i => `${i.t}: MC ${i.mc} model ${Math.round(i.model)}`).join(' | '));
console.log('hybride', JSON.stringify(V.hybride));
const nt = V.nta.map(r => r.model / r.rvo); console.log('NTA ratio avg', (nt.reduce((a, b) => a + b, 0) / nt.length).toFixed(2), 'min', Math.min(...nt).toFixed(2), 'max', Math.max(...nt).toFixed(2), 'n', nt.length);
// werkafspraak: elk CBS-profiel binnen 12%; anders stopt de toets met een foutcode
const buiten = V.cbs.filter(r => Math.abs(r.model / r.cbs - 1) > 0.12);
console.log(buiten.length ? `FOUT: ${buiten.length} profiel(en) buiten 12%: ${buiten.map(r => r.naam).join(', ')}` : 'ok: alle CBS-profielen binnen 12%');
process.exitCode = buiten.length ? 1 : 0;
