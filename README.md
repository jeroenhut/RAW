# Rekenmodel van het gas af (modelversie 2.4.1, 30 november 2026)

Uurmodel voor modelwoningen (RVO Voorbeeldwoningen 2022): warmteverlies, aanvoertemperatuur, warmtepomp en element,
gas- en stroomverbruik, energierekening 2027, thuisbatterij, netimpact, hitte in de zomer, bandbreedte en validatie.

## Opbouw
- `part1.js` + `part2.js` = het rekenmodel; `model.js` is ze samengevoegd (`cat part1.js part2.js > model.js`).
- `src/` = opmaak (base.css), paginastructuur (body.html) en interface (app1.js, app2.js, app3.js).
- `build.py` maakt `index.html` (d3 van CDN) en `test.html` (lokale d3) en rekent de validatie vooraf uit.
- `index.html` = de gebouwde pagina, werkt op zichzelf.

## Bouwen en testen
```
npm install d3 d3-sankey        # voor test.html en de tests
cat part1.js part2.js > model.js
python3 build.py
node tests/sweep.js             # controle op ongeldige getallen
node tests/t9.js                # validatie tegen de CBS-profielen
node tests/t10.js               # plausibiliteit netimpact: laadgedrag auto, uurprofiel, banden, aansluiting (stopt bij fout)
node tests/t11.js               # standaardprofielen 2027 (E1B, G1A), Installatiemonitor 3.0, RVO netimpact (info), zonnepanelen, boiler
python3 tests/check2.py         # alle opties doorklikken (Playwright, gebruikt test.html)
```
Zie het document "Projectoverdracht: Rekenmodel van het gas af" voor model, kalibratie, beperkingen en roadmap.
