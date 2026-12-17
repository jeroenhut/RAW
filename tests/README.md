# Toetsen

Alle toetsen draaien op `model.js` (eerst `npm run build`). `npm test` draait de vier hoofdtoetsen en stopt bij de eerste fout.

| Bestand | Wat het toetst | Grens |
| --- | --- | --- |
| `t9.js` | Gasverbruik tegenover tien CBS-woningprofielen; ook praktijkcijfers hybride en NTA 8800 | elk profiel binnen 12% |
| `t10.js` | Netimpact: laadgedrag auto, uurprofiel, banden, aansluiting, apparaten, airco, leefritme | 0 fouten |
| `t11.js` | Standaardprofielen 2027 (stroom en gas), Installatiemonitor 3.0, zonnepanelen, boiler en tapwater, energiebalans; RVO netimpact ter informatie | 0 fouten |
| `sweep.js` | Alle combinaties van woning, systeem en afgifte: geen ongeldige getallen | 0 fout |
| `check2.py` | Klikt alle opties in de pagina door (Playwright, gebruikt `test.html`) en meet de reactietijd | geen fouten in de browser |
| `ref_profielen.json` | Referentiewaarden voor `t11.js`, afgeleid uit de standaardprofielen 2027 van de energiedatawijzer | — |

Hulpscripts, geen toets: `perf.js` (rekentijd), `t6.js` en `t7.js` (tabellen om uitkomsten te bekijken), `tune.js` (kalibratie zoeken), `shots2.py` en `shot_dark.py` (schermafbeeldingen).
