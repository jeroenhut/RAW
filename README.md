# RAW – Rekenmodel aardgasvrije woning

[![Toetsen](https://github.com/jeroenhut/RAW/actions/workflows/toetsen.yml/badge.svg)](https://github.com/jeroenhut/RAW/actions/workflows/toetsen.yml)

**Wat heeft een woning nodig om van het gas af te gaan?** RAW rekent dat voor een woning per uur, een heel jaar lang, door: van isolatie en warmtepomp tot de energierekening, de belasting van het stroomnet en hitte in de zomer.

👉 **Probeer het: [jeroenhut.github.io/RAW](https://jeroenhut.github.io/RAW/)**

Modelversie 2.4.1 · alles rekent in je eigen browser, er wordt niets opgeslagen of verstuurd · [wat er per versie veranderde](WIJZIGINGEN.md)

---

## Voor wie

- **Woningeigenaren** die willen weten wat isoleren, een (hybride) warmtepomp, zonnepanelen of een thuisbatterij doet voor hun woning en rekening.
- **Adviseurs, installateurs en energiecoaches** die varianten naast elkaar willen zetten en willen laten zien wat er per uur gebeurt.
- **Gemeenten en netbeheer-geïnteresseerden** die willen zien wat warmtepompen, laadpalen en zonnepanelen betekenen voor de piek op het stroomnet.

RAW geeft een **indicatie**, geen maatwerkadvies. Laat voor een warmtepomp altijd een warmteverliesberekening van je eigen woning maken.

## Wat het rekent

| Onderdeel | Wat je ziet |
| --- | --- |
| Woning | 7 woningtypen en 8 bouwperiodes (RVO-voorbeeldwoningen), isolatie per onderdeel, glas, kierdichting, ventilatie |
| Verwarming | cv-ketel, hybride warmtepomp, all-electric (lucht of bodem), elektrisch element, airco; afgifte en aanvoertemperatuur |
| Warm water | combiketel, boilervat bij de warmtepomp, warmtepompboiler, elektrische boiler; opwarmen direct, op een vast tijdstip, op eigen zonnestroom of op de uurprijs |
| Huishouden | aantal bewoners, leefritme (gezin, werkend, thuiswerken, gepensioneerd), apparaten, elektrische auto |
| Zonnepanelen en batterij | aantal panelen, ligging zuid of oost-west, thuisbatterij met verschillende sturingen |
| Energierekening | 2027 (na de salderingsregeling), vast en dynamisch contract |
| Netimpact | elk uur van het jaar, uren per belastingniveau tegenover een vergelijkbare cv-woning, piek in de straat, aansluiting |
| Zomer | binnentemperatuur, uren boven 25 °C, effect van zonwering en koelen |

## Hoe het werkt (kort)

- **Per uur, 8.760 uur per jaar.** Het weer is een typisch jaar voor Eelde (Drenthe). Warmteverlies, zon, interne warmte en de prestaties van de warmtepomp worden per uur uitgerekend.
- **Gekalibreerd en getoetst.** Het gasverbruik ligt voor tien CBS-woningprofielen binnen 12% van het gemeten gemiddelde. De warmtepomp volgt het gemeten praktijkrendement uit de Installatiemonitor 3.0. Het stroomverbruik per uur volgt de standaardprofielen 2027 van de energiebranche.
- **Bronnen.** Elke aanname heeft een bron of staat als "aanname" in de pagina, onder het tabblad **Onderbouwing**.

Rekenvoorbeeld: een twee-onder-een-kapwoning uit 1975–1991 met 3 bewoners gebruikt met cv-ketel ongeveer 1.300 m³ gas. Met een hybride warmtepomp doet de warmtepomp ongeveer driekwart van de verwarming, voor ongeveer 2,7 kWh stroom per bespaarde m³ gas. Dat ligt dicht bij wat de Installatiemonitor in de praktijk meet (2,6 kWh).

## Wat het (nog) niet kan

- Het rekent met **modelwoningen**, niet met jouw eigen gemeten verbruik. Dat komt in een volgende fase.
- Voor **all-electric woningen** ligt het stroomverbruik voor de warmtepomp lager dan wat deelnemers aan de Installatiemonitor meten. Zie [WIJZIGINGEN.md](WIJZIGINGEN.md) (versie 2.4.0) voor de uitleg.
- Een cv-ketel wordt gelijkmatig over de dag gestookt. Nachtverlaging en de ochtendpiek zitten er nog niet in.

## Mappen en bestanden

```
index.html        de website: één bestand, zo te openen in de browser (dit staat online via GitHub Pages)
part1.js          rekenmodel deel 1: klimaat, woningen, constanten, profielen
part2.js          rekenmodel deel 2: warmtepomp, tapwater, apparaten, auto, jaarsimulatie, netimpact, rekening
model.js          part1.js + part2.js samengevoegd (wordt gebouwd, niet zelf bewerken)
src/              de pagina: body.html (structuur), base.css (opmaak), app1–3.js (bediening en grafieken)
build.py          bouwt index.html uit src/ en model.js, en rekent de validatie vooraf uit
tests/            toetsen en hulpscripts, zie tests/README.md
WIJZIGINGEN.md    wat er per versie veranderde, met effect op de uitkomsten
```

Het rekenmodel weet niets van de pagina: het krijgt invoer en geeft uitkomsten. Daardoor draait dezelfde code in de browser en in Node (voor de toetsen).

## Zelf bouwen en testen

Nodig: [Node.js](https://nodejs.org) en Python 3. Voor de doorkliktest ook Playwright (`pip install playwright && playwright install chromium`).

```bash
npm install          # d3, voor de lokale testpagina
npm run build        # maakt model.js en index.html (en test.html voor de toetsen)
npm test             # CBS-validatie, netimpact, profielen en ongeldige getallen; stopt bij een fout
npm run test:ui      # klikt alle opties in de pagina door
```

Een wijziging gaat pas live als alle toetsen slagen. Een CBS-profiel buiten 12% telt als fout.

## Status en gebruik

RAW is in ontwikkeling. Er is nog **geen licentie** gekozen; tot die tijd behoudt de maker alle rechten. Wil je de code gebruiken of heb je opmerkingen over de uitkomsten? Open een [issue](https://github.com/jeroenhut/RAW/issues).
