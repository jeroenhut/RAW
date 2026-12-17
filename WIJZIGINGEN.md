# Wijzigingen

## Repository en pagina (17 december 2026, model ongewijzigd 2.4.1)

- Nieuwe naam: **RAW – Rekenmodel aardgasvrije woning**, in de titel en de kop van de pagina. Onderaan staan de modelversie en een link naar de broncode.
- De code staat op GitHub (jeroenhut/RAW) en de site op GitHub Pages.
- README voor buitenstaanders, uitleg bij de toetsen (`tests/README.md`), `npm run build`, `npm test` en `npm run test:ui`.
- `t9.js` (CBS) en `sweep.js` stoppen nu met een foutcode als een profiel buiten 12% valt of er een ongeldig getal is. Bij elke push draaien de toetsen automatisch (GitHub Actions).

## 2.4.1 (30 november 2026): boiler op een vast tijdstip, kleuren voor rood-groenblindheid

- **Boiler opwarmen op een vast tijdstip:** nieuwe keuze naast direct na gebruik, eigen zonnestroom en uurprijs. Vanaf een instelbaar uur (standaard 10:00) warmt het vat op tot het vol is, zoals een tijdklok. Zakt het vat onder 25%, dan warmt hij direct tot de helft. Rekenvoorbeeld (twee-onder-een-kap 1975–1991, all-electric, boilervat, 3 bewoners, 10 panelen zuid): om 10:00 komt 38% van de stroom voor warm water uit eigen zon, om 22:00 0%; het stroomverbruik voor warm water blijft gelijk (769 tegenover 798 kWh).
- **Kleuren heatmap en urengrafiek:** geel tot oranje = teruglevering (zonnestroom), wit = netneutraal, lichtblauw = afname tot de cv-woning, donkerblauw tot bijna zwart = meer dan de cv-woning. Geel-blauw blijft goed te onderscheiden bij rood-groenblindheid (gecontroleerd met een simulatie van deuteranopie); de grens bij de cv-woning is een duidelijke sprong in helderheid. In de grafiek warm water uit eigen zon hebben de lijnen ook een eigen lijnsoort.
- Toetsen: t11 62 controles, t10 413, CBS binnen 12%, doorkliktest zonder fouten.

## 2.4.0 (30 november 2026): profielen 2027, praktijkrendement, boiler en zonnepanelen

**Nieuw**
- **Ligging zonnepanelen:** zuid (35°) of oost-west (12°). Het model rekent de zon op het paneelvlak per uur. Oost-west levert 88% van zuid (Zonneplan: oost op 15° 85%), meer in de ochtend en aan het eind van de middag, en heeft een lagere middagpiek. Een uur komt niet boven 0,85 kW per kWp (aanname).
- **Warmtepompboiler:** compressorvermogen instelbaar (0,25–1,5 kW stroom, standaard 0,45 kW).
- **Boiler opwarmen** (boilervat warmtepomp, warmtepompboiler, elektrische boiler):
  - direct na gebruik (comfort, standaard);
  - op eigen zonnestroom (bij overschot; onder 35% direct tot de helft);
  - op de uurprijs (goedkoopste uren van de dag, vat blijft boven 25%).
  Het vat is een voorraad die per uur leeg- en volloopt: 150, 200 of 300 liter op 55 °C, elektrische boiler 80, 120 of 150 liter op 65 °C, naar het aantal bewoners (aanname). Het vaste contract rekent met direct bijwarmen.
- **Douchetijden per huishouden:** 5,7 douchebeurten per persoon per week (CBS, Watergebruik thuis 2021; kinderen 5,2), 80% van het warme water. Werkenden doordeweeks vroeg, kinderen 's avonds (18:30–20:15), gepensioneerden later op de ochtend, weekend later (aannames).
- **Warm water uit eigen zon:** welk deel van de stroom voor warm water uit eigen panelen komt (direct of via een batterij die met zon is geladen). Op het tabblad netimpact een grafiek per sturing over 0–40 panelen, met hoeveel panelen nodig zijn voor 70%. Rekenvoorbeeld: twee-onder-een-kap 1975–1991, 3 bewoners, all-electric met boilervat, 10 panelen zuid: direct bijwarmen 17%, op eigen zon 57%; 70% met sturing op eigen zon vanaf ongeveer 19 panelen, met direct bijwarmen niet haalbaar.
- **Kleuren heatmap:** blauw = teruglevering, wit = netneutraal, groen = afname tot wat de cv-woning in dat uur vraagt (tot 0,05 kW erboven telt als gelijk), rood = meer dan de cv-woning (hoe donkerder, hoe meer). De banden in de urengrafiek hebben dezelfde kleuren.

**Model verbeterd**
- **Praktijkrendement warmtepompen (Installatiemonitor 3.0, 2026).** Het model haalde labwaarden. Nu een praktijkfactor op de COP (0,89 bij 33 °C aanvoer tot 1,0 bij 50 °C; hybride nog 0,80–0,96 extra) en ook bij hybride een deellastverlies. Uitkomst voor vergelijkbare woningen: SCOP all-electric 3,2 (radiatoren) en 3,8 (vloer), hybride 3,0 en 3,4; Installatiemonitor: 3,2 en 3,8, en 3,1 tot 3,3. Een hybride gebruikt 2,7 kWh stroom per bespaarde m³ gas (Installatiemonitor 2,6; was 2,2).
- **Huishoudstroom per uur volgens het standaardprofiel E1B 2027.** Het overige verbruik volgt E1B per seizoen en voor werkdag, zaterdag en zondag, min wat het model apart rekent. Gemiddelde afwijking per uur van een gemiddeld huishouden: 6% (was 20%; 's nachts was het model te laag en rond het eten 30% te hoog). Koken spreidt nu over 16:45–19:15, de oven warmt voor, de vaatwasser start tot 22:15 en een op de vijf keer 's ochtends.
- **Dubbeltelling eruit:** ventilatie, cv-pomp en regeling zitten al in het gemiddelde huishoudverbruik (Nibud/CBS). Het model rekende ze er nog eens bij. Het gemiddelde (360 kWh per jaar) gaat er nu af; per woning rekent het model de eigen ventilatie en pomp.
- **Fout hersteld:** pompen en regeling tijdens het stoken (ongeveer 200 kWh per jaar) telden in het jaartotaal maar niet in de stroom per uur, de afname, de rekening en de netimpact. Nu wel.
- **Warm water per seizoen:** koud leidingwater van ongeveer 6 °C in februari en 17 °C in augustus (aanname): in februari 19% meer energie voor warm water, in augustus 19% minder; jaartotaal gelijk. Gas per maand volgt daarmee het standaardprofiel G1A 2027 binnen 1,7 procentpunt.

**Toetsen (tests/t11.js, 60 controles, 0 fout)**
- Huishoudstroom tegenover E1B 2027: correlatie 0,95, gemiddeld 6% per uur, winternacht 1,03×, winteravond 1,02×.
- Gas per maand tegenover G1A: correlatie 0,991, hooguit 1,7 procentpunt. Teruglevering per maand tegenover E1B met zonnepanelen: hooguit 1,2 procentpunt.
- Installatiemonitor 3.0: SCOP's zie boven; tapwater wp-vat 2,15 (gemeten 2,3); eigen gebruik zonnestroom all-electric 5,2 kWp 36% (gemeten 36%).
- **Niet gehaald, alleen ter informatie (RVO Netimpact 2025):** all-electric woningen met 200–300 m² verliesoppervlak gebruiken volgens de metingen 38 kWh stroom voor de warmtepomp op een dag van 0 °C en 13 kWh bij 10 °C; het model 19 en 2. De gelijktijdige piek in een week rond −1 °C: gemeten 2,3–2,8 kW (all-electric) en 1,7 kW (hybride), model 1,8 en 1,3. Het model is gekalibreerd op gemiddelde gasgebruikers (CBS); de deelnemers zijn voorlopers met grotere woningen die het hele huis continu verwarmen. Openstaand besluit.
- CBS-toets ongewijzigd binnen 12% (nieuw klein appartement −11,4%). t10: 413 controles, 0 fout. Sweep: 0 ongeldig. Doorkliktest: geen fouten.

**Wat het betekent (twee-onder-een-kap 1975–1991, 3 bewoners, prijzen nu)**

| | stroom per jaar | rekening vast | piek per woning (straat) |
| --- | --- | --- | --- |
| Cv-ketel | 3.343 → 2.982 kWh | € 3.858 → € 3.817 | 0,87 → 0,56 kW |
| Hybride, 10 panelen | 5.144 → 5.214 kWh | € 2.413 → € 2.523 | 1,54 → 1,38 kW |
| All-electric, boilervat, 10 panelen | 6.762 → 6.566 kWh | € 1.549 → € 1.572 | 2,69 → 2,82 kW |
| All-electric, warmtepompboiler, 10 panelen | 6.811 → 6.671 kWh | € 1.452 → € 1.593 | 2,74 → 2,89 kW |

De warmtepompboiler warmde in 2.3 standaard overdag op (zon); nu standaard direct na gebruik. Met sturing op eigen zon komt hij weer lager uit.

**Verkend, niet ingebouwd**
- Het standaardprofiel G1A laat op koude dagen een duidelijk dagritme zien ('s nachts 0,4×, 's ochtends 1,6× het daggemiddelde): nachtverlaging en opwarmen. Het model verwarmt een cv-woning gelijkmatig over de dag. Voor het jaarverbruik en voor warmtepompen (die meestal continu draaien) maakt dat weinig uit; voor hybride warmtepompen met nachtverlaging wel (Installatiemonitor: dekkingsgraad 86% zonder en 69% met nachtverlaging). Kan een volgende stap zijn.
- De SPT 2027 (standaard profieltemperaturen) zijn effectieve temperaturen met een plafond van ongeveer 11 °C, geen luchttemperaturen; ze zijn niet bruikbaar als weerjaar.

## 2.3.0 (23 november 2026): leefritme (gebruiksprofielen)

**Nieuw: keuze voor het leefritme van het huishouden.** Het ritme bepaalt per dag of het een werkdag, thuisdag, weekend/feestdag of vakantie (weg) is. Gebruikt worden de schoolvakanties van regio Noord 2027 (Rijksoverheid) en de feestdagen van 2027.

Profielen (aannames):
- **Gemiddeld:** zoals tot nu toe. Dit is de standaard en ook de basis voor de CBS-toets.
- **Jong gezin** (4 bewoners):
  - Doordeweeks thuis tussen 17:00 en 17:36 en eten om 17:30–18:05.
  - Wassen 's avonds en in het weekend.
  - In de schoolvakanties thuis.
  - Weg: 3 weken in de zomervakantie (17 juli–7 augustus) en 1 week in de herfstvakantie.
- **Werkend** (2 bewoners):
  - Thuis tussen 17:30 en 18:45 en eten om 18:30–19:30.
  - Wassen vooral in het weekend.
  - Weg: 1 week eind mei en 2 weken in de zomer; tussen kerst en oud en nieuw vrij.
- **Deels thuiswerken** (2 bewoners):
  - Woensdag en vrijdag thuis; volgens het CBS werken thuiswerkers gemiddeld bijna twee dagen per week thuis.
  - Op thuisdagen weinig autoritten en wassen overdag.
- **Gepensioneerd** (2 bewoners):
  - Meestal thuis, met ritjes overdag.
  - Wassen verspreid over de week, vooral 's ochtends.
  - Weg: 5 weken buiten de schoolvakanties (begin maart, eind mei–begin juni, september). Volgens het CBS gaan ouderen vooral in mei, juni en september op vakantie.

Wat het profiel stuurt:
- **Auto:**
  - De auto rijdt naar dagtype: op werkdagen een vaste afstand, op thuisdagen en in het weekend wisselend en niet elke dag.
  - Aankomst en vertrek volgen het profiel.
  - Voor de vakantie wordt de auto vol geladen. Tijdens de vakantie is de auto mee en laadt hij niet thuis.
  - Na terugkomst volgt een grote laadbeurt (60% van de accu) en extra was.
- **Apparaten:** etenstijd, lunch alleen op thuisdagen, wassen per dagtype en tijdvenster, en de vaatwasser na het eten.
- **Overig huishoudverbruik:**
  - Werkdag: overdag ×0,6. Thuisdag: overdag ×1,25. Weekend: overdag ×1,15.
  - Weg: 35% van een gewone dag (koelkast, vriezer, sluipverbruik).
- **Warm water:** geen tapwater op vakantie. Het boilervat warmt op werkdagen vroeger op, op thuisdagen later.
- **Verwarming:** thermostaat op 15 °C tijdens de vakantie, met minder interne warmte. Verder is het stookgedrag per profiel nog niet aangepast, omdat het model op gemiddeld verbruik gekalibreerd is.
- **Jaarverbruik** voor huishouden, apparaten, warm water en auto blijft het gemiddelde voor het aantal bewoners; het profiel bepaalt wanneer.
- **Straat (gelijktijdige belasting):** het laadpatroon van het profiel, ±1,5 uur uitgesmeerd omdat niet elk huishouden met dit ritme even laat thuiskomt.
- **Heatmap:** vakanties (zwart) en schoolvakanties (grijs) boven de grafiek.

**Voorbeeld** (twee-onder-een-kap 1975–1991, all-electric, 10 panelen, auto 15.000 km direct laden, 3 bewoners):

| Leefritme | Laden 17–20 uur | Zelfvoorzienend | Straatpiek koudste dag | Rekening vast / dynamisch |
| --- | --- | --- | --- | --- |
| Gemiddeld | 35% | 19% | 3,37 kW (18 uur) | € 2.285 / € 2.439 |
| Jong gezin | 74% | 18% | 3,93 kW (17 uur) | € 2.326 / € 2.492 |
| Werkend | 82% | 16% | 4,28 kW (18 uur) | € 2.361 / € 2.579 |
| Deels thuiswerken | 67% | 18% | 4,12 kW (18 uur) | € 2.318 / € 2.496 |
| Gepensioneerd | 20% | 21% | 3,38 kW (17 uur) | € 2.232 / € 2.269 |

Met slim laden ligt de straatpiek voor alle profielen rond 3,5 kW, maar dan om 2–3 uur 's nachts.

**Validatie:**
- CBS-profielen en praktijkcijfers hybride zijn ongewijzigd; de standaard is "gemiddeld".
- sweep: 0 fouten.
- t10: 413 controles, 0 fout. Nieuw zijn controles op jaartotalen per profiel, geen thuisladen en apparaten op vakantie, een grote laadbeurt na terugkomst, vakanties binnen of buiten de schoolvakanties, laadtijden van het gezin, overdag laden bij gepensioneerden, de grens van 3% op verwarming en een redelijke straatpiek.
- check2: alle profielen doorgeklikt zonder fouten.

## 2.2.0 (23 november 2026): vermogen warmtepomp, element, apparaten, airco, koelen in de rekening, heatmap

**Fouten hersteld**
- **Vermogen warmtepomp.** Het ingestelde vermogen gold als het vermogen bij −7 °C, en bij zachter weer kon de warmtepomp tot 35% méér leveren (8 kW werd 11,3 kW). Nu geldt het ingestelde vermogen als het typeplaatje bij +7 °C/35 °C, en dat is ook het maximum. Bij kou levert hij minder: 1,5% per graad onder +7 °C, 0,6% per graad aanvoer boven 35 °C. Dat is een aanname; de bron is een fabrieksopgave van Remeha. Een warmtepomp van 8 kW levert bij −10 °C en 45 °C aanvoer ongeveer 5,5 kW. Gevolg: het advies valt 1–2 kW hoger uit, omdat het typeplaatje groter moet zijn voor hetzelfde vermogen bij −10 °C. Bij een vast ingesteld vermogen springt het element vaker bij.
- **Element 'geen'.** De instelling 'ook onder 0 °C / −5 °C' werkte door zonder element. Een deel van de warmte verdween dan als tekort, waardoor stroom en rekening lager uitkwamen. Nu doet die instelling alleen iets met een element, en zonder element staan de knoppen uit.
- **Koelen zat niet in de rekening.** De koelstroom werd alleen in de tekst genoemd. Nu zit koelen per uur in de jaarsimulatie: in de stroom per jaar, de rekening en de netimpact.
- **Koken uitgesmeerd.** Inductie was een gemiddeld dagprofiel. Wasmachine, droger, vaatwasser en oven zaten onzichtbaar in het huishoudprofiel.
- **Boilervat om 13:00.** Het warmtepompvat warmde elke dag precies om 13:00 op. Dat gaf hetzelfde soort streep als de auto. Nu warmt het vat na het tappen op, 's ochtends (60%) en 's avonds (40%), met wisselende tijden. Met "sturen op de uurprijs" warmt het op in het goedkoopste blok tussen 10:00 en 16:00.
- **Aansluitingstoets.** De toets rekende met apparaten 1 kW. Daarmee kwam een gaswoning al boven de toets uit zodra koken en oven samenvielen. Nu telt de oven (2 kW, aanname) mee op de koude avond.

**Nieuw**
- **Apparaten per keer:** koken (inductie), oven, vaatwasser, wasmachine (gewoon of op warm water) en droger (geen, condens, warmtepomp), op gangbare Nederlandse tijden. Met een dynamisch contract kun je kiezen voor prijsbewust: vaatwasser met uitgestelde start tussen 20:00 en 7:00, was en droger op het goedkoopste moment tussen 8:00 en 20:00. Het vaste contract rekent altijd met de gewone tijden. De standaardset (wasmachine, warmtepompdroger, vaatwasser, oven) is gelijk aan het gemiddelde huishoudverbruik van Nibud/CBS. Bronnen: EU-energielabel (220 wasbeurten, 160 droogbeurten, 280 vaatwasbeurten), Coolblue, Zonneplan, ANWB, Rijksoverheid (oven 150 kWh).
- **Airco** naast koelen met de warmtepomp:
  - Het koelvermogen is instelbaar (1,5–10 kW). Er hangen binnenunits beneden en boven, elk met de helft van het vermogen. De airco koelt tot 24 °C.
  - De airco kan ook verwarmen, met een rendement als een warmtepomp op 35 °C (ongeveer 4). Hij verwarmt dan de woonkamerzone en heeft voorrang op de cv-ketel of warmtepomp.
  - Rekenvoorbeeld: in een twee-onder-een-kapwoning uit 1975–1991 gaat het gas van 1.309 naar 880 m³ (−33%). De praktijkclaim is "tot ongeveer 35%".
- **Heatmap met vaste kleuren:**
  - Blauw is teruglevering (0–8 kW).
  - Wit tot rood is afname tot wat dezelfde woning met cv-ketel in dat uur vraagt.
  - Rood naar paars naar donker is meer dan de cv-woning (+0 tot +10 kW). De tooltip toont de cv-woning en het verschil.
- **Zelfvoorziening** staat nu op Netimpact (per jaar en per maand) en als kerncijfer in het Overzicht.

**Ventilatie (nagelopen, niet aangepast).** De lage besparing van wtw tegenover afzuiging klopt natuurkundig:
- Bij afzuiging tellen ventilatie en kierlekkage kwadratisch op, bij balansventilatie lineair (superpositie volgens ASHRAE).
- Bij gemiddelde kierdichting (qv10 1,1) bespaart wtw daardoor 40–50 m³ tegenover afzuiging, tegen ongeveer 150 kWh extra ventilatorstroom. In een luchtdichte woning (qv10 0,4) is het ongeveer 95 m³.
- Tegenover CO₂-gestuurde afzuiging is het verschil kleiner, ongeveer 10 m³.

**Validatie**
- CBS-profielen (t9): ongewijzigd, alle tien binnen 12%; nieuw klein appartement blijft op −11,6%.
- Hybride praktijkcijfers: ongewijzigd (76% van de verwarming, 2,2 kWh per bespaarde m³).
- sweep: 4.830 controles, 0 fout.
- t10: 384 controles, 0 fout, met nieuwe controles voor typeplaatje, element, apparaten, prijsbewust, airco, koelen in de rekening en optelling van het dagprofiel.
- check2: alle opties doorgeklikt, ook de nieuwe, zonder fouten; gemiddeld 25 ms per klik.

**Wat verschuift t.o.v. 2.1.0 (voorbeelden)**

| Woning | Advies warmtepomp | Zwaarste uur | Aansluitingstoets | Rekening vast / dynamisch |
| --- | --- | --- | --- | --- |
| Tussenwoning 1965–1974, cv | — | 0,8 → 2,4 kW | 1,0 → 3,0 kW | gelijk / −€ 2 |
| Tussenwoning 1965–1974, all-electric | 7 → 9 kW | 4,3 → 3,7 kW | 8,9 → 10,9 kW | +€ 17 / +€ 119 |
| 2-onder-1-kap 1975–1991, all-electric, 10 panelen | 8 → 10 kW | 4,3 → 4,0 kW | 9,0 → 11,0 kW | +€ 74 / +€ 147 |
| Vrijstaand 1946–1964, vast 8 kW | 8 kW | 5,6 → 5,9 kW | 12,7 → 14,0 kW | +€ 37 / +€ 141 |

De hogere rekening bij all-electric komt vooral doordat het boilervat nu na het douchen opwarmt ('s ochtends en in de dure avond) in plaats van in het goedkope middaguur. Met "sturen op de uurprijs" verschuift het weer naar de middag. Gas en de CBS-toets veranderen niet.

## 2.1.0 (23 november 2026): laadgedrag auto, netbelasting in uren, aansluitingstoets

**Fout hersteld: elektrische auto**
- Oud: de auto laadde elke dag precies dezelfde hoeveelheid, in één blok op vol vermogen: direct om 18:00, slim altijd in het goedkoopste nachtuur (3:00). Dat gaf een streep in de heatmap en een onjuist beeld van pieken en kosten.
- Nieuw (`evSchedule` in part2.js): het rijden verschilt per dag. De auto laadt bij thuiskomst als er 12 kWh of meer bij moet, en laadt dan vol. Direct laden begint bij aankomst (meestal 16:00 tot 20:00). Slim laden gebruikt de goedkoopste uren tussen 21:00 en vertrek, met 8% prijsruis, omdat het synthetische prijsjaar elke nacht dezelfde vorm heeft.
- Jaarenergie blijft gelijk: km × 0,18 kWh/km × 85% thuis. Bronnen staan nu bij de aannames: ANWB, TNO 2020 en het Nationaal Laadonderzoek 2025 en 2026.
- Getoetst aan meetdata van thuisladers in 2026 (Joulo, gemiddeld 20 kWh per sessie, mediaan 3,5 sessies per week). Model bij 28.000 km: 3,9 sessies per week, gemiddeld 21 kWh.

**Fout hersteld: aansluitingstoets bij slim laden**
- Oud: bij slim laden telde de laadpaal niet mee, waardoor "past op 1×25A" kon verschijnen terwijl de heatmap ’s nachts 11 kW laden liet zien.
- Nieuw: er is ook een nachtscenario. Daarin staan aan: apparaten 0,5 kW (aanname), de warmtepomp op vol vermogen, het element, een e-boiler of het legionella-element van het boilervat (1,5 kW) en de laadpaal. De toets neemt het zwaarste van avond en nacht.

**Nieuw: grafiek "Hoeveel uur per jaar welke netbelasting"** (tabblad Netimpact)
- Elk uur van het jaar valt in een band. De maat is het zwaarste uur van dezelfde woning met cv-ketel, zonder auto, panelen en batterij (`refNetCfg`, `netBanden`).
- Banden: teruglevering (boven en onder 1×), bijna nul (netneutraal, < 0,05 kW), tot 1×, 1–2×, 2–3× en meer dan 3×.
- Te zien als gestapelde balk (jouw woning tegenover de cv-woning) en als belastingduurkromme.

**Nieuwe toets `tests/t10.js`** (360 controles, stopt met foutcode bij een fout)
- Laadgedrag: jaarenergie, maximaal vermogen, geen dagelijkse streep, slim laden ’s nachts, profiel tegenover het straatprofiel, sessies en kWh tegenover de meting.
- Uurprofiel: optelling klopt, banden tellen op tot 8.760 uur en de referentie is een gaswoning.
- Het zwaarste uur van het jaar mag niet boven de aansluitingstoets uitkomen.
- Streepdetector: meldt een uur dat elke dag scherp hoger is. Alleen bewuste timers zijn toegestaan (warmtepompvat 10–16 uur, e-boiler ’s nachts). Op het oude model vindt de detector de streep om 3:00.

**Validatie na de wijziging**
- CBS-profielen (t9): ongewijzigd, alle tien binnen 12%. Nieuw klein appartement blijft op −11,6%; het gasmodel is niet aangeraakt.
- sweep: 4.830 controles, 0 ongeldig. check2: alle opties doorgeklikt, geen fouten, gemiddeld 25 ms per klik. t10: 360 controles, 0 fout.

**Wat verschuift (referentiewoningen, 10 zonnepanelen)**

| Situatie | Zwaarste uur van het jaar | Rekening dynamisch | Rekening vast |
| --- | --- | --- | --- |
| Auto 12.000 km, 11 kW, direct | 5,8 → 11,7 kW (cv-woning) | ongeveer € 126 lager: laden niet meer altijd om 18:00, het duurste uur | € 3–5 lager |
| Auto 25.000 km, 11 kW, slim | 13,8 → 13,7 kW (all-electric) | ongeveer € 13 hoger: niet elke nacht het allergoedkoopste uur | € 2 lager |
| Auto 12.000 km, 3,7 kW, slim | 2,7 → 4,3 kW (cv-woning) | ongeveer € 11 hoger | € 2 lager |
| Zonder auto | gelijk | gelijk | gelijk |

Gas, stroom per jaar en de gelijktijdige piek per woning in de straat blijven gelijk. De gelijktijdige piek gebruikt nog steeds het gemiddelde laadprofiel van veel auto’s.

**Open punt (niet aangepast)**
- De aansluitingstoets trekt 5 kW af voor een netbewuste batterij. In het uurmodel is die batterij op voorjaarsnachten soms leeg; het zwaarste uur van het jaar komt dan 0,6–0,7 kW boven de toets uit. t10 meldt dit als waarschuwing. Te beslissen: wel of geen batterijaftrek in de toets.
