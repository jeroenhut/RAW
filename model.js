// =====================================================================
// Rekenmodel "Van het gas af" — modelwoningen (RVO Voorbeeldwoningen 2022)
// Uurmodel over een typisch jaar (KNMI Eelde, normaal 1991-2020, synthetisch)
// =====================================================================
(function (root) {
'use strict';

// ---------- constanten ----------
const RHOC = 0.335;          // Wh/(m3·K), volumetrische warmtecapaciteit lucht
const GAS_LHV = 8.79;        // kWh per m3 (onderwaarde, 31,65 MJ/m3)
const GAS_HHV = 9.769;       // kWh per m3 (bovenwaarde, 35,17 MJ/m3) — TTF wordt per MWh bovenwaarde verhandeld
const TI_D = 20, TE_D = -10; // ontwerpcondities (ISSO 51: -10 °C)
const clamp = (x, a, b) => Math.min(Math.max(x, a), b);

// ---------- woningtypen ----------
// frac: verdeling van het verliesoppervlak (Als) over de bouwdelen in de standaardpositie
const TYPES = {
  vrijstaand:   { naam: 'Vrijstaande woning', kort: 'Vrijstaand', groep: 'eg', lagen: 2, frac: { dak: .30, gevel: .36, ramen: .11, deur: .015, vloer: .215 } },
  twee1kap:     { naam: 'Twee-onder-een-kapwoning', kort: '2-onder-1-kap', groep: 'eg', lagen: 2, frac: { dak: .31, gevel: .30, ramen: .11, deur: .015, vloer: .265 } },
  hoek:         { naam: 'Hoekwoning', kort: 'Hoekwoning', groep: 'eg', lagen: 2, frac: { dak: .25, gevel: .38, ramen: .12, deur: .02, vloer: .23 } },
  tussen:       { naam: 'Tussenwoning', kort: 'Tussenwoning', groep: 'eg', lagen: 2, frac: { dak: .33, gevel: .20, ramen: .15, deur: .025, vloer: .295 } },
  maisonnette:  { naam: 'Maisonnette', kort: 'Maisonnette', groep: 'mg', lagen: 2, frac: { gevel: .62, ramen: .30, deur: .03, binnen: .05 } },
  galerij:      { naam: 'Galerijwoning', kort: 'Galerijflat', groep: 'mg', lagen: 1, frac: { gevel: .55, ramen: .33, deur: .04, binnen: .08 } },
  portiek:      { naam: 'Portiekwoning', kort: 'Portiekflat', groep: 'mg', lagen: 1, frac: { gevel: .50, ramen: .28, deur: .03, binnen: .19 } }
};
const TYPE_KEYS = Object.keys(TYPES);

const PERIODS = ['tot1945', '1946-1964', '1965-1974', '1975-1991', '1992-2005', '2006-2014', '2015-2020', '2021+'];
const pIdx = p => PERIODS.indexOf(p);
const PERIOD_LABEL = { 'tot1945': 'tot 1945', '1946-1964': '1946–1964', '1965-1974': '1965–1974', '1975-1991': '1975–1991', '1992-2005': '1992–2005', '2006-2014': '2006–2014', '2015-2020': '2015–2020', '2021+': '2021 en later' };

// RVO Voorbeeldwoningen 2022 bestaande bouw, huidige situatie:
// [Ag m2, vormfactor Als/Ag, Rc gevel, Rc dak, Rc vloer, U raam, ventilatie, standaard kWh/m2, warmtebehoefte huidig kWh/m2]
// '2021+' en ontbrekende combinaties zijn eigen aannames (gemarkeerd met *).
const R = (ag, vf, g, d, v, u, vent, std, wb, aanname) => ({ ag, vf, rcGevel: g, rcDak: d, rcVloer: v, uRaam: u, vent, std, wb, aanname: !!aanname });
const RVO = {
  vrijstaand: {
    'tot1945':   R(153.28, 2.24, 0.35, 2.50, 0.15, 1.80, 'A', 92.8, 213.6),
    '1946-1964': R(153.28, 2.24, 0.35, 2.50, 0.15, 1.80, 'A', 92.8, 213.6),
    '1965-1974': R(174.92, 2.12, 0.43, 0.86, 0.17, 2.90, 'A', 87.8, 204.9),
    '1975-1991': R(161.00, 2.18, 1.30, 1.30, 0.52, 2.90, 'A', 90.3, 157.3),
    '1992-2005': R(178.60, 2.18, 2.50, 2.50, 2.50, 2.90, 'C', 90.2, 122.2),
    '2006-2014': R(201.98, 2.04, 2.50, 2.50, 2.50, 1.80, 'C', 84.7, 104.4),
    '2015-2020': R(194.25, 2.27, 4.50, 6.00, 3.50, 1.80, 'C', 93.6, 91.4),
    '2021+':     R(194.25, 2.27, 4.70, 6.30, 3.70, 1.40, 'D', 93.6, null, 1)
  },
  twee1kap: {
    'tot1945':   R(122.89, 1.94, 0.35, 0.72, 0.15, 1.80, 'A', 80.5, 197.0),
    '1946-1964': R(122.89, 1.94, 0.35, 0.72, 0.15, 1.80, 'A', 80.5, 197.0),
    '1965-1974': R(133.99, 1.82, 0.43, 0.86, 0.17, 2.90, 'A', 75.8, 183.5),
    '1975-1991': R(129.80, 1.90, 1.30, 1.30, 1.30, 2.90, 'A', 79.2, 139.1),
    '1992-2005': R(143.90, 1.88, 2.50, 2.50, 2.50, 2.90, 'C', 78.0, 108.0),
    '2006-2014': R(152.35, 1.83, 2.50, 2.50, 2.50, 1.80, 'C', 76.1, 94.3),
    '2015-2020': R(159.89, 1.53, 4.50, 6.00, 3.50, 1.80, 'C', 64.2, 72.2),
    '2021+':     R(159.89, 1.53, 4.70, 6.30, 3.70, 1.40, 'D', 64.2, null, 1)
  },
  hoek: {
    'tot1945':   R(110.75, 2.04, 0.35, 0.22, 0.15, 2.90, 'A', 169.2, 259.6),
    '1946-1964': R(100.90, 2.03, 0.35, 0.85, 0.15, 1.80, 'A', 84.2, 208.2),
    '1965-1974': R(115.96, 1.81, 0.43, 0.86, 0.17, 2.90, 'A', 75.6, 183.6),
    '1975-1991': R(112.97, 1.82, 1.30, 1.30, 0.52, 2.90, 'C', 75.8, 132.3),
    '1992-2005': R(128.79, 1.97, 2.50, 2.50, 2.50, 2.90, 'C', 81.8, 110.7),
    '2006-2014': R(136.67, 1.85, 2.50, 2.50, 2.50, 1.80, 'C', 76.9, 91.8),
    '2015-2020': R(119.70, 1.84, 4.50, 6.00, 3.50, 1.80, 'C', 76.7, 79.4),
    '2021+':     R(119.70, 1.84, 4.70, 6.30, 3.70, 1.40, 'D', 76.7, null, 1)
  },
  tussen: {
    'tot1945':   R(108.96, 1.46, 0.35, 2.00, 0.15, 2.90, 'A', 107.8, 160.7),
    '1946-1964': R(97.87, 1.47, 0.35, 0.72, 0.15, 2.90, 'A', 61.6, 162.5),
    '1965-1974': R(114.90, 1.36, 0.43, 0.86, 0.17, 2.90, 'A', 57.5, 141.9),
    '1975-1991': R(113.60, 1.35, 1.30, 1.30, 0.52, 2.90, 'C', 57.0, 108.4),
    '1992-2005': R(124.45, 1.45, 2.50, 2.50, 2.50, 1.80, 'C', 61.0, 81.4),
    '2006-2014': R(119.13, 1.38, 2.50, 2.50, 2.50, 1.80, 'C', 58.3, 74.5),
    '2015-2020': R(120.00, 1.35, 4.50, 6.00, 3.50, 1.80, 'C', 57.0, null, 1),
    '2021+':     R(120.00, 1.35, 4.70, 6.30, 3.70, 1.40, 'D', 57.0, null, 1)
  },
  maisonnette: {
    'tot1945':   R(101.04, 0.95, 0.19, 0.35, 0.15, 2.90, 'A', 45.0, 154.9),
    '1946-1964': R(101.04, 0.95, 0.19, 0.35, 0.15, 2.90, 'A', 45.0, 154.9),
    '1965-1974': R(81.26, 1.13, 0.43, 0.86, 0.17, 2.90, 'A', 50.8, 157.7),
    '1975-1991': R(85.77, 1.06, 1.30, 1.30, 1.30, 2.90, 'C', 47.6, 93.6),
    '1992-2005': R(106.20, 0.93, 2.50, 2.50, 2.50, 2.90, 'C', 45.0, 76.0),
    '2006-2014': R(113.05, 1.07, 2.50, 2.50, 2.50, 1.80, 'D', 48.2, 58.8),
    '2015-2020': R(113.05, 1.07, 4.50, 6.00, 3.50, 1.80, 'D', 48.2, 51.2),
    '2021+':     R(113.05, 1.07, 4.70, 6.30, 3.70, 1.40, 'D', 48.2, null, 1)
  },
  galerij: {
    'tot1945':   R(72.75, 0.86, 0.35, 0.72, 0.15, 2.90, 'A', 45.0, 144.4),
    '1946-1964': R(72.75, 0.86, 0.35, 0.72, 0.15, 2.90, 'A', 45.0, 144.4),
    '1965-1974': R(84.00, 0.68, 0.43, 0.86, 0.17, 2.90, 'C', 45.0, 111.2),
    '1975-1991': R(67.25, 0.88, 1.30, 1.30, 0.52, 2.90, 'C', 45.0, 90.2),
    '1992-2005': R(76.70, 0.85, 2.50, 2.50, 2.50, 2.90, 'C', 45.0, 75.4),
    '2006-2014': R(87.55, 0.83, 2.50, 2.50, 2.50, 1.80, 'C', 45.0, 66.0),
    '2015-2020': R(82.13, 0.70, 4.50, 6.00, 3.50, 1.80, 'D', 45.0, 35.0),
    '2021+':     R(82.13, 0.70, 4.70, 6.30, 3.70, 1.40, 'D', 45.0, null, 1)
  },
  portiek: {
    'tot1945':   R(64.20, 1.13, 0.19, 0.35, 0.15, 2.90, 'A', 104.4, 176.6),
    '1946-1964': R(67.00, 1.24, 0.35, 0.72, 0.15, 2.90, 'A', 55.7, 154.2),
    '1965-1974': R(74.67, 1.01, 0.43, 0.86, 0.17, 2.90, 'C', 45.4, 120.7),
    '1975-1991': R(67.00, 1.09, 1.30, 1.30, 0.52, 2.90, 'C', 49.1, 98.3),
    '1992-2005': R(87.90, 1.07, 2.50, 2.50, 2.50, 2.90, 'C', 48.0, 79.3),
    '2006-2014': R(87.00, 1.07, 2.50, 2.50, 2.50, 1.80, 'C', 48.3, 73.7),
    '2015-2020': R(59.00, 1.33, 4.50, 6.00, 3.50, 1.80, 'C', 59.7, 83.8),
    '2021+':     R(59.00, 1.33, 4.70, 6.30, 3.70, 1.40, 'D', 59.7, null, 1)
  }
};

// Kenmerken per bouwperiode: oorspronkelijke staat (voor radiatoren), kierdichting, deuren, koudebruggen
const BOUW = {
  'tot1945':   { org: { gevel: 0.25, dak: 0.22, vloer: 0.15, glas: 'enkel' },  qv10: 2.4, qv10org: 3.0, uDeur: 3.4, tb: 0.10, regime: [90, 70], massief: true },
  '1946-1964': { org: { gevel: 0.35, dak: 0.30, vloer: 0.15, glas: 'enkel' },  qv10: 2.2, qv10org: 2.6, uDeur: 3.4, tb: 0.10, regime: [90, 70] },
  '1965-1974': { org: { gevel: 0.43, dak: 0.50, vloer: 0.17, glas: 'enkel' },  qv10: 2.0, qv10org: 2.2, uDeur: 3.4, tb: 0.10, regime: [90, 70] },
  '1975-1991': { org: { gevel: 1.30, dak: 1.30, vloer: 0.52, glas: 'dubbel' }, qv10: 1.5, qv10org: 1.7, uDeur: 3.0, tb: 0.09, regime: [85, 65] },
  '1992-2005': { org: { gevel: 2.50, dak: 2.50, vloer: 2.50, glas: 'dubbel' }, qv10: 1.1, qv10org: 1.2, uDeur: 2.5, tb: 0.07, regime: [80, 60] },
  '2006-2014': { org: { gevel: 2.50, dak: 2.50, vloer: 2.50, glas: 'hrpp' },   qv10: 0.85, qv10org: 0.9, uDeur: 2.2, tb: 0.06, regime: [70, 50] },
  '2015-2020': { org: { gevel: 4.50, dak: 6.00, vloer: 3.50, glas: 'hrpp' },   qv10: 0.65, qv10org: 0.7, uDeur: 1.6, tb: 0.05, regime: [55, 45] },
  '2021+':     { org: { gevel: 4.70, dak: 6.30, vloer: 3.70, glas: 'triple' }, qv10: 0.45, qv10org: 0.5, uDeur: 1.4, tb: 0.04, regime: [35, 30], vloerverwarming: true }
};

// Gemiddelde huidige isolatie van de voorraad per bouwperiode (incl. na-isolatie volgens RVO Voorbeeldwoningen 2022:
// aandeel geïsoleerde gevels, daken en vloeren en glasverdeling per periode). Equivalente Rc / U.
const VOORRAAD = {
  eg: {
    'tot1945':   { gevel: 0.60, dak: 1.20, vloer: 0.31, u: 3.2 },
    '1946-1964': { gevel: 0.72, dak: 1.26, vloer: 0.29, u: 2.7 },
    '1965-1974': { gevel: 0.96, dak: 1.45, vloer: 0.42, u: 2.7 },
    '1975-1991': { gevel: 1.30, dak: 1.40, vloer: 1.03, u: 2.7 },
    '1992-2005': { gevel: 2.50, dak: 2.50, vloer: 2.50, u: 2.4 },
    '2006-2014': { gevel: 2.70, dak: 2.80, vloer: 2.70, u: 1.8 },
    '2015-2020': { gevel: 4.50, dak: 6.00, vloer: 3.50, u: 1.65 },
    '2021+':     { gevel: 4.70, dak: 6.30, vloer: 3.70, u: 1.3 }
  },
  mg: {
    'tot1945':   { gevel: 0.30, dak: 0.45, vloer: 0.20, u: 3.1 },
    '1946-1964': { gevel: 0.45, dak: 0.90, vloer: 0.20, u: 2.9 },
    '1965-1974': { gevel: 0.70, dak: 1.00, vloer: 0.25, u: 2.8 },
    '1975-1991': { gevel: 1.30, dak: 1.30, vloer: 0.80, u: 2.8 },
    '1992-2005': { gevel: 2.50, dak: 2.50, vloer: 2.50, u: 2.5 },
    '2006-2014': { gevel: 2.60, dak: 2.70, vloer: 2.60, u: 1.8 },
    '2015-2020': { gevel: 4.50, dak: 6.00, vloer: 3.50, u: 1.7 },
    '2021+':     { gevel: 4.70, dak: 6.30, vloer: 3.70, u: 1.3 }
  }
};
const GLAS = {
  enkel:  { naam: 'Enkel glas', u: 5.1, g: 0.85 },
  dubbel: { naam: 'Dubbel glas', u: 2.9, g: 0.75 },
  hrpp:   { naam: 'HR++ glas', u: 1.8, g: 0.60 },
  triple: { naam: 'Triple glas, nieuwe kozijnen', u: 1.0, g: 0.50 }
};
const glasFromU = u => u >= 4 ? 'enkel' : u >= 2.4 ? 'dubbel' : u >= 1.3 ? 'hrpp' : 'triple';
const gFromU = u => u >= 5.1 ? 0.85 : u >= 2.9 ? 0.75 + 0.10 * (u - 2.9) / 2.2 : u >= 1.8 ? 0.60 + 0.15 * (u - 1.8) / 1.1 : u >= 1.0 ? 0.50 + 0.10 * (u - 1.0) / 0.8 : 0.5;

const VENT = {
  A:  { naam: 'Natuurlijk (roosters, ramen)', fan: 0 },
  C:  { naam: 'Mechanische afzuiging', fan: 25 },
  C4: { naam: 'CO₂-gestuurde afzuiging', fan: 18 },
  D:  { naam: 'Balansventilatie met WTW', fan: 42 }
};

const uWall = rc => 1 / (0.13 + rc + 0.04);
const uRoof = rc => 1 / (0.10 + rc + 0.04);
const uFloor = rc => 1 / (0.17 + rc + 0.17);

// ---------- huishouden ----------
const STROOM_PP = [0, 1640, 2550, 3080, 3600, 3980];   // kWh/jaar excl. warmtepomp/auto (Nibud/CBS 2025)
const huishoudStroom = n => { if (n >= 5) return 3980 + 300 * (n - 5); const i = Math.max(1, Math.floor(n)), f = Math.max(0, n - i); return STROOM_PP[i] * (1 - f) + STROOM_PP[Math.min(i + 1, 5)] * f; };

// ---------- profielen (aandeel per uur) ----------
const norm = a => { const s = a.reduce((x, y) => x + y, 0); return a.map(x => x / s); };
// Overig huishoudverbruik (verlichting, koelkast, tv, computers, sluipverbruik) per uur. Afgeleid van het standaardprofiel
// elektriciteit 2027 (E1B, aansluitingen zonder teruglevering, slimme meter; NEDU/Het Normo, commissie verbruiksprofielen),
// min wat het model apart per uur uitrekent: apparaten, koken (helft elektrisch), ventilatie en cv-pomp (woningvoorraad met cv-ketel).
// Vorm per seizoen [winter nov–feb, voor/najaar mrt–apr en sep–okt, zomer mei–aug] en dagtype [werkdag, zaterdag, zon- en feestdag];
// licht afgevlakt (1-2-1 over drie uur). Zie tests/t11.js voor de toets van het totale profiel aan E1B.
const REST_VORM = [
  [[0.637,0.681,0.675,0.631,0.627,0.689,0.843,1.056,1.236,1.278,1.26,1.27,1.171,1.021,1.016,1.093,1.105,1.093,1.263,1.463,1.296,0.964,0.77,0.66], [0.937,0.834,0.743,0.686,0.658,0.669,0.742,0.926,1.14,1.262,1.326,1.275,1.109,1.005,1.066,1.234,1.28,1.156,1.216,1.388,1.289,1.094,1.02,0.998], [0.883,0.815,0.73,0.668,0.632,0.629,0.669,0.8,0.97,1.093,1.205,1.207,1.068,0.975,1.046,1.228,1.296,1.199,1.273,1.446,1.337,1.103,0.964,0.91]],
  [[0.794,0.764,0.708,0.66,0.668,0.736,0.884,1.034,1.111,1.095,1.076,1.116,1.039,0.969,1.093,1.199,1.133,1.115,1.312,1.519,1.479,1.227,0.991,0.855], [1.078,0.915,0.817,0.757,0.724,0.733,0.808,0.997,1.228,1.317,1.271,1.201,1.082,0.913,0.806,0.813,0.882,0.95,1.094,1.352,1.524,1.457,1.295,1.205], [0.919,0.789,0.715,0.665,0.631,0.632,0.677,0.819,1.009,1.069,1.013,0.951,0.902,0.864,0.83,0.816,0.869,0.977,1.084,1.229,1.395,1.336,1.115,1.012]],
  [[0.92,0.851,0.773,0.766,0.791,0.831,0.918,1.019,1.061,1.042,1.064,1.126,1.132,1.102,1.104,1.187,1.201,1.035,1.042,1.2,1.117,0.951,0.896,0.908], [1.05,0.975,0.894,0.825,0.787,0.789,0.835,0.929,0.982,0.948,0.967,0.993,0.915,0.835,0.803,0.778,0.758,0.789,0.821,0.933,1.096,1.103,1.093,1.104], [1.101,1.009,0.922,0.85,0.808,0.8,0.827,0.906,0.989,1.035,1.127,1.204,1.169,1.102,1.058,0.968,0.845,0.833,0.927,1.151,1.367,1.364,1.289,1.207]]
];
const REST_M = [1.18,1.021,0.976,0.949,0.944,0.943,0.982,0.982,0.986,0.873,0.987,1.175];   // maandfactor overig verbruik (idem)
// maandfactor totaal huishoudverbruik (E1B 2027), gebruikt voor de interne warmtelast
const M_BASE = [1.182,1.121,1.047,0.96,0.889,0.899,0.88,0.871,0.908,0.982,1.104,1.162];
const P_DHW = norm([1,0.5,0.5,0.5,0.5,2,6,14,10,6,4,3,4,3,2,2,3,5,7,7,7,7,5,2]);
const P_KOOK = norm([0.5,0.3,0.3,0.3,0.3,0.5,1,3,3,1.5,1,1.5,8,6,2,1.5,2,20,30,15,5,2,1,0.7]);
const P_EV_DIV = norm([3,2,1.5,1,1,1,1,1.5,2,2,2,2,2,2,2.5,3,5,8,10,10,9,8,7,5]);  // ongestuurd thuisladen, gemiddeld over veel auto's
const P_EV_SLIM_DIV = norm([14,15,15,14,13,12,6,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,5]);

// ---------- klimaat (synthetisch typisch jaar, Eelde) ----------
const MDAYS = [31,28,31,30,31,30,31,31,30,31,30,31];
const TMON = [2.7,3.0,5.6,9.1,12.8,15.6,17.7,17.3,14.0,10.1,6.2,3.3];
const AMP = [2.2,2.8,3.8,4.6,5.0,5.0,5.0,4.8,4.4,3.4,2.4,2.0];
const WMON = [4.9,4.7,4.6,4.0,3.7,3.5,3.5,3.4,3.7,4.1,4.4,4.8];
const PVM = [22,40,75,108,125,122,122,108,82,54,27,15];         // kWh per kWp per maand (≈ 900 per jaar), zuid 35°
const PV_MAX = 0.85;   // kW per kWp: hoger komt een uur niet (omvormer, paneeltemperatuur); aanname
const SOLV = [20,33,52,70,82,80,82,75,58,40,23,15];             // kWh/m2 per maand op gevel, gemiddelde oriëntatie
const M_EL = [1.15,1.10,1.00,0.88,0.80,0.82,0.86,0.88,0.96,1.05,1.18,1.22];
const M_GAS = [1.08,1.06,1.02,0.97,0.94,0.94,0.95,0.96,0.97,1.00,1.04,1.07];
const S_EL = [0.82,0.78,0.76,0.75,0.77,0.85,0.98,1.12,1.15,1.05,0.98,0.95,0.93,0.92,0.94,1.00,1.10,1.28,1.38,1.30,1.15,1.05,0.95,0.88];

function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

let CLIMATE = null;
function climate() {
  if (CLIMATE) return CLIMATE;
  const r = mulberry32(20261122);
  const gauss = () => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const D = 365, H = 8760;
  const monthOfDay = new Int8Array(D); { let d = 0; for (let m = 0; m < 12; m++) for (let i = 0; i < MDAYS[m]; i++) monthOfDay[d++] = m; }
  const mid = []; { let acc = 0; for (let m = 0; m < 12; m++) { mid.push(acc + MDAYS[m] / 2); acc += MDAYS[m]; } }
  const Td = new Float64Array(D);
  for (let d = 0; d < D; d++) {
    let m1 = 11, m2 = 0;
    for (let m = 0; m < 12; m++) if (mid[m] <= d + 0.5) m1 = m;
    m2 = (m1 + 1) % 12;
    let x0 = mid[m1], x1 = mid[m2]; if (x1 < x0) x1 += 365; let x = d + 0.5; if (x < x0) x += 365;
    const f = (x - x0) / (x1 - x0), w = 0.5 - 0.5 * Math.cos(Math.PI * f);
    Td[d] = TMON[m1] * (1 - w) + TMON[m2] * w;
  }
  let a = 0;
  const an = new Float64Array(D);
  for (let d = 0; d < D; d++) { const m = monthOfDay[d]; const sd = (m <= 1 || m >= 11) ? 3.8 : (m === 2 || m === 10) ? 3.2 : (m >= 5 && m <= 7) ? 2.3 : 2.8; a = 0.8 * a + Math.sqrt(1 - 0.64) * sd * gauss(); an[d] = a; }
  for (let d = 0; d < D; d++) Td[d] += an[d];
  { let d0 = 0; for (let m = 0; m < 12; m++) { let s = 0; for (let i = 0; i < MDAYS[m]; i++) s += Td[d0 + i]; const c = TMON[m] - s / MDAYS[m]; for (let i = 0; i < MDAYS[m]; i++) Td[d0 + i] += c; d0 += MDAYS[m]; } }
  // wind
  const Wd = new Float64Array(D);
  { let d0 = 0; for (let m = 0; m < 12; m++) { let s = 0; for (let i = 0; i < MDAYS[m]; i++) { Wd[d0 + i] = Math.exp(0.38 * gauss()); s += Wd[d0 + i]; } for (let i = 0; i < MDAYS[m]; i++) Wd[d0 + i] *= WMON[m] * MDAYS[m] / s; d0 += MDAYS[m]; } }
  // zon: helderheid per dag (AR) en heldere-hemelprofiel
  const kd = new Float64Array(D); let b = 0;
  for (let d = 0; d < D; d++) { b = 0.55 * b + Math.sqrt(1 - 0.3) * gauss(); kd[d] = clamp(0.55 + 0.25 * b, 0.12, 1.0); }
  const lat = 53.1 * Math.PI / 180;
  const pv = new Float64Array(H), te = new Float64Array(H), hourOfDay = new Int8Array(H), mon = new Int8Array(H), dayIdx = new Int16Array(H);
  const pvDay = new Float64Array(D);
  // zonnepanelen per opstelling: instraling op het paneelvlak (directe zon + diffuus isotroop + grondreflectie 0,2)
  // zuid: 35° helling; oost-west: helft oost, helft west, 12° (gangbaar op platte daken; Zonneplan: 10–13°)
  const OR = { zuid: [[0, 35, 1]], oostwest: [[-90, 12, 0.5], [90, 12, 0.5]] };
  const pvOr = {}, pvOrDay = {}; for (const k in OR) { pvOr[k] = new Float64Array(H); pvOrDay[k] = new Float64Array(D); }
  for (let d = 0; d < D; d++) {
    const m = monthOfDay[d];
    const decl = 23.45 * Math.PI / 180 * Math.sin(2 * Math.PI * (284 + d + 1) / 365);
    const noon = (m >= 3 && m <= 9) ? 13.7 : 12.7; // zomertijd
    for (let h = 0; h < 24; h++) {
      const i = d * 24 + h;
      const w = (h + 0.5 - noon) * 15 * Math.PI / 180;
      const cz = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(w);
      const clear = cz > 0 ? 1098 * cz * Math.exp(-0.057 / Math.max(cz, 0.02)) / 1000 : 0;
      pv[i] = clear * kd[d] * (0.75 + 0.25 * Math.sqrt(Math.max(cz, 0))); pvDay[d] += pv[i];
      if (cz > 0.01) {
        const ghi = clear * kd[d], fd = clamp(1 - 1.1 * (kd[d] - 0.2), 0.15, 1), dh = ghi * fd, dni = ghi * (1 - fd) / cz;
        const sz = Math.sqrt(1 - cz * cz), az = Math.atan2(Math.sin(w), Math.cos(w) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat));
        for (const k in OR) { let poa = 0; for (const [azp, tilt, f] of OR[k]) { const b = tilt * Math.PI / 180, ct = cz * Math.cos(b) + sz * Math.sin(b) * Math.cos(az - azp * Math.PI / 180);
            poa += f * (dni * Math.max(0, ct) + dh * (1 + Math.cos(b)) / 2 + ghi * 0.2 * (1 - Math.cos(b)) / 2); }
          pvOr[k][i] = poa; pvOrDay[k][d] += poa; }
      }
      te[i] = Td[d] + AMP[m] * Math.cos(2 * Math.PI * (h - 15) / 24) * (0.55 + 0.6 * kd[d]);
      hourOfDay[i] = h; mon[i] = m; dayIdx[i] = d;
    }
  }
  // schaal zon naar maandopbrengst PV en gevelinstraling
  const solDay = new Float64Array(D);
  { let d0 = 0; for (let m = 0; m < 12; m++) { let s = 0; for (let i = 0; i < MDAYS[m]; i++) s += pvDay[d0 + i]; const f = PVM[m] / s;
      for (let i = 0; i < MDAYS[m]; i++) { const d = d0 + i; for (let h = 0; h < 24; h++) pv[d * 24 + h] *= f; solDay[d] = SOLV[m] * pvDay[d] / s; pvDay[d] *= f; }
      // zuid volgt de maandopbrengst PVM; oost-west krijgt dezelfde schaal, zodat het verschil uit de instraling komt
      let sz = 0; for (let i = 0; i < MDAYS[m]; i++) sz += pvOrDay.zuid[d0 + i];
      const fz = PVM[m] / sz;
      for (const k in pvOr) for (let i = 0; i < MDAYS[m]; i++) { const d = d0 + i; pvOrDay[k][d] = 0; for (let h = 0; h < 24; h++) { const j = d * 24 + h; pvOr[k][j] = Math.min(PV_MAX, pvOr[k][j] * fz); pvOrDay[k][d] += pvOr[k][j]; } }
      d0 += MDAYS[m]; } }
  // verhouding oost-west / zuid per uur op een heldere winter- en zomerdag (voor het dagprofiel van de netimpact)
  const pvRatio = {};
  for (const k in pvOr) { pvRatio[k] = {};
    for (const [nm, a, b] of [['koud', 0, 58], ['zomer', 150, 212]]) { let bd = a; for (let d = a; d <= b; d++) if (pvOrDay.zuid[d] > pvOrDay.zuid[bd]) bd = d;
      pvRatio[k][nm] = Array.from({ length: 24 }, (_, h) => { const z = pvOr.zuid[bd * 24 + h], o = pvOr[k][bd * 24 + h]; return z > 0.01 ? o / z : o > 0.005 ? 2 : 0; }); } }
  // stroomprijs (relatief, jaargemiddelde 1)
  const el = new Float64Array(H);
  const mEl = norm(M_EL.map((x, m) => x * MDAYS[m])).map((x, m) => x * 365 / MDAYS[m]);
  const sEl = norm(S_EL).map(x => x * 24);
  { let d0 = 0;
    for (let m = 0; m < 12; m++) {
      const pvMax = Math.max(...Array.from(pv.slice(d0 * 24, (d0 + MDAYS[m]) * 24)));
      let s = 0;
      for (let i = 0; i < MDAYS[m]; i++) {
        const d = d0 + i;
        const wf = clamp(1 + 0.30 * (WMON[m] - Wd[d]) / WMON[m] + 0.025 * (TMON[m] - Td[d]), 0.55, 1.7);
        for (let h = 0; h < 24; h++) { const k = d * 24 + h; el[k] = sEl[h] * wf - 1.35 * pv[k] / pvMax; s += el[k]; }
      }
      // normaliseer maandgemiddelde, behoud negatieve uren
      const mean = s / (MDAYS[m] * 24);
      for (let i = d0 * 24; i < (d0 + MDAYS[m]) * 24; i++) el[i] = mEl[m] * (el[i] - mean + 1);
      d0 += MDAYS[m];
    }
  }
  const gas = new Float64Array(D);
  { const mG = norm(M_GAS.map((x, m) => x * MDAYS[m])).map((x, m) => x * 365 / MDAYS[m]); let s = 0;
    for (let d = 0; d < D; d++) { const m = monthOfDay[d]; gas[d] = mG[m] * (1 + 0.012 * (TMON[m] - Td[d])); s += gas[d]; }
    for (let d = 0; d < D; d++) gas[d] *= D / s; }
  CLIMATE = { te, pv, pvOr, pvOrDay, pvRatio, el, gas, Td, Wd, solDay, pvDay, hourOfDay, mon, dayIdx, monthOfDay };
  return CLIMATE;
}

// ---------- woning: geometrie en warmteverliescoëfficiënten ----------
function dwelling(cfg) {
  const T = TYPES[cfg.type], P = RVO[cfg.type][cfg.period], B = BOUW[cfg.period];
  const ag = cfg.ag || P.ag;
  const sc = Math.pow(ag / P.ag, 0.85);
  const Als0 = P.vf * P.ag * sc;
  const A = {};
  for (const k in T.frac) A[k] = T.frac[k] * Als0;
  if (T.groep === 'mg') {
    if (cfg.positie === 'boven' || cfg.positie === 'beide') A.dak = ag / T.lagen;
    if (cfg.positie === 'onder' || cfg.positie === 'beide') A.vloer = ag / T.lagen;
  }
  const Als = Object.values(A).reduce((x, y) => x + y, 0);
  const uR = cfg.uRaam, g = { u: uR, g: gFromU(uR) };
  const uDeur = cfg.deurGeisoleerd ? 1.4 : B.uDeur;
  const H = {};                                        // W/K, t.o.v. (Ti - Te), vloer apart
  H.gevel = A.gevel * uWall(cfg.rcGevel);
  H.ramen = A.ramen * g.u;
  H.deur = A.deur * uDeur * (cfg.type === 'portiek' ? 0.5 : 1);
  if (A.dak) H.dak = A.dak * uRoof(cfg.rcDak) * (T.groep === 'eg' ? 0.9 : 1);
  if (A.binnen) H.binnen = A.binnen * (pIdx(cfg.period) >= 4 ? 0.6 : 1.6) * 0.5;
  const tb = B.tb;
  const Aext = (A.gevel || 0) + (A.ramen || 0) + (A.deur || 0) + (A.dak || 0) + (A.vloer || 0);
  H.kb = tb * Aext;
  const Hvloer = A.vloer ? A.vloer * uFloor(cfg.rcVloer) : 0;   // naar kruipruimte/berging
  // infiltratie: lekoppervlak uit qv10
  const q10 = cfg.qv10 * ag / 1000;                    // m3/s bij 10 Pa
  const AL = q10 * Math.pow(0.4, 0.65) * 1e4 / Math.sqrt(2 * 4 / 1.2);   // cm2 (ELA bij 4 Pa)
  const Cs = T.groep === 'eg' ? 0.00029 : 0.00020, Cw = T.groep === 'eg' ? 0.000231 : 0.00030;
  // ventilatiedebiet
  const qn = 30 + 0.55 * ag;
  const V = { A: { q: 0.30 * ag, bal: false }, C: { q: qn, bal: false }, C4: { q: 0.7 * qn, bal: false }, D: { q: 0.85 * qn, bal: true, eta: 0.80 } }[cfg.vent];
  const hs = cfg.hScale || 1;
  if (hs !== 1) { for (const k in H) H[k] *= hs; }
  const V2 = hs !== 1 ? Object.assign({}, V, { q: V.q * hs }) : V;
  return { T, P, B, ag, A, Als, H, Hvloer: Hvloer * hs, AL: AL * hs, Cs, Cw, V: V2, g, sc };
}

function qInf(dw, dT, wind) { return 3.6 * dw.AL * Math.sqrt(dw.Cs * Math.max(dT, 0) + dw.Cw * wind * wind); }
function qVentEff(dw, dT, wind) {       // effectief debiet m3/h t.b.v. warmteverlies
  const qi = qInf(dw, dT, wind), V = dw.V;
  if (V.bal) return { q: V.q * (1 - V.eta) + qi, qi, qm: V.q };
  return { q: Math.hypot(V.q, qi), qi, qm: V.q };
}
const tKruip = te => 0.4 * te + 7.5;
const FCAL = 0.80;   // kalibratie warmteverlies t.o.v. rekenwaarden (vgl. warmteverliesmodel v3.1: 0,84)

// warmteverlies per bouwdeel (W) bij Ti/Te
function lossParts(dw, ti, te, wind) {
  const dT = ti - te, o = {};
  o.gevel = dw.H.gevel * dT; o.ramen = dw.H.ramen * dT; o.deur = dw.H.deur * dT;
  if (dw.H.dak !== undefined) o.dak = dw.H.dak * dT;
  if (dw.H.binnen !== undefined) o.binnen = dw.H.binnen * dT;
  o.kb = dw.H.kb * dT;
  if (dw.Hvloer) o.vloer = dw.Hvloer * (ti - tKruip(te));
  const v = qVentEff(dw, dT, wind);
  o.vent = RHOC * v.q * dT;
  return o;
}
const sumObj = o => Object.values(o).reduce((x, y) => x + y, 0);

const LK = ['gevel', 'ramen', 'deur', 'dak', 'binnen', 'kb', 'vloer', 'vent'];
// snelle variant: vult out[0..7] in volgorde LK, geeft som terug
function lossArr(dw, ti, te, wind, out) {
  const dT = ti - te, H = dw.H;
  out[0] = H.gevel * dT; out[1] = H.ramen * dT; out[2] = H.deur * dT; out[3] = (H.dak || 0) * dT; out[4] = (H.binnen || 0) * dT; out[5] = H.kb * dT;
  out[6] = dw.Hvloer ? dw.Hvloer * (ti - tKruip(te)) : 0;
  const qi = 3.6 * dw.AL * Math.sqrt(dw.Cs * (dT > 0 ? dT : 0) + dw.Cw * wind * wind), V = dw.V;
  const q = V.bal ? V.q * (1 - V.eta) + qi : Math.sqrt(V.q * V.q + qi * qi);
  out[7] = RHOC * q * dT;
  return out[0] + out[1] + out[2] + out[3] + out[4] + out[5] + out[6] + out[7];
}


// ---------- twee zones: beneden (woonkamer) en boven (slaapkamers) ----------
const PV_RICHTING = { zuid: 'Zuid', oostwest: 'Oost-west' };
const pvRichting = cfg => PV_RICHTING[cfg.pvRichting] ? cfg.pvRichting : 'zuid';
const twoZone = cfg => TYPES[cfg.type].groep === 'eg' || cfg.type === 'maisonnette';
const ZSHARE = { gevel: 0.5, ramen: 0.5, deur: 1, dak: 0, binnen: 0.5, kb: 0.5, vloer: 1, vent: 0.55 };
// koppeling tussen de zones: tussenvloer (U ≈ 2,0 W/m²K) en luchtuitwisseling via trap/overloop (≈ 100 m³/h)
function coupling(cfg, ag) { const a = TYPES[cfg.type].groep === 'eg' ? ag / 2.4 : ag / 2; return { Hc: 2.3 * a + 50, Afp: a }; }
function zoneLoss(dw, tb, tu, te, wind, two) {
  const pb = lossParts(dw, tb, te, wind);
  if (!two) return { LB: sumObj(pb), LU: 0, pb, pu: null };
  const pu = lossParts(dw, tu, te, wind);
  let LB = 0, LU = 0;
  for (const k in pb) { const s = ZSHARE[k] !== undefined ? ZSHARE[k] : 0.5; LB += s * pb[k]; LU += (1 - s) * pu[k]; }
  return { LB, LU, pb, pu };
}
function designZones(cfg, dw) {
  const two = twoZone(cfg), tu = two ? (cfg.tslaap === undefined ? TSLAAP0 : cfg.tslaap) : TI_D;
  const z = zoneLoss(dw, TI_D, tu, TE_D, 5, two);
  return { two, tu, LB: z.LB, LU: z.LU, Pd: z.LB + z.LU };
}
function designLoss(dw) { return lossParts(dw, TI_D, TE_D, 5); }
function designParts(cfg, dw, te, wind) {   // verlies per bouwdeel, woonkamer 20 °C en slaapkamers op tslaap
  const pb = lossParts(dw, TI_D, te, wind === undefined ? 5 : wind);
  if (!twoZone(cfg)) return pb;
  const pu = lossParts(dw, cfg.tslaap === undefined ? TSLAAP0 : cfg.tslaap, te, wind === undefined ? 5 : wind), o = {};
  for (const k in pb) { const sh = ZSHARE[k] !== undefined ? ZSHARE[k] : 0.5; o[k] = sh * pb[k] + (1 - sh) * pu[k]; }
  return o;
}

// ---------- afgiftesysteem en aanvoertemperatuur ----------
function lmtd(ts, tr, ti) { const a = ts - ti, b = tr - ti; if (a <= 0 || b <= 0) return 0; if (Math.abs(a - b) < 1e-6) return a; return (a - b) / Math.log(a / b); }
const FRAD = (s, r, ti) => Math.pow(lmtd(s, r, ti === undefined ? 20 : ti) / 50, 1.3);
const DT_HP = 6;   // verschil aanvoer-retour bij warmtepompregime
function radCap(P50, ts, tr) {
  if (!P50) return 0;
  const tret = ts - DT_HP;
  const d = tret > tr + 0.3 ? lmtd(ts, tret, tr) : Math.max(0, ts - DT_HP / 2 - tr);
  return P50 * Math.pow(Math.max(d, 0) / 50, 1.3);
}
// vloerverwarming: 4,2 W/m²K tussen gemiddelde watertemperatuur en ruimte, begrensd door 29 °C vloeroppervlak
const floorQmax = tr => 8.92 * Math.pow(Math.max(29 - tr, 0), 1.1);
function floorCap(A, ts, tr) { if (!A) return 0; return A * Math.min(4.2 * Math.max(0, ts - DT_HP / 2 - tr), floorQmax(tr)); }
function originalZones(cfg) {   // radiatoren zoals ooit ontworpen: woonkamer 20 °C, slaapkamers 18 °C, originele isolatie
  const B = BOUW[cfg.period], P = RVO[cfg.type][cfg.period];
  const c0 = Object.assign({}, cfg, { rcGevel: Math.min(B.org.gevel, P.rcGevel), rcDak: Math.min(B.org.dak, P.rcDak), rcVloer: Math.min(B.org.vloer, P.rcVloer), uRaam: Math.max(GLAS[B.org.glas].u, P.uRaam), qv10: B.qv10org, vent: P.vent === 'D' ? 'D' : (pIdx(cfg.period) >= 4 ? 'C' : 'A'), hScale: 1 });
  const dw = dwelling(c0), two = twoZone(cfg);
  const z = zoneLoss(dw, TI_D, 18, TE_D, 5, two);
  const Hc = two ? coupling(cfg, dw.ag).Hc : 0;
  return { LB: z.LB + Hc * 2, LU: z.LU, P: z.LB + z.LU };
}
const AFGIFTE = {
  bestaand:  { naam: 'Radiatoren uit het bouwjaar' },
  modern:    { naam: 'Moderne radiatoren (70/50 °C)' },
  groter:    { naam: 'Extra of grotere radiatoren (+50%)' },
  lt:        { naam: 'LT-radiatoren of convectoren' },
  vvbeneden: { naam: 'Vloerverwarming beneden, radiatoren boven' },
  vv:        { naam: 'Vloerverwarming in de hele woning' }
};
// Aanvoertemperatuur bij -10 °C, met twee zones: beneden 20 °C, slaapkamers minimaal tslaap. De slaapkamers krijgen
// warmte van beneden via de tussenvloer en de trap; hun eigen radiatoren hoeven dus minder te leveren.
const TSLAAP0 = 16;   // gangbare slaapkamertemperatuur (referentie bij de kalibratie op CBS-verbruik)
const FLOOR_TSMAX = 20 + DT_HP / 2 + floorQmax(20) / 4.2;   // ≈ 47 °C: daarboven wordt de vloer te warm
function emission(cfg, dz, dw) {
  const B = BOUW[cfg.period], two = dz.two, type = cfg.afgifte;
  const { Hc, Afp } = coupling(cfg, dw.ag);
  const TU0 = dz.tu;
  const AB = two ? Afp * 0.85 : dw.ag * 0.85, AU = two ? Afp * 0.85 : 0;
  const org = originalZones(cfg);
  const vvOrg = !!B.vloerverwarming;
  const radB0 = 1.1 * org.LB / FRAD(B.regime[0], B.regime[1], 20), radU0 = 1.1 * org.LU / FRAD(B.regime[0], B.regime[1], 18);
  // nieuwe afgifte wordt ontworpen op de rekenwaarde (ISSO 51) van nu, woonkamer inclusief verlies naar de slaapkamers
  const LBd = dz.LB + (two ? Hc * (TI_D - TU0) : 0);
  const modB = 1.1 * LBd / FRAD(70, 50, 20), modU = 1.1 * dz.LU / FRAD(70, 50, TU0);
  const ltB = LBd / FRAD(45, 39, 20), ltU = dz.LU / FRAD(45, 39, TU0);
  const grB = 1.5 * (vvOrg ? modB : radB0), grU = 1.5 * (vvOrg ? modU : radU0);
  let eB, eU, n = 1.3, floorB = false, floorU = false;
  const rad = P50 => (ts, tr) => radCap(P50, ts, tr), flo = A => (ts, tr) => floorCap(A, ts, tr);
  if (type === 'bestaand') { if (vvOrg) { eB = flo(AB); eU = flo(AU); n = 1.1; floorB = floorU = true; } else { eB = rad(radB0); eU = rad(radU0); } }
  else if (type === 'modern') { eB = rad(modB); eU = rad(modU); }
  else if (type === 'groter') { eB = rad(grB); eU = rad(grU); }
  else if (type === 'lt') { eB = rad(Math.max(ltB, grB)); eU = rad(Math.max(ltU, grU)); }
  else if (type === 'vvbeneden') { eB = flo(AB); floorB = true; if (vvOrg) { eU = flo(AU); floorU = true; } else eU = rad(radU0); n = 1.2; }
  else { eB = flo(AB); eU = flo(AU); n = 1.1; floorB = floorU = true; }
  const TB = TI_D, TU = dz.tu;
  // toets op het werkelijke (gekalibreerde) warmteverlies bij -10 °C; de rekenwaarde ligt ≈ 25% hoger
  const LB = T => FCAL * dz.LB * (T - TE_D) / (TB - TE_D), LU = T => FCAL * dz.LU * (T - TE_D) / Math.max(1, TU - TE_D);
  // slaapkamertemperatuur bij -10 °C als de aanvoer ts is (beneden 20 °C)
  const tuAt = ts => {
    if (!two) return TU;
    const f = T => eU(ts, T) + Hc * (TB - T) - LU(T);
    if (f(22) >= 0) return 22;
    let lo = -10, hi = 22; for (let k = 0; k < 36; k++) { const m = (lo + hi) / 2; if (f(m) >= 0) lo = m; else hi = m; }
    return lo;
  };
  const needB = tu => LB(TB) + (two ? Hc * (TB - tu) : 0);
  const bisect = fn => { let lo = 22, hi = 95; if (!fn(hi)) return { ts: 95, ok: false }; for (let k = 0; k < 36; k++) { const m = (lo + hi) / 2; if (fn(m)) hi = m; else lo = m; } return { ts: hi, ok: true }; };
  // 1. woonkamer: welke aanvoer houdt beneden 20 °C (met de slaapkamers op tslaap)?
  let rB = bisect(ts => eB(ts, TB) >= needB(TU) - 1);
  let tsReqB = rB.ts, teLim = null;
  if (!rB.ok && floorB) {   // vloer haalt het niet: max. vermogen bij ≈ 29 °C vloeroppervlak
    tsReqB = FLOOR_TSMAX;
    const cap = eB(FLOOR_TSMAX, TB);
    teLim = TB - (TB - TE_D) * cap / needB(TU);
  }
  // 2. slaapkamers: welke aanvoer houdt boven minstens tslaap?
  const rU = two ? bisect(ts => tuAt(ts) >= TU - 0.05) : { ts: 0, ok: true };
  const ts = Math.max(tsReqB, rU.ts);
  const tuB = tuAt(tsReqB);
  // curve: slaapkamertemperatuur bij -10 °C per aanvoertemperatuur
  const curve = [];
  if (two) for (let t = 30; t <= 75; t += 2.5) curve.push([t, tuAt(t)]);
  let note = '';
  if (teLim !== null) note = 'vloer te weinig vermogen';
  else if (!rB.ok || !rU.ok) note = 'afgifte te klein';
  const bepalend = !two ? 'woonkamer' : (rU.ts > tsReqB + 0.5 ? 'slaapkamers' : 'woonkamer');
  return { ts: clamp(ts, 25, 95), n, tsB: clamp(tsReqB, 25, 95), tsU: rU.ts, tuB, two, TU, Hc, AB, AU, note, teLim, bepalend, curve, floorB, floorU, org, LB: dz.LB, LU: dz.LU };
}
const stooklijn = (em, frac) => frac <= 0 ? 25 : Math.max(25, TI_D + (em.ts - TI_D) * Math.pow(Math.min(frac, 1.2), 1 / em.n));

// ---------- warmtepompen ----------
const REAL = 0.9;   // systeemverliezen (pompen, regeling, pendelen)
function copAir(te, ts) {
  const Th = ts + 3 + 273.15, Tc = te - 5 + 273.15, lift = Th - Tc;
  const eta = 0.58 - 0.0015 * Math.max(0, lift - 40);
  let c = eta * Th / lift;
  if (te > -8 && te < 8) c *= 1 - 0.10 * Math.max(0, 1 - Math.abs(te - 1) / 7);   // ontdooien
  return Math.min(c, 7) * REAL;
}
function copGround(tb, ts) {
  const Th = ts + 3 + 273.15, Tc = tb - 4 + 273.15, lift = Th - Tc;
  const eta = 0.56 - 0.0015 * Math.max(0, lift - 40);
  return Math.min(eta * Th / lift, 7.5) * REAL;
}
// Vermogen warmtepomp = nominaal vermogen op het typeplaatje: buiten +7 °C, aanvoer 35 °C (EN 14511), en dat is ook het maximum.
// Bij kou en hogere aanvoertemperatuur levert hij minder: 1,5% per graad onder +7 °C (aanname; fabrieksopgave Remeha 8 kW:
// 8,46 kW bij +7/35 en 7,1 kW bij +2/35, moderne modulerende toestellen houden hun vermogen beter vast), 0,6% per graad
// aanvoer boven 35 °C. Nooit meer dan het typeplaatje.
const capAir = (Qnom, te, ts) => Qnom * clamp(1 - 0.015 * (7 - te), 0.6, 1) * clamp(1 - 0.006 * (ts - 35), 0.8, 1);
const capGround = (Qnom, ts) => Qnom * clamp(1 - 0.005 * (ts - 35), 0.8, 1);
// Praktijkcorrectie op de COP voor ruimteverwarming. Installatiemonitor 3.0 (RVO, Netbeheer Nederland, Techniek Nederland, 2026)
// meet met slimme meters bij ruim 6.000 woningen een SCOP voor ruimteverwarming van gemiddeld 3,5 bij all-electric (3,2 met radiatoren,
// 3,8 met alleen vloerverwarming) en 3,4 bij hybride (3,1 tot 3,3 naar afgiftesysteem). De labwaarden (EN 14511) halen ze in de
// praktijk niet door pendelen, inregeling, een te hoge stooklijn en overdimensionering; bij lage aanvoertemperaturen is het verschil
// het grootst. Hybride warmtepompen presteren nog wat lager (kleinere buitendelen, stooklijn van de ketel, veel deellast).
// De factoren zijn zo gekozen dat het model voor vergelijkbare woningen deze gemeten waarden haalt (tests/t11.js).
const PRAKT = { lo: 0.89, hi: 1.0, tsLo: 33, tsHi: 50, hybLo: 0.80, hybHi: 0.96 };
const praktF = (sys, ts) => { const x = clamp((ts - PRAKT.tsLo) / (PRAKT.tsHi - PRAKT.tsLo), 0, 1), f = PRAKT.lo + (PRAKT.hi - PRAKT.lo) * x;
  return sys === 'hybride' ? f * (PRAKT.hybLo + (PRAKT.hybHi - PRAKT.hybLo) * clamp((ts - PRAKT.tsLo) / 12, 0, 1)) : f; };
const cycF = pl => pl < 0.3 ? 0.9 + pl / 3 : 1;   // pendelen bij lage deellast
const brineT = dayOfYear => 6 - 4 * Math.cos(2 * Math.PI * (dayOfYear - 45) / 365);
const copWpBoiler = te => clamp(2.3 + 0.035 * (te - 7), 1.6, 3.0);
const HP_SIZES = [3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 24];
const HP_TMAX = 60;   // maximale aanvoertemperatuur (R32/R410A); daarboven springt het element bij
const shareAtTmax = (ts) => ts <= HP_TMAX ? 1 : Math.pow((HP_TMAX - 3 - TI_D) / (ts - 3 - TI_D), 1.3);
function adviceKw(system, Pd, tsDesign) {
  const need = 0.9 * FCAL * Pd / 1000;   // 90% van het werkelijke verlies bij -10 °C; het element vangt de koudste uren op
  if (system === 'hybride') return clamp(Math.round(Pd * 0.5 / 1000), 3, 6);
  const ts = Math.min(tsDesign || 45, HP_TMAX);
  const n = system === 'ae_bodem' ? need / capGround(1, ts) : need / capAir(1, TE_D, ts);
  return HP_SIZES.find(x => x >= n) || 24;
}

// ---------- voorbereiding per configuratie ----------
const GEDRAG = { zuinig: 1.8, normaal: 1.0, comfort: 0.2 };
const TUNE = { kEg: 1.9, kMg: 1.5, h0: 1.2, reb: 0, kArea: 0.010, p1: 1.0, dhw0: 1.0, dhwP: 1.2, etaDHW: 0.75 };   // gekalibreerd op CBS-profielen 2022
function prep(cfg) {
  const dw = dwelling(cfg);
  const dz = designZones(cfg, dw), Pd = dz.Pd;
  const em = emission(cfg, dz, dw);
  const dl = designLoss(dw);
  const Hd = sumObj(dl) / (TI_D - TE_D);
  // prebound (slecht geïsoleerd: minder vertrekken en lager gestookt) en rebound (goed geïsoleerd: overal warm), naar PBL
  const hspec = Hd / dw.ag;
  const pre = clamp((dw.T.groep === 'eg' ? TUNE.kEg : TUNE.kMg) * (hspec - TUNE.h0), -TUNE.reb, 3.0);
  const areaAdj = clamp(-TUNE.kArea * (dw.ag - 110), -1.2, 0.6);
  const slaapAdj = dz.two ? 0.4 * ((cfg.tslaap === undefined ? TSLAAP0 : cfg.tslaap) - TSLAAP0) : 0;
  const p = cfg.personen;
  const fIso = clamp((hspec - 0.5) / 1.0, 0.35, 1);
  const persAdj = (p <= 1 ? -TUNE.p1 : p < 2.7 ? -TUNE.p1 * (2.7 - p) / 1.7 : Math.min(0.4, 0.2 * (p - 2.7))) * (p < 2.7 ? fIso : 1);
  const tiEff = cfg.tset - GEDRAG[cfg.gedrag] - pre + slaapAdj + persAdj + areaAdj;
  const sys = cfg.system;
  const hp = sys === 'cv' ? 0 : (cfg.hpKw && cfg.hpKw > 0 ? cfg.hpKw : adviceKw(sys, Pd, em.ts));
  // elektrisch element (all-electric): standaard 3 kW, groter als de warmtepomp bij -10 °C tekortschiet
  let elemKw = 0, defD = 0;
  if (sys === 'ae_lucht' || sys === 'ae_bodem') {
    const tsHP = Math.min(em.ts, HP_TMAX);
    const cap = (sys === 'ae_bodem' ? capGround(hp * 1000, tsHP) : capAir(hp * 1000, TE_D, tsHP)) ;
    const realD = Math.max(0, FCAL * Pd - 600);
    defD = Math.max(0, realD - Math.min(realD * shareAtTmax(em.ts), cap));
    const auto = Math.min(9, Math.max(3, Math.ceil(defD / 3000) * 3));
    elemKw = (cfg.elementKw === undefined || cfg.elementKw === 'auto') ? auto : +cfg.elementKw;
  }
  return { dw, dz, dl, Pd, em, Hd, pre, tiEff, hp, elemKw, defD };
}

// Seizoen in het warme water: koud leidingwater is in februari ongeveer 6 °C en in augustus 17 °C (aanname, orde van grootte van
// metingen aan tappunten door drinkwaterbedrijven). Douchewater van 40 °C kost dan in de winter ruim 20% meer energie dan
// gemiddeld en in de zomer ruim 20% minder. Het jaartotaal blijft gelijk. (Het standaardprofiel gas G1A 2027 laat ook zien dat
// het verbruik in de zomermaanden lager ligt dan een vast tapwaterverbruik per dag; zie tests/t11.js.)
const DHW_SEIZ = (() => { const a = new Float64Array(365); let s = 0; for (let d = 0; d < 365; d++) { a[d] = 40 - (11.5 + 5.5 * Math.cos(2 * Math.PI * (d - 228) / 365)); s += a[d]; } for (let d = 0; d < 365; d++) a[d] *= 365 / s; return a; })();
function dhwDemand(cfg) {   // kWh warmte per dag (60 °C), incl. leidingverlies
  const base = TUNE.dhw0 + TUNE.dhwP * cfg.personen;
  return base * (cfg.douchewtw ? 0.75 : 1);
}
const pct = (arr, q) => { const a = arr.slice().sort((x, y) => x - y); const i = (a.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo); };

// netbewuste batterij: per dag een drempel kiezen. Op winterdagen laden in de dalen (ook van het net) en ontladen boven de drempel,
// zodat de dag zo vlak mogelijk wordt; op dagen met veel teruglevering de terugleverpiek opvangen en de avond afvlakken.
function planPiek(nets, soc, b) {
  const maxN = Math.max(...nets), minN = Math.min(...nets);
  const winter = minN > -b.lim;
  if (maxN <= b.lim) return { T: b.lim, grid: false };
  const need = T => nets.reduce((a, n) => a + Math.max(0, Math.min(n - T, b.P)), 0);
  const supply = T => {
    let e = Math.max(0, soc - b.smin) * b.etaD;
    if (winter) { let add = 0; for (const n of nets) add += Math.max(0, Math.min(T - n, b.P)); e += Math.min((b.smax - b.smin) / b.etaC, add) * b.etaC * b.etaD; }
    return e;
  };
  let lo = b.lim, hi = maxN;
  if (need(lo) <= supply(lo)) return { T: lo, grid: winter };
  for (let k = 0; k < 30; k++) { const mid = (lo + hi) / 2; if (need(mid) > supply(mid)) lo = mid; else hi = mid; }
  return { T: hi, grid: winter };
}

// ---------- gebruiksprofielen: ritme van het huishouden over de week en het jaar ----------
// 1 januari 2027 is een vrijdag. Schoolvakanties regio Noord (Drenthe), Rijksoverheid: kerst t/m 3 jan, voorjaar 20–28 feb,
// mei 24 apr–2 mei, zomer 10 jul–22 aug, herfst 16–24 okt 2027; kerst 2027 vanaf 18 dec (zelfde patroon, aanname).
// Feestdagen 2027: nieuwjaar, 2e paasdag 29 mrt, Koningsdag 27 apr, Hemelvaart 6 mei, 2e pinksterdag 17 mei, kerst.
const dIdx = (m, day) => { let a = 0; for (let i = 0; i < m - 1; i++) a += MDAYS[i]; return a + day - 1; };   // maand 1–12 → dag van het jaar
const dRange = (a, b) => { const o = []; for (let d = a; d <= b; d++) o.push(d); return o; };
const SCHOOLVAK = new Set([...dRange(0, 2), ...dRange(dIdx(2, 20), dIdx(2, 28)), ...dRange(dIdx(4, 24), dIdx(5, 2)), ...dRange(dIdx(7, 10), dIdx(8, 22)), ...dRange(dIdx(10, 16), dIdx(10, 24)), ...dRange(dIdx(12, 18), 364)]);
const FEESTDAG = new Set([0, dIdx(3, 29), dIdx(4, 27), dIdx(5, 6), dIdx(5, 17), dIdx(12, 25), dIdx(12, 26)]);
// dagtype volgens de kalender (zoals in de standaardprofielen: feestdag = zondag) en seizoen voor REST_VORM
const dagType = d => { const dow = (d + 4) % 7; return FEESTDAG.has(d) || dow === 6 ? 2 : dow === 5 ? 1 : 0; };   // 1 januari 2027 is een vrijdag
const seizoen = m => (m <= 1 || m >= 10) ? 0 : (m === 2 || m === 3 || m === 8 || m === 9) ? 1 : 2;
let REST_JAAR = null;   // aandeel van het jaarverbruik 'overig' per uur (som 1)
function restJaar() {
  if (REST_JAAR) return REST_JAAR;
  const C = climate(), a = new Float64Array(8760); let s = 0;
  for (let d = 0; d < 365; d++) { const m = C.monthOfDay[d], v = REST_VORM[seizoen(m)][dagType(d)]; for (let h = 0; h < 24; h++) { a[d * 24 + h] = REST_M[m] * v[h]; s += a[d * 24 + h]; } }
  for (let i = 0; i < 8760; i++) a[i] /= s;
  REST_JAAR = a; return a;
}
// Profielen (aannames; vakantie van ouderen vooral in mei, juni en september volgens CBS; thuiswerkers werken gemiddeld bijna
// twee dagen per week thuis volgens CBS). Gewichten zijn relatief: het jaarverbruik blijft het gemiddelde voor het aantal bewoners.
//  weg: periodes van huis (auto mee, niets aan in huis behalve koelkast, vriezer en sluipverbruik, thermostaat op 15 °C)
//  ev: relatief rijden per dagtype en de kans dat de auto op een thuisdag of in het weekend gebruikt wordt
//  was: relatief aantal wasbeurten per dagtype en de tijdvensters [aandeel, van, tot]
const PROFIELEN = {
  gemiddeld: { naam: 'Gemiddeld', pers: null },
  gezin: { naam: 'Jong gezin', pers: 4, weg: [[dIdx(7, 17), dIdx(8, 7)], [dIdx(10, 16), dIdx(10, 23)]], schoolThuis: true,
    aankomst: [17.0, 17.6], vertrek: [7.4, 7.8], eten: [17.5, 18.1], etenThuis: [17.5, 18.5],
    ev: { werk: 1.1, thuis: 0.8, weekend: 0.9, kansThuis: 0.8, kansWeekend: 0.85 }, aankomstThuis: [11, 18.5],
    was: { werk: 0.8, thuis: 1.3, weekend: 1.6 }, wasWerk: [[0.8, 19.75, 21], [0.2, 6.75, 7.4]], wasThuis: [[0.75, 8.5, 11.5], [0.25, 13, 16]] },
  werkend: { naam: 'Werkend', pers: 2, weg: [[dIdx(5, 22), dIdx(5, 29)], [dIdx(7, 31), dIdx(8, 14)]], vrij: dRange(dIdx(12, 27), dIdx(12, 31)),
    aankomst: [17.5, 18.75], vertrek: [7.25, 8.25], eten: [18.5, 19.5], etenThuis: [18, 19.5],
    ev: { werk: 1.15, thuis: 0.8, weekend: 0.8, kansThuis: 0.8, kansWeekend: 0.85 }, aankomstThuis: [12, 19],
    was: { werk: 0.5, thuis: 1.2, weekend: 2.2 }, wasWerk: [[1, 19.75, 21.5]], wasThuis: [[0.7, 9.5, 12.5], [0.3, 13, 16.5]] },
  thuiswerk: { naam: 'Deels thuiswerken', pers: 2, weg: [[dIdx(5, 22), dIdx(5, 29)], [dIdx(7, 31), dIdx(8, 14)]], vrij: dRange(dIdx(12, 27), dIdx(12, 31)), thuisDow: [2, 4],
    aankomst: [17.25, 18.5], vertrek: [7.5, 8.5], eten: [18, 19], etenThuis: [18, 19.5],
    ev: { werk: 1.35, thuis: 0.4, weekend: 0.9, kansThuis: 0.5, kansWeekend: 0.85 }, aankomstThuis: [10, 17],
    was: { werk: 0.5, thuis: 1.4, weekend: 1.6 }, wasWerk: [[1, 19.5, 21]], wasThuis: [[0.5, 9, 12], [0.5, 12.5, 16]] },
  pensioen: { naam: 'Gepensioneerd', pers: 2, weg: [[dIdx(3, 6), dIdx(3, 12)], [dIdx(5, 26), dIdx(6, 8)], [dIdx(9, 8), dIdx(9, 21)]], allesThuis: true,
    eten: [17, 18], etenThuis: [17, 18],
    ev: { werk: 1, thuis: 1.0, weekend: 0.9, kansThuis: 0.65, kansWeekend: 0.6 }, aankomstThuis: [10.5, 17],
    was: { werk: 1, thuis: 1.0, weekend: 0.8 }, wasWerk: [[1, 9, 11.5]], wasThuis: [[0.7, 9, 11.5], [0.3, 13.5, 16]] }
};
const PROFIEL_KEYS = Object.keys(PROFIELEN);
const profielVan = cfg => PROFIELEN[cfg.profiel] && cfg.profiel !== 'gemiddeld' ? cfg.profiel : null;
// overig huishoudverbruik per uur t.o.v. het gemiddelde profiel: overdag niemand thuis lager, thuisdag hoger; weg: koelkast, vriezer, sluipverbruik
// (de vorm van werkdag en weekend komt uit het standaardprofiel; dit verschuift alleen binnen een werkdag)
const REST_DAG = { werk: h => (h >= 9 && h < 16 ? 0.6 : 1), thuis: h => (h >= 9 && h < 16 ? 1.25 : 1), weekend: h => 1 };
const REST_WEG = 0.35;   // deel van het gemiddelde dagverbruik als niemand thuis is (aanname)
const KAL_CACHE = {};
function kalender(profiel) {
  if (!profiel) return null;
  if (KAL_CACHE[profiel]) return KAL_CACHE[profiel];
  const P = PROFIELEN[profiel], C = climate(), D = 365;
  const type = new Array(D), weg = new Uint8Array(D);
  for (const [a, b] of P.weg || []) for (let d = a; d <= b; d++) weg[d] = 1;
  const vrij = new Set(P.vrij || []);
  for (let d = 0; d < D; d++) {
    const dow = (d + 4) % 7;
    if (weg[d]) type[d] = 'weg';
    else if (dow >= 5 || FEESTDAG.has(d)) type[d] = 'weekend';
    else if (P.allesThuis || vrij.has(d) || (P.schoolThuis && SCHOOLVAK.has(d)) || (P.thuisDow || []).includes(dow)) type[d] = 'thuis';
    else type[d] = 'werk';
  }
  const terug = new Uint8Array(D), vertrek = new Uint8Array(D);
  for (let d = 0; d < D; d++) { if (weg[d] && d + 1 < D && !weg[d + 1]) terug[d + 1] = 1; if (!weg[d] && d + 1 < D && weg[d + 1]) vertrek[d] = 1; }
  // normalisatie van het overige verbruik en het warme water: het jaartotaal blijft gelijk
  const RJ = restJaar();
  let som = 0, nThuis = 0;
  const restUur = new Float64Array(D * 24);   // aandeel van het jaarverbruik 'overig' per uur (som 1)
  for (let d = 0; d < D; d++) {
    for (let h = 0; h < 24; h++) { const i = d * 24 + h, v = type[d] === 'weg' ? REST_WEG / 365 / 24 : RJ[i] * REST_DAG[type[d]](h); restUur[i] = v; som += v; }
    if (type[d] !== 'weg') nThuis++;
  }
  for (let i = 0; i < restUur.length; i++) restUur[i] /= som;
  let seizThuis = 0; for (let d = 0; d < D; d++) if (type[d] !== 'weg') seizThuis += DHW_SEIZ[d];   // warm water: jaartotaal gelijk, ook met het seizoen
  const out = { profiel, P, type, weg, terug, vertrek, restUur, dhwF: D / Math.max(1, seizThuis), nWeg: D - nThuis };
  KAL_CACHE[profiel] = out;
  return out;
}

// ---------- elektrische auto: laadsessies over het jaar ----------
// Energie thuis = km × EV_KWH_KM × EV_THUIS.
//  - 0,18 kWh/km aan de stekker, inclusief laadverlies. ANWB: 15–20 kWh/100 km in de praktijk; TNO (2020): 20 kWh/100 km incl. laadverlies.
//  - 85% van de kilometers thuis geladen. Nationaal Laadonderzoek: 81% (2025) en 87% (2026) bij EV-rijders die thuis kunnen laden.
// Laadgedrag (aanname, getoetst in tests/t10.js aan meetdata thuisladen 2026 van Joulo: mediaan 3,5 sessies per week,
// gemiddeld 20 kWh en mediaan 16 kWh per sessie):
//  - het rijden verschilt per dag (gamma-verdeling, gemiddelde 1, max 3× het gemiddelde);
//  - bij thuiskomst gaat de auto aan de lader als er sinds de vorige laadbeurt EV_DREMPEL kWh of meer bij moet, en laadt dan vol;
//  - aankomsttijd volgens EV_AANKOMST, vertrek de volgende ochtend tussen 7:00 en 8:30;
//  - direct laden: vanaf aankomst op vol vermogen; slim laden: in de goedkoopste uren tussen 21:00 en vertrek.
//    Het synthetische prijsjaar heeft elke nacht dezelfde vorm; echte nachtprijzen verschillen per nacht. Slim laden kiest daarom
//    op prijs plus ruis (8%), anders laadt de auto elke nacht in exact hetzelfde uur.
const EV_KWH_KM = 0.18, EV_THUIS = 0.85, EV_DREMPEL = 12, EV_ACCU = 60;   // accu: gemiddeld 61 kWh nieuwe middenklasse (Milieu Centraal 2024)
// aankomsttijd thuis (aandeel per uur 0–23); de avondpiek van ongestuurd thuisladen (ElaadNL) en het gemiddelde profiel P_EV_DIV
const EV_AANKOMST = norm([0.5,0.3,0.2,0.2,0.2,0.2,0.3,0.6,0.9,1.2,1.4,1.6,1.8,2,2.5,4.5,8,13,14,11,8,5.5,3.5,1.5]);
const evYearKWh = cfg => cfg.ev ? cfg.evKm * EV_KWH_KM * EV_THUIS : 0;
const EV_CACHE = {};
function evSchedule(cfg) {
  if (!cfg.ev || !(cfg.evKm > 0)) return null;
  const P = +cfg.evKw || 11, mode = cfg.evMode === 'slim' ? 'slim' : 'direct', prof = profielVan(cfg);
  const k = cfg.evKm + '|' + P + '|' + mode + '|' + (prof || '');
  if (EV_CACHE[k]) return EV_CACHE[k];
  if (prof) { EV_CACHE[k] = evScheduleProfiel(cfg, P, mode, kalender(prof)); return EV_CACHE[k]; }
  const C = climate(), D = 365, H = 8760;
  const r = mulberry32(31012027);                     // vaste reeks: elke berekening geeft hetzelfde jaar
  const exp1 = () => { let u = 0; while (!u) u = r(); return -Math.log(u); };
  // rijden per dag: gamma(2) met gemiddelde 1, afgekapt op 3 en opnieuw genormaliseerd
  const f = new Float64Array(D); let s = 0;
  for (let d = 0; d < D; d++) { f[d] = Math.min(3, (exp1() + exp1()) / 2); s += f[d]; }
  for (let d = 0; d < D; d++) f[d] *= D / s;
  const cum = []; { let a = 0; for (const x of EV_AANKOMST) { a += x; cum.push(a); } }
  const arr = new Float64Array(D), dep = new Float64Array(D), jit = new Float64Array(H);
  for (let d = 0; d < D; d++) { const u = r(); let h = cum.findIndex(c => u <= c); if (h < 0) h = 23; arr[d] = h + r(); dep[d] = 7 + 1.5 * r(); }
  for (let i = 0; i < H; i++) { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); jit[i] = 0.08 * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  const eDay = evYearKWh(cfg) / D;
  // twee rondes: de eerste bepaalt het tekort aan het eind van het jaar, de tweede begint daarmee (rond jaar, energie klopt precies)
  let deficit = 0, ev = null;
  const sessions = [];
  for (let pass = 0; pass < 2; pass++) {
    ev = new Float64Array(H); sessions.length = 0;
    for (let d = 0; d < D; d++) {
      deficit += eDay * f[d];
      if (deficit < EV_DREMPEL) continue;
      const E = Math.min(deficit, EV_ACCU), t0 = d * 24 + arr[d];
      const t1 = arr[d] < 6 ? d * 24 + dep[d] : (d + 1) * 24 + dep[(d + 1) % D];   // vertrek: dezelfde of de volgende ochtend
      let rest = E;
      if (mode === 'direct') {
        for (let t = t0; rest > 1e-9; ) { const hEnd = Math.floor(t) + 1, e = Math.min(rest, P * (hEnd - t)); ev[Math.floor(t) % H] += e; rest -= e; t = hEnd; }
      } else {
        const cand = [];
        const ts = arr[d] < 6 ? t0 : Math.max(t0, d * 24 + 21);   // slim, 's nachts: niet vóór 21:00
        for (let hh = Math.floor(ts); hh < Math.ceil(t1); hh++) { const frac = Math.min(hh + 1, t1) - Math.max(hh, ts); if (frac > 0) cand.push({ i: hh % H, cap: P * frac, p: C.el[hh % H] * (1 + jit[hh % H]) }); }
        cand.sort((a, b) => a.p - b.p);
        for (const c of cand) { if (rest <= 1e-9) break; const e = Math.min(rest, c.cap); ev[c.i] += e; rest -= e; }
      }
      const got = E - rest;                                   // past het niet voor vertrek (3,7 kW en veel km), dan blijft de rest staan
      sessions.push({ d, E: got, t0 });
      deficit -= got;
    }
  }
  const out = evOut(ev, sessions, P, mode);
  EV_CACHE[k] = out;
  return out;
}
function evOut(ev, sessions, P, mode) {
  const C = climate(), D = 365, H = 8760;
  let sum = 0; for (let i = 0; i < H; i++) sum += ev[i];
  const avgOf = months => { const o = new Float64Array(24); let n = 0; for (let d = 0; d < D; d++) { if (months && !months.includes(C.monthOfDay[d])) continue; n++; for (let h = 0; h < 24; h++) o[h] += ev[d * 24 + h]; } return o.map(x => x / Math.max(1, n)); };
  let hrs = 0; for (let i = 0; i < H; i++) if (ev[i] > 0.01) hrs++;
  const Es = sessions.map(x => x.E).sort((a, b) => a - b);
  return { hourly: ev, avg: avgOf(null), win: avgOf([0, 1, 10, 11]), zom: avgOf([5, 6, 7]), kwh: sum, sessies: sessions.length, perWeek: sessions.length / 52.14, kwhSessie: sum / Math.max(1, sessions.length),
    mediaanSessie: Es.length ? Es[Math.floor(Es.length / 2)] : 0, laadUren: hrs, P, mode, sessions };
}
// laden volgens een gebruiksprofiel: woon-werkritme, thuisdagen, weekend en vakantie (auto mee, niet thuis laden)
const EV_TERUG = 0.6 * EV_ACCU;   // na de terugreis van vakantie moet er ongeveer 60% van de accu bij (aanname)
function evScheduleProfiel(cfg, P, mode, K) {
  const C = climate(), D = 365, H = 8760, PR = K.P, e = PR.ev;
  const r = mulberry32(31012027);
  const exp1 = () => { let u = 0; while (!u) u = r(); return -Math.log(u); };
  const U = (a, b) => a + (b - a) * r();
  const f = new Float64Array(D), arr = new Float64Array(D), dep = new Float64Array(D), jit = new Float64Array(H);
  for (let d = 0; d < D; d++) {
    const t = K.type[d], u1 = r(), g = Math.min(3, (exp1() + exp1()) / 2), a1 = r(), a2 = r(), dd = r();
    if (t === 'weg') f[d] = 0;
    else if (t === 'werk') f[d] = e.werk * (0.85 + 0.3 * u1);
    else { const kans = t === 'weekend' ? e.kansWeekend : e.kansThuis; f[d] = u1 < kans ? (t === 'weekend' ? e.weekend : e.thuis) * g / kans : 0; }
    arr[d] = K.terug[d] ? 14 + 4 * a1 : t === 'werk' ? PR.aankomst[0] + (PR.aankomst[1] - PR.aankomst[0]) * a1
      : t === 'weekend' && !PR.allesThuis ? 12 + 7 * a1 : PR.aankomstThuis[0] + (PR.aankomstThuis[1] - PR.aankomstThuis[0]) * a1;
    if (a2 < 0.15 && t !== 'werk') arr[d] = 19 + 2.5 * dd;   // soms pas 's avonds terug
    const next = K.type[(d + 1) % D];
    dep[d] = next === 'werk' ? PR.vertrek[0] + (PR.vertrek[1] - PR.vertrek[0]) * dd : 9 + 2 * dd;
  }
  for (let i = 0; i < H; i++) { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); jit[i] = 0.08 * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  let nTerug = 0, sf = 0; for (let d = 0; d < D; d++) { nTerug += K.terug[d]; sf += f[d]; }
  const target = evYearKWh(cfg), eTerug = Math.min(EV_TERUG, 0.5 * target / Math.max(1, nTerug));
  const eDay = Math.max(0, target - nTerug * eTerug) / Math.max(1e-9, sf);
  let deficit = 0, ev = null; const sessions = [];
  for (let pass = 0; pass < 2; pass++) {
    ev = new Float64Array(H); sessions.length = 0;
    for (let d = 0; d < D; d++) {
      if (K.type[d] === 'weg') continue;                 // auto is mee op vakantie
      deficit += eDay * f[d] + (K.terug[d] ? eTerug : 0);
      const moet = K.vertrek[d] ? deficit > 2 : deficit >= EV_DREMPEL;   // voor vertrek altijd vol
      if (!moet) continue;
      const E = Math.min(deficit, EV_ACCU), t0 = d * 24 + arr[d], t1 = (d + 1) * 24 + dep[d];
      let rest = E;
      if (mode === 'direct') {
        for (let t = t0; rest > 1e-9; ) { const hEnd = Math.floor(t) + 1, x = Math.min(rest, P * (hEnd - t)); ev[Math.floor(t) % H] += x; rest -= x; t = hEnd; }
      } else {
        const cand = [], ts = Math.max(t0, d * 24 + 21);
        for (let hh = Math.floor(ts); hh < Math.ceil(t1); hh++) { const frac = Math.min(hh + 1, t1) - Math.max(hh, ts); if (frac > 0) cand.push({ i: hh % H, cap: P * frac, p: C.el[hh % H] * (1 + jit[hh % H]) }); }
        cand.sort((a, b) => a.p - b.p);
        for (const c of cand) { if (rest <= 1e-9) break; const x = Math.min(rest, c.cap); ev[c.i] += x; rest -= x; }
      }
      const got = E - rest;
      sessions.push({ d, E: got, t0 });
      deficit -= got;
    }
  }
  return evOut(ev, sessions, P, mode);
}

// ---------- airco (lucht/lucht-warmtepomp) ----------
// Koelen: EER in de praktijk ≈ 5 bij 25 °C buiten, lager bij hitte (label SEER 6–8,5 is een seizoensgemiddelde, aanname).
// Verwarmen: verwarmingsvermogen 1,1 × het koelvermogen bij +7 °C, daalt bij kou zoals een lucht/water-warmtepomp;
// COP als een warmtepomp die op 35 °C levert (≈ SCOP 4). Aanname: de airco verwarmt de woonkamerzone (80% van de warmtevraag
// daar, niet hal en toilet) met het deel van het vermogen dat beneden hangt; slaapkamers blijven op het hoofdsysteem.
// Bij een woning met één zone: 70% van de warmtevraag met het hele vermogen.
const eerAirco = te => clamp(5 - 0.15 * (te - 25), 2.8, 6);
const TCOOL_AIRCO = 24;   // airco's worden lager gezet dan vloerkoeling (aanname)
const AIRCO_DEEL = 0.8, AIRCO_DEEL_1 = 0.7;
const aircoHeatCap = (kw, te) => kw * 1000 * 1.1 * clamp(1 - 0.015 * (7 - te), 0.6, 1);
function aircoHeat(cfg, pr, q, te) {   // W warmte van de airco bij totale ruimtevraag q (W)
  const kw = cfg.airco && cfg.aircoVerwarmen ? (cfg.aircoKw || 3.5) : 0;
  if (!(kw > 0) || !(q > 0)) return 0;
  const two = pr.em.two, fB = two ? pr.dz.LB / pr.dz.Pd : 1;
  return Math.min(q * fB * (two ? AIRCO_DEEL : AIRCO_DEEL_1), aircoHeatCap(kw, te) * (two ? 0.5 : 1));
}

// ---------- huishoudelijke apparaten: koken, oven, vaatwasser, wasmachine en droger per keer ----------
// Aantallen en verbruik (bronnen in de pagina, Onderbouwing):
//  - wasmachine: gemiddeld huishouden (2,2 personen) 220 wasbeurten per jaar (basis EU-energielabel); 90 + 60 per persoon.
//    0,7 kWh per wasbeurt (label A 0,5–0,6 kWh, ouder 0,8–1,0 kWh), waarvan 80% voor het verwarmen van water.
//    Met warmwateraansluiting komt 70% van die verwarming uit de warmwatervoorziening (aanname: rest leidingverlies en bijwarmen).
//  - droger: 160 droogbeurten op 220 wasbeurten (basis EU-energielabel droger), meer in de winter (aanname).
//    Condensdroger 3,0 kWh per keer (label B 2,7–3,5 kWh) op 2,2 kW; warmtepompdroger 1,3 kWh (A+++ 1,1, A++ 1,5) op 0,7 kW.
//  - vaatwasser: 150 + 40 per persoon per jaar (EU-label rekent 280), 0,85 kWh per keer (eco 0,5–0,7, normaal 0,8–1,0);
//    het meeste verbruik zit in het opwarmen aan het begin en bij het naspoelen.
//  - oven: 150 keer per jaar 1,0 kWh (Rijksoverheid: oven ongeveer 150 kWh per jaar), vaker in het weekend.
//  - inductie: 60 + 45 kWh per persoon per jaar; 80% bij het avondeten op ongeveer 2 kW, 12% lunch, 8% ontbijt.
// Tijden (aanname, gangbaar Nederlands ritme): koken 17:15–18:45 (weekend later), vaatwasser na het eten 19:30–21:30,
// wassen doordeweeks ochtend, middag of na het eten en in het weekend vooral 's ochtends; de droger start 2,5 uur na de was.
// Prijsbewust (dynamisch contract): vaatwasser met uitgestelde start tussen 20:00 en 7:00, was en droger tussen 8:00 en 20:00,
// steeds op het goedkoopste moment; koken en oven verschuiven niet.
const APPL = { wasKWh: 0.7, wasHeat: 0.8, wasWarm: 0.7, droogPerWas: 160 / 220, vaatKWh: 0.85, ovenN: 150, ovenKWh: 1.0, ovenKw: 1.2,
  droog: { condens: { kwh: 3.0, kw: 2.2 }, warmtepomp: { kwh: 1.3, kw: 0.7 } } };
const wasN = p => 90 + 60 * p, vaatN = p => 150 + 40 * p, kookElKWh = p => 60 + 45 * p;
const M_DROOG = norm([1.35, 1.3, 1.15, 0.95, 0.8, 0.7, 0.65, 0.65, 0.85, 1.05, 1.25, 1.35].map((x, m) => x * MDAYS[m])).map((x, m) => x * 365 / MDAYS[m]);
// verbruik van de standaardset (wasmachine, warmtepompdroger, vaatwasser, oven): zit al in het gemiddelde huishoudverbruik (Nibud/CBS)
const appStdKWh = p => wasN(p) * APPL.wasKWh + wasN(p) * APPL.droogPerWas * APPL.droog.warmtepomp.kwh + vaatN(p) * APPL.vaatKWh + APPL.ovenN * APPL.ovenKWh;
// Ventilatie, cv-pomp en regeling zitten ook al in het gemiddelde huishoudverbruik (meterstanden van gewone huishoudens). Het model
// rekent die per woning apart uit (ventilatietype, pomp tijdens het stoken); het gemiddelde daarvan (360 kWh per jaar over de
// woningvoorraad met cv-ketel in het model) gaat er hier af, anders telt het dubbel. Het standaardprofiel E1B liet dat zien: ’s nachts
// lag het model 20% te hoog.
const INST_GEM = 360;
const restStroom = p => huishoudStroom(p) - appStdKWh(p) - INST_GEM;   // verlichting, koelkast, tv, computers, sluipverbruik
const drogerVan = cfg => cfg.droger === undefined ? 'warmtepomp' : APPL.droog[cfg.droger] ? cfg.droger : 'geen';
function appKWhYear(cfg) {
  const p = cfg.personen, dr = APPL.droog[drogerVan(cfg)];
  const was = wasN(p) * APPL.wasKWh * (cfg.wasmachine === 'warmwater' ? 1 - APPL.wasHeat * APPL.wasWarm : 1);
  return { was, droog: dr ? wasN(p) * APPL.droogPerWas * dr.kwh : 0, vaat: cfg.vaatwasser === false ? 0 : vaatN(p) * APPL.vaatKWh, oven: APPL.ovenN * APPL.ovenKWh,
    kook: cfg.koken === 'gas' ? 0 : kookElKWh(p) };
}
const APP_CACHE = {};
function appSchedule(cfg) {
  const p = cfg.personen, prijs = cfg.apparaten === 'prijs', drT = drogerVan(cfg), prof = profielVan(cfg), K = kalender(prof);
  const k = [p, cfg.koken, cfg.vaatwasser !== false, cfg.wasmachine, drT, prijs, prof || ''].join('|');
  if (APP_CACHE[k]) return APP_CACHE[k];
  const r2 = mulberry32(7092027);   // aparte reeks voor de extra was na de vakantie
  let normWas = 1; if (K) { let sw = 0; for (let d = 0; d < 365; d++) if (K.type[d] !== 'weg') sw += K.P.was[K.type[d]]; normWas = 365 / sw; }
  const C = climate(), D = 365, H = 8760;
  const r = mulberry32(20270101);
  const jit = new Float64Array(H); for (let i = 0; i < H; i++) jit[i] = 0.06 * (r() + r() + r() - 1.5);
  const price = t => { const i = ((Math.floor(t) % H) + H) % H; return C.el[i] * (1 + jit[i]); };
  const A = { kook: new Float64Array(H), oven: new Float64Array(H), vaat: new Float64Array(H), was: new Float64Array(H), droog: new Float64Array(H) };
  const dhw = new Float64Array(D);
  // energie e (kWh) plaatsen vanaf tijdstip t (uur in het jaar) op vermogen kw
  const put = (arr, t, e, kw) => { for (let rest = e; rest > 1e-9; ) { const hEnd = Math.floor(t) + 1, x = Math.min(rest, kw * (hEnd - t)); arr[((Math.floor(t) % H) + H) % H] += x; rest -= x; t = hEnd; } };
  const vaatFases = [[0, 0.55, 2.0], [1, 0.10, 0.1], [2, 0.35, 2.0]];   // [uur na start, deel van de energie, kW]
  const cheapest = (t0, t1, cost) => { let best = t0, bc = Infinity; for (let t = t0; t <= t1; t += 0.5) { const c = cost(t); if (c < bc) { bc = c; best = t; } } return best; };
  const nWas = wasN(p), nVaat = cfg.vaatwasser === false ? 0 : vaatN(p), kook = cfg.koken !== 'gas', dr = APPL.droog[drT];
  const poissonU = (lam, u) => { let k = 0, pk = Math.exp(-lam), c = pk; while (u > c && k < 4) { k++; pk *= lam / k; c += pk; } return k; };
  // één dag volgens het gebruiksprofiel (werkdag, thuisdag, weekend; weg = niets)
  const dagProfiel = (d, t0, m, q, Uq) => {
    const t = K.type[d], PR = K.P;
    if (t === 'weg') return;
    const thuis = t !== 'werk', uitEten = q[0] < 0.08;
    const dinner = thuis ? Uq(1, PR.etenThuis[0], PR.etenThuis[1]) : Uq(1, PR.eten[0], PR.eten[1]), dagF = Uq(2, 0.6, 1.4);
    if (kook && !uitEten) {
      const e = kookElKWh(p) / 365 / 0.92 * dagF * K.dhwF;
      put(A.kook, t0 + dinner, (thuis ? 0.80 : 0.92) * e, 2.0); if (thuis) put(A.kook, t0 + Uq(3, 12.25, 13.0), 0.12 * e, 1.5); put(A.kook, t0 + Uq(4, thuis ? 8 : 6.75, thuis ? 9.5 : 7.5), 0.08 * e, 1.5);
    }
    if (q[5] < APPL.ovenN / 365 * K.dhwF * (thuis ? 1.3 : 0.8) && !uitEten) put(A.oven, t0 + dinner - 0.6, APPL.ovenKWh, APPL.ovenKw);
    const nv = nVaat > 0 ? Math.min(2, poissonU(nVaat / 365 * K.dhwF, q[6])) : 0;
    for (let j = 0; j < nv; j++) {
      const tLoad = t0 + (thuis && q[7 + 2 * j] < 0.2 ? Uq(8 + 2 * j, 12.5, 14) : dinner + 1.5 + 1.5 * q[8 + 2 * j]);
      const cost = tt => vaatFases.reduce((a, [o, f]) => a + f * price(tt + o), 0);
      const ts = prijs ? cheapest(Math.max(tLoad, t0 + 20), t0 + 24 + 4, cost) : tLoad;
      for (const [o, f, kw] of vaatFases) put(A.vaat, ts + o, f * APPL.vaatKWh, kw);
    }
    const vensters = t === 'werk' ? PR.wasWerk : PR.wasThuis;
    const nw = Math.min(3, poissonU(nWas / 365 * PR.was[t] * normWas, q[11])) + (K.terug[d] ? 2 : 0);   // na de vakantie: extra was
    let tw = null;
    for (let j = 0; j < nw; j++) {
      const extra = j >= nw - (K.terug[d] ? 2 : 0) && K.terug[d];
      const u = extra ? r2() : q[12 + 2 * Math.min(j, 2)], uu = extra ? r2() : q[13 + 2 * Math.min(j, 2)];
      let ts;
      if (tw !== null) ts = tw + 2.25;
      else if (extra) ts = t0 + 16.5 + 2.5 * uu;
      else { let c = 0, w = vensters[vensters.length - 1]; for (const v of vensters) { c += v[0]; if (u <= c) { w = v; break; } } ts = t0 + w[1] + (w[2] - w[1]) * uu; }
      const droogt = !!dr && (extra ? r2() : q[18 + Math.min(j, 2)]) < APPL.droogPerWas * M_DROOG[m];
      const eHeat = APPL.wasKWh * APPL.wasHeat * (cfg.wasmachine === 'warmwater' ? 1 - APPL.wasWarm : 1), eRest = APPL.wasKWh * (1 - APPL.wasHeat);
      if (prijs && tw === null && !extra) {
        const cost = tt => eHeat * price(tt) + eRest * price(tt + 1) + (droogt ? dr.kwh * price(tt + 2.5) : 0);
        ts = cheapest(t0 + 8, t0 + 20, cost);
      }
      put(A.was, ts, eHeat, 2.0); put(A.was, ts + 0.3, eRest, 0.1);
      if (cfg.wasmachine === 'warmwater') dhw[d] += APPL.wasKWh * APPL.wasHeat * APPL.wasWarm / 0.9;
      if (droogt) put(A.droog, ts + 2.5, dr.kwh, dr.kw);
      tw = ts;
    }
  };
  for (let d = 0; d < D; d++) {
    const m = C.monthOfDay[d], dow = (d + 4) % 7, weekend = dow >= 5, t0 = d * 24;   // 1 januari 2027 is een vrijdag
    const q = Array.from({ length: 21 }, r);   // vaste reeks per dag: andere keuzes verschuiven de rest van het jaar niet
    const Uq = (i, a, b) => a + (b - a) * q[i];
    if (K) { dagProfiel(d, t0, m, q, Uq); continue; }
    // avondeten en koken
    const uitEten = q[0] < 0.08, dinner = weekend ? Uq(1, 17.0, 19.5) : Uq(1, 16.75, 19.25), dagF = Uq(2, 0.6, 1.4);
    if (kook && !uitEten) {
      const e = kookElKWh(p) / 365 / 0.92 * dagF;
      put(A.kook, t0 + dinner, 0.80 * e, 2.0); put(A.kook, t0 + Uq(3, 12.25, 13.0), 0.12 * e, 1.5); put(A.kook, t0 + Uq(4, 7.25, 8.25), 0.08 * e, 1.5);
    }
    // oven: vaker in het weekend
    if (q[5] < APPL.ovenN / 365 * (weekend ? 1.4 : 0.84) && !uitEten) put(A.oven, t0 + dinner - 0.6, APPL.ovenKWh, APPL.ovenKw);
    // vaatwasser
    const nv = nVaat > 0 ? Math.min(2, poissonU(nVaat / 365, q[6])) : 0;
    for (let j = 0; j < nv; j++) {
      const ochtend = q[7 + 2 * j] < 0.2, tLoad = t0 + (ochtend ? Uq(8 + 2 * j, 8, 10.5) : Uq(8 + 2 * j, 19.5, 22.25));
      const cost = t => vaatFases.reduce((a, [o, f]) => a + f * price(t + o), 0);
      const ts = prijs ? cheapest(Math.max(tLoad, t0 + 20), t0 + 24 + 4, cost) : tLoad;
      for (const [o, f, kw] of vaatFases) put(A.vaat, ts + o, f * APPL.vaatKWh, kw);
    }
    // wasmachine en droger
    const nw = Math.min(3, poissonU(nWas / 365 * (weekend ? 1.4 : 0.84), q[11]));
    let tw = null;
    for (let j = 0; j < nw; j++) {
      const u = q[12 + 2 * j];
      let ts = tw !== null ? tw + 2.25 : t0 + (weekend ? (u < 0.7 ? Uq(13 + 2 * j, 9, 12) : Uq(13 + 2 * j, 13, 16)) : (u < 0.4 ? Uq(13 + 2 * j, 8.5, 11) : u < 0.65 ? Uq(13 + 2 * j, 13, 16) : Uq(13 + 2 * j, 19, 21.5)));
      const droogt = !!dr && q[18 + j] < APPL.droogPerWas * M_DROOG[m];
      const eHeat = APPL.wasKWh * APPL.wasHeat * (cfg.wasmachine === 'warmwater' ? 1 - APPL.wasWarm : 1), eRest = APPL.wasKWh * (1 - APPL.wasHeat);
      if (prijs && tw === null) {
        const cost = t => eHeat * price(t) + eRest * price(t + 1) + (droogt ? dr.kwh * price(t + 2.5) : 0);
        ts = cheapest(t0 + 8, t0 + 20, cost);
      }
      put(A.was, ts, eHeat, 2.0); put(A.was, ts + 0.3, eRest, 0.1);
      if (cfg.wasmachine === 'warmwater') dhw[d] += APPL.wasKWh * APPL.wasHeat * APPL.wasWarm / 0.9;
      if (droogt) put(A.droog, ts + 2.5, dr.kwh, dr.kw);
      tw = ts;
    }
  }
  // jaartotalen precies op de verwachte waarden (het toeval geeft een paar procent verschil)
  const doel = appKWhYear(Object.assign({}, cfg, { droger: drT }));
  for (const key of Object.keys(A)) { let s = 0; for (let i = 0; i < H; i++) s += A[key][i]; const f = s > 0 ? doel[key] / s : 0; for (let i = 0; i < H; i++) A[key][i] *= f; }
  { let s = 0; for (let d = 0; d < D; d++) s += dhw[d]; const want = cfg.wasmachine === 'warmwater' ? wasN(p) * APPL.wasKWh * APPL.wasHeat * APPL.wasWarm / 0.9 : 0; for (let d = 0; d < D; d++) dhw[d] *= s > 0 ? want / s : 0; }
  const app = new Float64Array(H); for (let i = 0; i < H; i++) app[i] = A.oven[i] + A.vaat[i] + A.was[i] + A.droog[i];
  const avgOf = (arr, months) => { const o = new Float64Array(24); let n = 0; for (let d = 0; d < D; d++) { if (months && !months.includes(C.monthOfDay[d])) continue; n++; for (let h = 0; h < 24; h++) o[h] += arr[d * 24 + h]; } return o.map(x => x / Math.max(1, n)); };
  const WIN = [0, 1, 10, 11], ZOM = [5, 6, 7];
  doel.dhwJaar = cfg.wasmachine === 'warmwater' ? wasN(p) * APPL.wasKWh * APPL.wasHeat * APPL.wasWarm / 0.9 : 0;
  const out = { A, app, dhw, kwh: doel, avg: { kook: avgOf(A.kook), app: avgOf(app) }, win: { kook: avgOf(A.kook, WIN), app: avgOf(app, WIN) }, zom: { kook: avgOf(A.kook, ZOM), app: avgOf(app, ZOM) } };
  APP_CACHE[k] = out;
  return out;
}

// ---------- warm tapwater: wanneer wordt er gedoucht en getapt ----------
// Douchen: gemiddeld 5,7 keer per week per persoon (CBS, Watergebruik thuis 2021; kinderen 0–14 jaar 5,2), samen ongeveer
// 80% van het warme water; de rest (handen, afwas, schoonmaak) volgt het tapprofiel P_DHW. De tijden zijn aannames per leefritme:
// werkenden douchen doordeweeks vroeg, kinderen ’s avonds, gepensioneerden later op de ochtend; in het weekend later.
// Het tapschema bepaalt alleen wanneer; de dagtotalen blijven dhwDemand × leefritme.
const DOUCHE_DEEL = 0.8, DOUCHE_PP = 5.7 / 7;
const TAP_CACHE = {};
function tapSchedule(cfg) {
  const p = Math.max(1, Math.round(cfg.personen)), prof = profielVan(cfg), K = kalender(prof);
  const key = p + '|' + (prof || '');
  if (TAP_CACHE[key]) return TAP_CACHE[key];
  const r = mulberry32(31102027 + 17 * p + (prof ? prof.length * 101 : 0));
  const kids = prof === 'gezin' ? Math.max(0, p - 2) : (!prof && p >= 3 ? p - 2 : 0), adults = p - kids;
  const out = new Float64Array(8760);
  const add = (d, t, e) => { const h = clamp(Math.floor(t), 0, 23); out[d * 24 + h] += e * (1 - (t - Math.floor(t)) * 0.5); out[d * 24 + Math.min(23, h + 1)] += e * (t - Math.floor(t)) * 0.5; };
  for (let d = 0; d < 365; d++) {
    const dow = (d + 4) % 7, type = K ? K.type[d] : (dow >= 5 || FEESTDAG.has(d) ? 'weekend' : 'werk');
    if (type === 'weg') continue;
    const vrij = type === 'weekend' || (K && type === 'thuis');
    const shw = [];
    for (let a = 0; a < adults; a++) {
      if (r() > (prof === 'pensioen' ? 0.7 : DOUCHE_PP)) continue;
      const u = r(), v = r();
      let t;
      if (prof === 'pensioen') t = u < 0.8 ? 8 + 2.5 * v : 19 + 2.5 * v;
      else if (vrij) t = u < 0.7 ? 8 + 3 * v : 19 + 3.5 * v;
      else if (K && K.P.vertrek) t = u < 0.75 ? K.P.vertrek[0] - 1.0 + (K.P.vertrek[1] - K.P.vertrek[0] + 0.5) * v : 19.5 + 3 * v;
      else t = u < 0.65 ? 6.25 + 2.5 * v : 19 + 4 * v;   // gemiddeld: tweederde ’s ochtends
      shw.push(t);
    }
    for (let k = 0; k < kids; k++) { if (r() > 5.2 / 7) continue; shw.push(18.5 + 1.75 * r()); }
    const nS = Math.max(1, shw.length);
    for (const t of shw) add(d, t, DOUCHE_DEEL / nS);
    const rest = shw.length ? 1 - DOUCHE_DEEL : 1;
    for (let h = 0; h < 24; h++) out[d * 24 + h] += rest * P_DHW[h];
  }
  TAP_CACHE[key] = out;
  return out;
}

// ---------- boilervat: inhoud, vermogen en sturing ----------
// Bruikbare inhoud (kWh boven 10 °C, 90% bruikbaar door menging): wp-vat en warmtepompboiler 150/200/300 liter op 55 °C bij 1–2, 3–4
// en 5+ bewoners; elektrische boiler 80/120/150 liter op 65 °C (aannames, gangbare maten).
// Sturing: comfort = direct na tappen bijwarmen (thermostaat met 15% hysterese); zon = bijwarmen als er overschot aan zonnestroom is,
// met een reserve van 35% (daaronder direct bijwarmen); prijs = in de goedkoopste uren van de dag (dag-vooruitprijzen zijn bekend),
// zonder dat de reserve van 25% wordt aangesproken.
// tijd = vanaf een vast uur (instelbaar, standaard 10:00) bijwarmen tot het vat vol is; onder de reserve van 25% direct tot de helft
const BOILER_STURING = { comfort: 'Direct na gebruik', tijd: 'Vast tijdstip', zon: 'Op eigen zonnestroom', prijs: 'Op de uurprijs' };
const boilerTijd = cfg => { const t = Math.round(+cfg.boilerTijd); return isFinite(t) && cfg.boilerTijd !== undefined && cfg.boilerTijd !== null ? clamp(t, 0, 23) : 10; };
const WPB_KW = 0.45;   // stroomverbruik compressor warmtepompboiler (kW), gangbaar 0,3–0,6 kW bij 200–300 liter (aanname)
function boilerVat(cfg) {
  const tw = cfg.tapwater, p = cfg.personen;
  const L = tw === 'eboiler' ? (p <= 2 ? 80 : p <= 4 ? 120 : 150) : (p <= 2 ? 150 : p <= 4 ? 200 : 300);
  const T = tw === 'eboiler' ? 65 : 55;
  return { liter: L, temp: T, emax: L * (T - 10) * 1.163 / 1000 * 0.9 };
}
const boilerSturing = cfg => BOILER_STURING[cfg.boilerSturing] ? cfg.boilerSturing : 'comfort';

// ---------- hoofdsimulatie: per uur over een typisch jaar ----------
function simulate(cfg, opts) {
  opts = opts || {};
  const C = climate();
  const pr = prep(cfg);
  const { dw, em, tiEff, hp } = pr;
  const dTw = opts.dT || 0;
  const sys = cfg.system;
  const gasBoiler = sys === 'cv' || sys === 'hybride';
  const tw = cfg.tapwater;
  const kookGas = cfg.koken === 'gas';
  const persons = cfg.personen;
  const Ebase = huishoudStroom(persons) * (opts.elScale || 1);           // voor de interne warmte (gemiddeld huishouden)
  const Erest = restStroom(persons) * (opts.elScale || 1);              // stroom zonder de apparaten die apart per keer worden ingepland
  const appS = appSchedule(cfg), appScale = opts.elScale || 1;
  const KAL = kalender(profielVan(cfg));   // gebruiksprofiel: werkdag, thuisdag, weekend of weg (vakantie)
  const airH = cfg.airco && cfg.aircoVerwarmen ? (cfg.aircoKw || 3.5) : 0;
  // koelen (warmtepomp en/of airco): stroom per uur uit het zomermodel, zodat het in rekening en netimpact zit
  const koelAan = (cfg.koelen && (cfg.system === 'ae_lucht' || cfg.system === 'ae_bodem')) || !!cfg.airco;
  const koelH = koelAan && !opts.noCool ? summerSim(cfg, 'normaal', null, { hourly: true }).coolH : null;
  const mB = norm(M_BASE.map((x, m) => x * MDAYS[m])).map((x, m) => x * 365 / MDAYS[m]);
  const RJ = KAL ? KAL.restUur : restJaar();
  const kookGasM3 = 30 + 4 * persons, kookEl = kookElKWh(persons);
  const dhwDay = dhwDemand(cfg) * (opts.dhwScale || 1);
  const tankLoss = tw === 'wpvat' ? 1.2 : tw === 'wpboiler' ? 0.9 : tw === 'eboiler' ? 1.0 : 0;
  const vat = (tw === 'wpvat' || tw === 'wpboiler' || tw === 'eboiler') ? boilerVat(cfg) : null, sturing = boilerSturing(cfg);
  const TAP = vat ? tapSchedule(cfg) : null, ground = sys === 'ae_bodem';
  const pHPvat = Math.max(2, Math.min(hp || 4, 6));   // warmtepomp in tapwaterstand: 2–6 kW warmte
  const wpbKw = clamp(+cfg.wpbKw || WPB_KW, 0.2, 2), ebKw = 2.2;
  let tankE = vat ? 0.8 * vat.emax : 0;
  const kWp = cfg.panelen * 0.43;
  const PVP = C.pvOr[pvRichting(cfg)];
  const evS = evSchedule(cfg), evYear = evS ? evS.kwh : 0;
  const fan = VENT[cfg.vent].fan;
  const etaSH = em.ts <= 55 ? 0.95 : em.ts <= 70 ? 0.93 : 0.91;
  const etaDHW = TUNE.etaDHW;
  const A_sol = (dw.A.ramen || 0) * dw.g.g * 0.75 * 0.65;
  const slim = !!cfg.slim;
  const hybSw = cfg.hybSwitch === undefined ? 0 : cfg.hybSwitch;
  const elemW = pr.elemKw * 1000;
  const elOnder = (cfg.elOnder === undefined || cfg.elOnder === null || cfg.elOnder === 'tekort') ? null : +cfg.elOnder;
  const heatScale = opts.heatScale || 1;
  const bat = (cfg.batKwh > 0 && !opts.noBat) ? { cap: cfg.batKwh, P: cfg.batKw || Math.min(5, cfg.batKwh / 2), mode: cfg.batMode || 'nom', lim: cfg.batLimit || 2.5, etaC: 0.95, etaD: 0.95, smin: 0.05 * cfg.batKwh, smax: cfg.batKwh, soc: 0.3 * cfg.batKwh, socZon: 0 } : null;
  const epexDec = opts.epex || 0.12;
  const effP = p => (epexDec * p + 0.02) * 1.21 + 0.1065;
  const H = 8760;
  const R = { dhwZon: 0, dhwTekort: 0, zonNaarLast: 0, gasSH: 0, gasDHW: 0, gasKook: 0, qSH: 0, qHP: 0, eHP: 0, eBackup: 0, qBoiler: 0, eDHW: 0, qDHW: 0, eBase: 0, eKook: 0, eApp: 0, eKoel: 0, eAirco: 0, qAirco: 0, eEV: 0, eFan: 0, eAux: 0, eBat: 0, pv: 0,
    imp: 0, exp: 0, selfUse: 0, peakImp: 0, peakExp: 0, gainsInt: 0, gainsSol: 0, gainsUsedInt: 0, gainsUsedSol: 0, loss: {}, lossTot: 0,
    costDyn: 0, revDyn: 0, monthly: [], hoursBackup: 0, unmetH: 0, unmetKWh: 0, maxElemStage: 0, maxHPel: 0, batCh: 0, batDis: 0, cons: 0, curtail: 0 };
  for (const k of LK) R.loss[k] = 0;
  for (let m = 0; m < 12; m++) R.monthly.push({ gas: 0, imp: 0, exp: 0, pv: 0, hp: 0, q: 0, cons: 0, self: 0 });
  const hourly = opts.keepHourly ? new Float32Array(H) : null;
  const gasHourly = opts.keepGas ? new Float32Array(H) : null;   // m³ per uur (verwarming per uur; tapwater en koken volgens P_DHW en P_KOOK)
  const dayMaxImp = new Float32Array(365), dayMaxExp = new Float32Array(365);
  const daily = new Float64Array(365), dailyHP = new Float64Array(365);   // warmtevraag en stroom warmtepomp + element per dag (kWh)
  const LA = new Float64Array(8), LACC = new Float64Array(8);
  const dayLoad = new Float64Array(24), load = new Float64Array(24), pvh = new Float64Array(24), auxH = new Float64Array(24);
  const stride = opts.stride || 1;
  for (let d = (stride > 1 ? 1 : 0); d < 365; d += stride) {
    const m = C.monthOfDay[d];
    const winter = m <= 2 || m >= 9;
    const eBaseDay = Ebase / 365 * mB[m];
    const wind = C.Wd[d];
    const weg = KAL && KAL.type[d] === 'weg';   // op vakantie: thermostaat op 15 °C, alleen koelkast, vriezer en sluipverbruik
    const tiDag = weg ? Math.min(tiEff, 15) : tiEff;
    const dhwDag = (KAL ? (weg ? 0 : dhwDay * KAL.dhwF) : dhwDay) * DHW_SEIZ[d];
    const gInt = weg ? 0.85 * REST_WEG * eBaseDay * 1000 / 24 + tankLoss * 1000 / 24 * 0.8
      : persons * 55 + 0.85 * eBaseDay * 1000 / 24 + (kookGas ? 0.25 * kookGasM3 / 365 * GAS_LHV * 1000 / 24 : 0.5 * kookEl / 365 * 1000 / 24)
      + 0.12 * dhwDay * 1000 / 24 + tankLoss * 1000 / 24 * 0.8;
    const gSol = A_sol * C.solDay[d] * 1000 / 24;
    const gTot = gInt + gSol;
    const priceDay = []; for (let h = 0; h < 24; h++) priceDay.push(C.el[d * 24 + h]);
    const order = [...Array(24).keys()].sort((a, b) => priceDay[a] - priceDay[b]);
    let qShDay = 0;
    const shHours = new Float64Array(24);
    for (let h = 0; h < 24; h++) {
      const i = d * 24 + h, te = C.te[i] + dTw;
      lossArr(dw, tiDag, te, wind, LA);
      let lt = 0; for (let k = 0; k < 8; k++) { LA[k] *= FCAL * heatScale; if (LA[k] > 0) lt += LA[k]; }
      const q = Math.max(0, lt - gTot);
      if (lt > 0) for (let k = 0; k < 8; k++) if (LA[k] > 0) LACC[k] += LA[k] / 1000;
      R.lossTot += lt / 1000;
      const used = Math.min(lt, gTot);
      R.gainsUsedInt += used * (gInt / gTot) / 1000; R.gainsUsedSol += used * (gSol / gTot) / 1000;
      shHours[h] = q; qShDay += q;
    }
    R.gainsInt += gInt * 24 / 1000; R.gainsSol += gSol * 24 / 1000;
    daily[d] = qShDay / 1000;
    for (let h = 0; h < 24; h++) {
      const i = d * 24 + h, te = C.te[i] + dTw;
      const qTot = shHours[h];
      // airco verwarmt eerst (goedkoper dan gas, en een COP als een warmtepomp op 35 °C); de rest gaat naar het hoofdsysteem
      let qAir = 0, eAir = 0;
      if (airH > 0 && qTot > 0) { qAir = aircoHeat(cfg, pr, qTot, te); eAir = qAir / copAir(te, 35); }
      const q = qTot - qAir;
      const ts = stooklijn(em, q / (pr.Pd * FCAL));
      let eHP = 0, qHP = 0, eBk = 0, gas = 0;
      auxH[h] = 0;
      if (q > 0) {
        if (sys === 'cv') { gas = q / 1000 / (GAS_LHV * etaSH); auxH[h] = 0.045; }
        else if (sys === 'hybride') {
          const tsHP = Math.min(ts, 55);
          let share = te < hybSw ? 0 : 1;
          if (share && ts > 55) { const tr = ts - 15; share = clamp((55 - tr) / (ts - tr), 0, 1); }
          const cap = capAir(hp * 1000, te, tsHP);
          qHP = Math.min(q * share, cap);
          eHP = qHP > 0 ? qHP / (copAir(te, tsHP) * cycF(cap > 0 ? qHP / cap : 0) * praktF(sys, tsHP)) : 0;
          gas = (q - qHP) / 1000 / (GAS_LHV * etaSH);
          R.qBoiler += (q - qHP) / 1000;
          auxH[h] = 0.045;
        } else {
          const ground = sys === 'ae_bodem';
          const tsHP = Math.min(ts, HP_TMAX), sh = shareAtTmax(ts);
          const cap = ground ? capGround(hp * 1000, tsHP) : capAir(hp * 1000, te, tsHP);
          qHP = Math.min(q * sh, cap);
          let need = q - qHP;
          if (elOnder !== null && elemW > 0 && te < elOnder) { const ex = Math.max(need, Math.min(0.25 * q, elemW)); qHP = q - ex; need = ex; }
          eBk = Math.min(need, elemW);
          const unmet = need - eBk;
          if (unmet > 1) { R.unmetH++; R.unmetKWh += unmet / 1000; }
          const cop = ground ? copGround(brineT(d), tsHP) : copAir(te, tsHP);
          const pl = cap > 0 ? qHP / cap : 0;
          eHP = qHP > 0 ? qHP / (cop * cycF(pl) * praktF(sys, tsHP)) : 0;
          if (eBk > 1) { R.hoursBackup++; const st = Math.ceil(eBk / 3000) * 3; if (st > R.maxElemStage) R.maxElemStage = st; }
          auxH[h] = 0.040 + (ground ? 0.06 * pl : 0);
        }
      }
      R.qSH += qTot / 1000; R.qHP += qHP / 1000; R.eHP += eHP / 1000; R.eBackup += eBk / 1000; R.qAirco += qAir / 1000; R.eAirco += eAir / 1000;
      R.gasSH += gas; R.monthly[m].gas += gas;
      if (gasHourly) gasHourly[d * 24 + h] += gas;
      R.monthly[m].q += qTot / 1000;
      dayLoad[h] = (eHP + eBk + eAir) / 1000;
      dailyHP[d] += (eHP + eBk) / 1000;
    }
    if (kookGas) { R.gasKook += kookGasM3 / 365; R.monthly[m].gas += kookGasM3 / 365; }
    // elektrische auto
    // (laadsessies uit evSchedule; bij steekproefdagen het gemiddelde dagprofiel, zodat de jaarenergie klopt)
    const evH = new Float64Array(24);
    if (evS) for (let h = 0; h < 24; h++) evH[h] = stride > 1 ? evS.avg[h] : evS.hourly[d * 24 + h];
    // stroom per uur zonder het tapwater
    for (let h = 0; h < 24; h++) {
      const i = d * 24 + h;
      const eB = Erest * RJ[i], eF = fan / 1000;
      const eK = (stride > 1 ? appS.avg.kook[h] : appS.A.kook[i]) * appScale, eA = (stride > 1 ? appS.avg.app[h] : appS.app[i]) * appScale;
      const aux = (sys === 'cv' ? 0.004 : 0.012) + (bat ? 0.012 : 0) + auxH[h];   // standby regeling (+ pompen tijdens het stoken)
      const eC = koelH ? koelH[i] : 0;
      load[h] = eB + eK + eA + eF + aux + dayLoad[h] + evH[h] + eC;
      pvh[h] = kWp * PVP[i];
      R.eBase += eB; R.eKook += eK; R.eApp += eA; R.eKoel += eC; R.eFan += eF; R.eAux += aux - (bat ? 0.012 : 0); R.eBat += bat ? 0.012 : 0; R.eEV += evH[h];
    }
    // tapwater
    const eDhw = new Float64Array(24);
    let gasDhw = 0;
    const dhwD = dhwDag + appS.dhw[d] * (opts.dhwScale || 1) * (stride > 1 ? 0 : 1) + (stride > 1 ? appS.kwh.dhwJaar / 365 : 0);   // + wasmachine op warm water
    R.qDHW += dhwD;
    if (tw === 'combi') { gasDhw = dhwD / (GAS_LHV * etaDHW); }
    else if (vat) {
      // tappen per uur volgens het tapschema, stilstandsverlies gelijk over de dag
      const taps = new Float64Array(24); for (let h = 0; h < 24; h++) taps[h] = dhwD * TAP[d * 24 + h] + tankLoss / 24;
      const copWB = tw === 'wpboiler' ? copWpBoiler(C.Td[d] + dTw + 3) : 0;
      const ePerQ = h => tw === 'wpvat' ? 1 / (ground ? copGround(brineT(d), 55) : copAir(C.te[d * 24 + h] + dTw, 55)) : tw === 'wpboiler' ? 1 / copWB : 1 / 0.95;
      const pth = tw === 'wpvat' ? pHPvat : tw === 'wpboiler' ? wpbKw * copWB : ebKw * 0.95;   // kW warmte
      const emax = vat.emax, emin = 0.25 * emax;
      let E = tankE;
      const heat = (h, q) => { if (q <= 0) return; eDhw[h] += q * ePerQ(h); E += q; };
      if (sturing === 'prijs') {
        // plan met de dag-vooruitprijzen: zo goedkoop mogelijk, het vat nooit onder de reserve, aan het eind van de dag minstens 60% vol
        const plan = new Float64Array(24), blok = new Uint8Array(24);
        const stand = upto => { let x = E; for (let h = 0; h < upto; h++) x = Math.min(emax, x + plan[h]) - taps[h]; return x; };
        for (let h = 0; h < 24; h++) if (priceDay[h] < 0) plan[h] = Math.min(pth, Math.max(0, emax - stand(h)));   // negatieve prijs: vol
        for (let it = 0; it < 60; it++) {
          let x = E, t = -1, need = 0;
          for (let h = 0; h < 24; h++) { x = Math.min(emax, x + plan[h]) - taps[h]; if (x < emin - 1e-6) { t = h; need = emin - x; break; } }
          if (t < 0) { const end = stand(24); if (end >= 0.6 * emax - 1e-6) break; t = 23; need = 0.6 * emax - end; }
          let best = -1; for (let h = 0; h <= t; h++) { if (blok[h] || plan[h] >= pth - 1e-9) continue; if (best < 0 || priceDay[h] < priceDay[best]) best = h; }
          if (best < 0) break;
          const room = emax - Math.min(emax, stand(best) + plan[best]);
          const add = Math.min(need, pth - plan[best], room);
          if (add <= 1e-6) { blok[best] = 1; continue; }
          plan[best] += add;
        }
        for (let h = 0; h < 24; h++) { heat(h, Math.min(plan[h], emax - E)); E -= taps[h]; if (E < 0) { eDhw[h] += -E / 0.95; R.dhwTekort += -E; E = 0; } }
      } else {
        const t0 = boilerTijd(cfg); let aan = false;
        for (let h = 0; h < 24; h++) {
          E -= taps[h];
          if (E < 0) { eDhw[h] += -E / 0.95; R.dhwTekort += -E; E = 0; }   // vat leeg: het element vangt het op
          let q = 0;
          if (sturing === 'comfort') { if (E < 0.85 * emax) q = Math.min(pth, emax - E); }
          else if (sturing === 'tijd') {
            if (h === t0 && E < 0.98 * emax) aan = true;
            if (aan) { q = Math.min(pth, emax - E); if (E + q >= 0.98 * emax) aan = false; }
            else if (E < 0.25 * emax) q = Math.min(pth, 0.5 * emax - E);
          } else {   // zon: bijwarmen met overschot; onder de reserve van 35% direct tot de helft
            const over = pvh[h] - load[h], pel = pth * ePerQ(h);
            if (E < 0.35 * emax) q = Math.min(pth, 0.5 * emax - E);
            if (over > 0 && E < emax - 0.02 * emax) {
              const qz = tw === 'wpvat' ? Math.min(pth, emax - E, over / ePerQ(h)) : (over >= 0.5 * pel ? Math.min(pth, emax - E) : 0);   // wp-vat moduleert, boilers aan/uit
              q = Math.max(q, qz);
            }
          }
          heat(h, q);
        }
      }
      // legionellapreventie: eens per week met het element (wp-vat 1,5 kWh, warmtepompboiler 1,0 kWh)
      if (d % 7 === 0 && tw !== 'eboiler') { const lh = sturing === 'zon' ? 13 : sturing === 'prijs' ? order[0] : sturing === 'tijd' ? boilerTijd(cfg) : 3; eDhw[lh] += tw === 'wpvat' ? 1.5 : 1.0; }
      tankE = E;
    }
    R.gasDHW += gasDhw; R.monthly[m].gas += gasDhw;
    if (gasHourly) for (let h = 0; h < 24; h++) gasHourly[d * 24 + h] += gasDhw * P_DHW[h] + (kookGas ? kookGasM3 / 365 * P_KOOK[h] : 0);
    for (let h = 0; h < 24; h++) { load[h] += eDhw[h]; R.eDHW += eDhw[h]; }
    let pLo = 0, pHi = 0, worth = false, needHi = 0;
    if (bat && bat.mode === 'dyn') {
      pLo = pct(priceDay, 0.3); pHi = pct(priceDay, 0.7);
      worth = bat.etaC * bat.etaD * effP(pHi) > effP(pLo) + 0.01;
      for (let h = 0; h < 24; h++) if (priceDay[h] >= pHi) needHi += Math.max(0, load[h] - pvh[h]);
    }
    let plan = null;
    if (bat && bat.mode === 'piek') { const nets = []; for (let h = 0; h < 24; h++) nets.push(load[h] - pvh[h]); plan = planPiek(nets, bat.soc, bat); }
    let surplusLeft = 0; for (let h = 0; h < 24; h++) surplusLeft += Math.max(0, pvh[h] - load[h]);
    let dMaxI = 0, dMaxE = 0;
    for (let h = 0; h < 24; h++) {
      const i = d * 24 + h, p = C.el[i];
      let pv = pvh[h];
      let net = load[h] - pv;
      surplusLeft -= Math.max(0, -net);
      if (net < 0 && p < 0 && (slim || (bat && bat.mode === 'dyn'))) { const cut = Math.min(-net, pv); R.curtail += cut; pv -= cut; net += cut; }
      let ch = 0, dis = 0, zonBat = 0;
      if (bat) {
        const room = Math.max(0, (bat.smax - bat.soc) / bat.etaC), avail = Math.max(0, (bat.soc - bat.smin) * bat.etaD);
        if (bat.mode === 'nom') { if (net < 0) ch = Math.min(-net, bat.P, room); else if (net > 0) dis = Math.min(net, bat.P, avail); }
        else if (bat.mode === 'dyn') {
          const target = Math.min(bat.smax, bat.smin + Math.max(0, needHi / bat.etaD - surplusLeft * bat.etaC));
          if (p < 0) ch = Math.min(bat.P, room);
          else if (net < 0) ch = Math.min(-net, bat.P, room);
          else if (p <= pLo && worth && bat.soc < target) ch = Math.min(bat.P, room, (target - bat.soc) / bat.etaC);
          else if (p >= pHi && net > 0) { dis = Math.min(net, bat.P, avail); needHi = Math.max(0, needHi - net); }
        } else {   // netbewust: pieken in afname en teruglevering afvlakken
          if (net > plan.T) dis = Math.min(net - plan.T, bat.P, avail);
          else if (net < -bat.lim) ch = Math.min(-net - bat.lim, bat.P, room);
          else if (plan.grid && net < plan.T - 0.05) ch = Math.min(plan.T - net, bat.P, room);
          else if (!plan.grid && net > 0 && (h >= 17 || h < 7)) dis = Math.min(net, bat.P, avail);   // ruimte maken voor de zon van morgen
          else if (net < 0 && h >= 13) ch = Math.min(-net, bat.P, room);
        }
        // welk deel van de batterij is zonnestroom (laden uit overschot), voor het aandeel zon in het verbruik
        const zonDeel = bat.soc > 1e-9 ? bat.socZon / bat.soc : 0, disZon = dis / bat.etaD * zonDeel;
        bat.socZon = Math.max(0, bat.socZon - disZon + (net < 0 ? Math.min(ch, -net) * bat.etaC : 0));
        bat.soc += ch * bat.etaC - dis / bat.etaD;
        bat.socZon = Math.min(bat.socZon, bat.soc);
        R.batCh += ch; R.batDis += dis;
        zonBat = disZon * bat.etaD;
      }
      net += ch - dis;
      R.pv += pv; R.monthly[m].pv += pv;
      R.cons += load[h]; R.monthly[m].cons += load[h];
      if (net >= 0) { R.imp += net; R.costDyn += net * p; R.monthly[m].imp += net; if (net > R.peakImp) R.peakImp = net; if (net > dMaxI) dMaxI = net; }
      else { R.exp += -net; R.revDyn += -net * p; R.monthly[m].exp += -net; if (-net > R.peakExp) R.peakExp = -net; if (-net > dMaxE) dMaxE = -net; }
      R.selfUse += Math.min(load[h], pv);
      { const zl = Math.min(load[h], Math.min(load[h], pv) + zonBat); R.zonNaarLast += zl; if (load[h] > 1e-9) R.dhwZon += eDhw[h] * zl / load[h]; }
      R.monthly[m].hp += dayLoad[h];
      if (dayLoad[h] > R.maxHPel) R.maxHPel = dayLoad[h];
      if (hourly) hourly[i] = net;
    }
    dayMaxImp[d] = dMaxI; dayMaxExp[d] = dMaxE;
  }
  LK.forEach((k, j) => { R.loss[k] = LACC[j]; });
  if (stride > 1) {
    for (const k of ['dhwZon','dhwTekort','zonNaarLast','gasSH','gasDHW','gasKook','qSH','qHP','eHP','eBackup','qBoiler','eDHW','qDHW','eBase','eKook','eApp','eKoel','eAirco','qAirco','eEV','eFan','eAux','eBat','pv','imp','exp','selfUse','gainsInt','gainsSol','gainsUsedInt','gainsUsedSol','lossTot','costDyn','revDyn','batCh','batDis','cons','curtail','unmetKWh']) R[k] *= stride;
    R.unmetH *= stride; R.hoursBackup *= stride;
    for (const k in R.loss) R.loss[k] *= stride;
    for (const mo of R.monthly) for (const k in mo) mo[k] *= stride;
  }
  for (const mo of R.monthly) mo.self = mo.cons > 0 ? 1 - mo.imp / mo.cons : 0;
  R.gasTot = R.gasSH + R.gasDHW + R.gasKook;
  R.eTot = R.eBase + R.eKook + R.eApp + R.eKoel + R.eFan + R.eAux + R.eHP + R.eBackup + R.eAirco + R.eDHW + R.eEV;
  R.spf = R.eHP > 0 ? R.qHP / R.eHP : null;
  R.dhwZonDeel = R.eDHW > 0 ? R.dhwZon / R.eDHW : null;   // deel van de stroom voor warm water dat uit eigen zonnestroom komt (direct of via de batterij)
  R.boiler = vat ? Object.assign({ sturing, kw: tw === 'wpboiler' ? wpbKw : tw === 'eboiler' ? ebKw : null }, vat) : null;
  R.selfSuff = R.cons > 0 ? 1 - R.imp / R.cons : 0;
  R.selfCons = R.pv > 0 ? (R.pv - R.exp) / R.pv : 0;
  R.cycles = bat ? R.batDis / bat.cap : 0;
  R.pr = pr; R.daily = daily; R.dailyHP = dailyHP; R.gasHourly = gasHourly; R.hourly = hourly; R.dayMaxImp = dayMaxImp; R.dayMaxExp = dayMaxExp;
  R.kWp = kWp; R.evYear = evYear; R.app = appS.kwh; R.ev = evS ? { sessies: evS.sessies, perWeek: evS.perWeek, kwhSessie: evS.kwhSessie, mediaanSessie: evS.mediaanSessie, laadUren: evS.laadUren } : null;
  R.gasConn = (sys === 'cv' || sys === 'hybride' || tw === 'combi' || kookGas);
  return R;
}

// Hoeveel zonnepanelen zijn nodig om een doel-aandeel (standaard 70%) van de stroom voor warm water uit eigen zonnestroom te halen?
// Zoekt het kleinste aantal panelen (0–maxN) met dezelfde woning, sturing en batterij; snel met steekproefdagen (elke 3e dag).
function panelenVoorZonTapwater(cfg, doel, maxN) {
  doel = doel || 0.7; maxN = maxN || 40;
  if (!['wpvat', 'wpboiler', 'eboiler'].includes(cfg.tapwater)) return null;
  const f = n => simulate(Object.assign({}, cfg, { panelen: n }), { stride: 3, noCool: true }).dhwZonDeel || 0;
  let lo = 0, hi = null, fHi = null;
  for (let n = 4; n <= maxN; n += 4) { const v = f(n); if (v >= doel) { hi = n; fHi = v; break; } lo = n; }
  if (hi === null) return { haalbaar: false, maxN, deelBijMax: f(maxN) };
  for (let n = lo + 1; n < hi; n++) { const v = f(n); if (v >= doel) return { haalbaar: true, n, deel: v }; }
  return { haalbaar: true, n: hi, deel: fHi };
}

// aandeel warm water uit eigen zon bij 0, 4, 8 … maxN panelen (steekproefdagen, elke 3e dag) en waar de lijn het doel kruist
function zonTapwaterCurve(cfg, maxN, step) {
  maxN = maxN || 40; step = step || 4; const out = [];
  for (let n = 0; n <= maxN; n += step) out.push({ n, deel: n === 0 ? 0 : (simulate(Object.assign({}, cfg, { panelen: n }), { stride: 3, noCool: true }).dhwZonDeel || 0) });
  return out;
}
const kruising = (curve, doel) => { for (let i = 1; i < curve.length; i++) { const a = curve[i - 1], b = curve[i]; if (b.deel >= doel) return Math.ceil(a.n + (b.n - a.n) * (doel - a.deel) / Math.max(1e-9, b.deel - a.deel)); } return null; };

function gasDynFactor(cfg, R) {
  const C = climate();
  let w = 0, s = 0;
  const shareSH = R.gasTot > 0 ? R.gasSH / R.gasTot : 0;
  const tot = R.daily.reduce((a, b) => a + b, 0) || 1;
  for (let d = 0; d < 365; d++) { const g = shareSH * R.daily[d] / tot + (1 - shareSH) / 365; w += g * C.gas[d]; s += g; }
  return w / s;
}

// ---------- kosten ----------
const PRIJS = {
  nu:    { naam: 'Prijzen nu (november 2026)', elVast: 0.33, gasVast: 1.83, epex: 0.150, ttf: 75 },
  p2025: { naam: 'Prijsniveau 2025', elVast: 0.258, gasVast: 1.40, epex: 0.090, ttf: 36 }
};
const TAR = {
  ebEl: 0.1065, ebGas: 0.7457, groenGas: 0.018, vermindering: 628.69, btw: 1.21,
  netEl: 544.48, netGas: 319.95,
  vastEl: 108, vastGas: 90, vastElDyn: 80, vastGasDyn: 80,
  inkoopEl: 0.02, inkoopGas: 0.08, terugKosten: 0.045, dynTerug: 0.01
};
function costs(cfg, R, scen, tar, extra) {
  tar = tar || TAR; extra = extra || 0;   // extra: kWh die niet in het uurmodel zitten (koeling)
  const s = typeof scen === 'string' ? PRIJS[scen] : scen;
  const gasConn = R.gasConn;
  const kaal = (s.elVast - tar.ebEl) / tar.btw;
  const terug = Math.max(0, 0.5 * kaal - tar.terugKosten);
  const vast = { stroom: (R.imp + extra) * s.elVast, terug: -R.exp * terug, gas: R.gasTot * s.gasVast, vast: tar.vastEl + (gasConn ? tar.vastGas : 0), net: tar.netEl + (gasConn ? tar.netGas : 0), korting: -tar.vermindering };
  vast.totaal = sumObj(vast);
  const fGas = gasDynFactor(cfg, R);
  const gasPrijsDyn = (s.ttf / 1000 * GAS_HHV * fGas + tar.inkoopGas) * tar.btw + tar.ebGas;
  const gem = R.imp > 0 ? R.costDyn / R.imp : 1;
  const dyn = { stroom: (R.costDyn * s.epex + R.imp * tar.inkoopEl) * tar.btw + R.imp * tar.ebEl + extra * ((s.epex * 0.85 + tar.inkoopEl) * tar.btw + tar.ebEl), terug: -(R.revDyn * s.epex - R.exp * tar.dynTerug), gas: R.gasTot * gasPrijsDyn, vast: tar.vastElDyn + (gasConn ? tar.vastGasDyn : 0), net: tar.netEl + (gasConn ? tar.netGas : 0), korting: -tar.vermindering };
  dyn.totaal = sumObj(dyn);
  const gemStroomDyn = R.imp > 0 ? ((gem * s.epex + tar.inkoopEl) * tar.btw + tar.ebEl) : 0;
  const terugDyn = R.exp > 0 ? (R.revDyn * s.epex / R.exp - tar.dynTerug) : 0;
  return { vast, dyn, terugVast: terug, gemStroomDyn, terugDyn, gasPrijsDyn };
}

// ---------- netimpact: gelijktijdige piek per woning (gemiddeld over veel gelijke woningen) ----------
function coldDay(tmean) {
  const te = [], pv = [], pvp = [0,0,0,0,0,0,0,0,0.01,0.05,0.09,0.12,0.13,0.12,0.09,0.05,0.01,0,0,0,0,0,0,0];
  for (let h = 0; h < 24; h++) { te.push(tmean + 3.5 * Math.cos(2 * Math.PI * (h - 15) / 24)); pv.push(pvp[h]); }
  return { te, pv, wind: 3, sol: 1.6 };
}
function dayProfile() {
  const te = [], pv = [], pvp = [0,0,0,0,0,0.01,0.05,0.13,0.25,0.38,0.5,0.6,0.66,0.69,0.67,0.6,0.5,0.38,0.24,0.12,0.04,0.01,0,0];
  for (let h = 0; h < 24; h++) { te.push(21 + 5 * Math.cos(2 * Math.PI * (h - 15) / 24)); pv.push(pvp[h]); }
  return { te, pv, wind: 3, sol: 3.2 };
}
const S_ELN = norm(S_EL);
function gridProfile(cfg, pr, D, kind) {
  const { dw, em, tiEff, hp } = pr;
  const sys = cfg.system, persons = cfg.personen;
  const eBaseDay = huishoudStroom(persons) / 365 * (kind === 'zomer' ? 0.88 : 1.16);
  const kookGas = cfg.koken === 'gas', kookEl = kookElKWh(persons);
  const appS = appSchedule(cfg), appP = kind === 'zomer' ? appS.zom : appS.win;   // gemiddeld over veel huishoudens: winter- of zomermaanden
  // met een gebruiksprofiel: laden zoals veel huishoudens met dit ritme gemiddeld doen (bijv. een wijk met jonge gezinnen)
  // niet elk huishouden met dit ritme komt even laat thuis: voor de straat ±1,5 uur uitgesmeerd (aanname)
  const smeer = a => { const w = [0.1, 0.2, 0.4, 0.2, 0.1], o = new Float64Array(24); for (let h = 0; h < 24; h++) for (let k = -2; k <= 2; k++) o[(h + k + 24) % 24] += a[h] * w[k + 2]; return o; };
  const prof0 = profielVan(cfg), evS0 = prof0 && cfg.ev ? evSchedule(cfg) : null, evProf = evS0 ? smeer(kind === 'zomer' ? evS0.zom : evS0.win) : null;
  // overig verbruik: gemiddelde werkdag in de winter- of zomermaanden (met leefritme: zoals veel huishoudens met dit ritme)
  const restAvg = (() => { const RJ = prof0 ? kalender(prof0).restUur : restJaar(), o = new Float64Array(24); let n = 0;
    for (let d = 0; d < 365; d++) { const mm = climate().monthOfDay[d]; if (kind === 'zomer' ? ![5, 6, 7].includes(mm) : ![0, 1, 10, 11].includes(mm)) continue; if (dagType(d) !== 0) continue; n++; for (let h = 0; h < 24; h++) o[h] += RJ[d * 24 + h]; }
    return o.map(x => x / Math.max(1, n) * restStroom(persons)); })();
  const gInt = persons * 55 + 0.85 * eBaseDay * 1000 / 24 + 0.12 * dhwDemand(cfg) * 1000 / 24 + (kookGas ? 40 : 0.5 * kookEl / 365 * 1000 / 24);
  const gSol = (dw.A.ramen || 0) * dw.g.g * 0.75 * 0.65 * D.sol * 1000 / 24;
  const kWp = cfg.panelen * 0.43;
  const evDay = evYearKWh(cfg) / 365;
  const tw = cfg.tapwater, qd = dhwDemand(cfg) * (kind === 'zomer' ? 0.8 : 1.2) + (tw === 'wpvat' ? 1.2 : tw === 'wpboiler' ? 0.9 : tw === 'eboiler' ? 1 : 0);
  const hybSw = cfg.hybSwitch === undefined ? 0 : cfg.hybSwitch;
  const elemW = pr.elemKw * 1000;
  const elOnder = (cfg.elOnder === undefined || cfg.elOnder === null || cfg.elOnder === 'tekort') ? null : +cfg.elOnder;
  const parts = { basis: [], apparaten: [], wp: [], element: [], airco: [], tapwater: [], koken: [], auto: [], zon: [], batterij: [] }, div = [];
  const airH = cfg.airco && cfg.aircoVerwarmen ? (cfg.aircoKw || 3.5) : 0;
  // wanneer de boiler bijwarmt (gemiddeld over veel woningen): comfort volgt het tappen (gemiddelde werkdag), zon volgt de zon
  // (op een koude dag is er te weinig overschot en valt hij terug op comfort), prijs warmt op in de vier goedkoopste uren
  const dhwVorm = (() => { const st = boilerSturing(cfg), o = new Array(24).fill(0);
    if (st === 'tijd') { const pApprox = tw === 'wpvat' ? 4 : tw === 'wpboiler' ? clamp(+cfg.wpbKw || WPB_KW, 0.2, 2) * 2.3 : 2.1, n = clamp(Math.ceil(qd / pApprox), 1, 8), t0 = boilerTijd(cfg); for (let k = 0; k < n; k++) o[(t0 + k) % 24] = 1 / n; return o; }
    if (st === 'prijs') { const ord = S_ELN.map((x, h) => [x, h]).sort((a, b) => a[0] - b[0]).slice(0, 4); for (const [, h] of ord) o[h] = 0.25; return o; }
    if (st === 'zon' && kind === 'zomer') { const z = D.pv.map((x, h) => x * climate().pvRatio[pvRichting(cfg)].zomer[h]), sz = z.reduce((a, b) => a + b, 0) || 1; return z.map(x => x / sz); }
    const T = ['wpvat', 'wpboiler', 'eboiler'].includes(tw) ? tapSchedule(cfg) : null; if (!T) return P_DHW.slice();
    let n = 0; for (let d = 0; d < 365; d++) { const mm = climate().monthOfDay[d]; if (kind === 'zomer' ? ![5, 6, 7].includes(mm) : ![0, 1, 10, 11].includes(mm)) continue; if (dagType(d) !== 0) continue; n++; for (let h = 0; h < 24; h++) o[h] += T[d * 24 + h]; }
    const so = o.reduce((a, b) => a + b, 0) || 1; return o.map(x => x / so); })();
  for (let h = 0; h < 24; h++) {
    const te = D.te[h];
    let q = 0, eHP = 0, eBk = 0;
    if (kind !== 'zomer') q = Math.max(0, FCAL * lossArr(dw, tiEff, te, D.wind, TMP8) - gInt - gSol);
    let eAir = 0;
    if (airH > 0 && q > 0) { const qa = aircoHeat(cfg, pr, q, te); eAir = qa / copAir(te, 35); q -= qa; }
    const ts = stooklijn(em, q / (pr.Pd * FCAL));
    if (q > 0 && sys !== 'cv') {
      if (sys === 'hybride') {
        let share = te < hybSw ? 0 : 1;
        if (share && ts > 55) { const tr = ts - 15; share = clamp((55 - tr) / (ts - tr), 0, 1); }
        const capH = capAir(hp * 1000, te, Math.min(ts, 55)), qh = Math.min(q * share, capH); eHP = qh > 0 ? qh / (copAir(te, Math.min(ts, 55)) * cycF(qh / capH) * praktF(sys, Math.min(ts, 55))) : 0;
      } else {
        const ground = sys === 'ae_bodem', tsHP = Math.min(ts, HP_TMAX);
        const cap = ground ? capGround(hp * 1000, tsHP) : capAir(hp * 1000, te, tsHP);
        let qh = Math.min(q * shareAtTmax(ts), cap), need = q - qh;
        if (elOnder !== null && elemW > 0 && te < elOnder) { const ex = Math.max(need, Math.min(0.25 * q, elemW)); qh = q - ex; need = ex; }
        eHP = qh > 0 ? qh / ((ground ? copGround(2, tsHP) : copAir(te, tsHP)) * cycF(cap > 0 ? qh / cap : 0) * praktF(sys, tsHP)) : 0; eBk = Math.min(need, elemW);
      }
    }
    const eB = restAvg[h], eAp = appP.app[h];   // overig huishouden; wasmachine, droger, vaatwasser en oven apart
    const eK = appP.kook[h];
    let eD = 0;
    if (tw === 'wpvat') eD = qd * dhwVorm[h] / (sys === 'ae_bodem' ? copGround(2, 55) : copAir(te, 55));
    else if (tw === 'wpboiler') eD = qd * dhwVorm[h] / copWpBoiler(te + 3);
    else if (tw === 'eboiler') eD = qd / 0.95 * dhwVorm[h];
    const evDiv = evProf ? evProf[h] : evDay * (cfg.evMode === 'slim' ? P_EV_SLIM_DIV[h] : P_EV_DIV[h]);
    const pv = kWp * D.pv[h] * climate().pvRatio[pvRichting(cfg)][kind === 'zomer' ? 'zomer' : 'koud'][h];
    const fanE = (VENT[cfg.vent].fan + (sys === 'cv' ? 4 : 12)) / 1000;
    parts.basis.push(eB + fanE); parts.apparaten.push(eAp); parts.wp.push(eHP / 1000); parts.element.push(eBk / 1000); parts.airco.push(eAir / 1000); parts.tapwater.push(eD); parts.koken.push(eK); parts.auto.push(evDiv); parts.zon.push(-pv);
    div.push(eB + eAp + fanE + (eHP + eBk + eAir) / 1000 + eD + eK + evDiv - pv);
  }
  // batterij (gemiddeld gedrag over veel woningen)
  if (cfg.batKwh > 0) {
    const cap = cfg.batKwh, P = cfg.batKw || Math.min(5, cap / 2), mode = cfg.batMode || 'nom', lim = cfg.batLimit || 2.5;
    let soc = mode === 'nom' ? (kind === 'zomer' ? 0.2 * cap : 0.05 * cap) : 0.5 * cap;
    const pr24 = S_ELN.map(x => x * 24); const lo = pct(pr24, 0.3), hi = pct(pr24, 0.7);
    const plan = mode === 'piek' ? planPiek(div, soc, { P, lim, smin: 0.05 * cap, smax: cap, etaC: 0.95, etaD: 0.95 }) : null;
    // slim handelen: de energie voor de dure uren gespreid laden in de goedkope uren (niet alles tegelijk op vol vermogen)
    let eNeed = 0, nCheap = 0;
    if (mode === 'dyn') { for (let h = 0; h < 24; h++) { if (pr24[h] >= hi) eNeed += Math.max(0, div[h]); if (pr24[h] <= lo) nCheap++; } eNeed = Math.min(eNeed / 0.95, 0.9 * cap); }
    for (let h = 0; h < 24; h++) {
      let net = div[h], ch = 0, dis = 0;
      const room = (cap - soc) / 0.95, avail = (soc - 0.05 * cap) * 0.95;
      if (mode === 'nom') { if (net < 0) ch = Math.min(-net, P, room); else dis = Math.min(net, P, Math.max(0, avail)); }
      else if (mode === 'dyn') { if (net < 0) ch = Math.min(-net, P, room); else if (pr24[h] <= lo && nCheap) ch = Math.min(P, room, eNeed / nCheap); else if (pr24[h] >= hi) dis = Math.min(net, P, Math.max(0, avail)); }
      else { if (net > plan.T) dis = Math.min(net - plan.T, P, Math.max(0, avail)); else if (net < -lim) ch = Math.min(-net - lim, P, room); else if (plan.grid && net < plan.T - 0.05) ch = Math.min(plan.T - net, P, room); else if (!plan.grid && net > 0 && (h >= 17 || h < 7)) dis = Math.min(net, P, Math.max(0, avail)); else if (net < 0 && h >= 13) ch = Math.min(-net, P, room); }
      soc += ch * 0.95 - dis / 0.95;
      parts.batterij.push(ch - dis); div[h] = net + ch - dis;
    }
  } else for (let h = 0; h < 24; h++) parts.batterij.push(0);
  return { parts, div };
}
function gridDay(cfg, kind) {
  const pr = prep(cfg);
  if (kind === 'zomer') {
    const D = dayProfile(); const g = gridProfile(cfg, pr, D, 'zomer');
    const minv = Math.min(...g.div);
    return Object.assign(g, { peakExp: -minv, peakHour: g.div.indexOf(minv), pr });
  }
  let best = null;
  for (const tm of [-7, -4, -1, 2]) {
    const D = coldDay(tm); const g = gridProfile(cfg, pr, D, 'koud');
    const pk = Math.max(...g.div);
    if (!best || pk > best.peakDiv + 1e-9) best = Object.assign(g, { peakDiv: pk, peakHour: g.div.indexOf(pk), tmean: tm, D });
  }
  const mk = tm => { const g = gridProfile(cfg, pr, coldDay(tm), 'koud'); const pk = Math.max(...g.div); return Object.assign(g, { tmean: tm, peakDiv: pk, peakHour: g.div.indexOf(pk) }); };
  best.koudste = best.tmean === -7 ? best : mk(-7);
  best.extreem = mk(-12);
  // piek op de eigen aansluiting op een koude avond (representatieve vermogens, RVO 2026)
  const sys = cfg.system, hp = pr.hp, em = pr.em, tw = cfg.tapwater;
  const qReal = Math.max(0, FCAL * pr.Pd - 600);
  let wp = 0, el = 0;
  if (sys === 'hybride') { wp = Math.min(capAir(hp * 1000, -2, 55) / (copAir(-2, 55) * praktF(sys, 55)), 2500) / 1000; }
  else if (sys !== 'cv') {
    const ground = sys === 'ae_bodem', tsHP = Math.min(em.ts, HP_TMAX);
    const cap = ground ? capGround(hp * 1000, tsHP) : capAir(hp * 1000, TE_D, tsHP);
    const qh = Math.min(qReal * shareAtTmax(em.ts), cap);
    wp = qh / ((ground ? copGround(2, tsHP) : copAir(TE_D, tsHP)) * praktF(sys, tsHP)) / 1000;
    const def = (qReal - qh) / 1000;
    el = def > 0.05 ? Math.min(pr.elemKw, Math.ceil(def / 3) * 3) : 0;
    const elOnder = (cfg.elOnder === undefined || cfg.elOnder === null || cfg.elOnder === 'tekort') ? null : +cfg.elOnder;
    if (elOnder !== null && TE_D < elOnder) el = Math.max(el, Math.min(pr.elemKw, 3));
  }
  const evKw = cfg.ev ? (+cfg.evKw || 11) : 0, slimEV = cfg.ev && cfg.evMode === 'slim';
  const airco = cfg.airco && cfg.aircoVerwarmen ? aircoHeatCap(cfg.aircoKw || 3.5, TE_D) * (em.two ? 0.5 : 1) / copAir(TE_D, 35) / 1000 : 0;   // airco beneden op vol vermogen
  // avond: apparaten 1 kW, inductie 2,5 kW en de oven 2 kW tijdens het koken (oven: aanname, gangbaar 2–3,5 kW bij opwarmen)
  const twAvond = boilerSturing(cfg) === 'comfort' ? (tw === 'eboiler' ? 2.2 : tw === 'wpboiler' ? clamp(+cfg.wpbKw || WPB_KW, 0.2, 2) : 0) : 0;   // na het douchen direct bijwarmen
  const avond = { basis: 1.0, koken: cfg.koken === 'gas' ? 0 : 2.5, oven: 2.0, wp, element: el, airco, tapwater: twAvond, auto: slimEV ? 0 : evKw };
  // slim laden gebeurt 's nachts op vol vermogen, terwijl de warmtepomp in een koude nacht ook vol draait;
  // een e-boiler op nachtstroom en het wekelijkse legionella-element van een warmtepompvat (1,5 kW om 3:00) vallen daar ook in.
  // Apparaten 's nachts 0,5 kW (aanname: koelkast, standby, ventilatie).
  const nacht = { basis: 0.5, koken: 0, oven: 0, wp, element: el, airco, tapwater: tw === 'eboiler' && boilerSturing(cfg) === 'prijs' ? 2.2 : tw === 'wpvat' && boilerSturing(cfg) === 'comfort' ? 1.5 : 0, auto: slimEV ? evKw : 0 };
  const isNacht = slimEV && sumObj(nacht) > sumObj(avond);
  const inst = isNacht ? nacht : avond;
  best.instMoment = isNacht ? 'nacht' : 'avond';
  if (cfg.batKwh > 0 && (cfg.batMode === 'piek')) inst.batterij = -Math.min(cfg.batKw || 2.5, Math.max(0, sumObj(inst) - (cfg.batLimit || 2.5)));
  inst.totaal = sumObj(inst);
  best.inst = inst; best.pr = pr;
  return best;
}

// ---------- netbelasting per uur in banden, vergeleken met een traditionele gaswoning ----------
// Referentie: dezelfde woning en hetzelfde huishouden met cv-ketel, gas koken, combiketel voor warm water, zonder auto,
// zonnepanelen en batterij: de woning waarvoor het net ooit is aangelegd. Isolatie: gemiddeld voor het bouwjaar.
function refNetCfg(cfg) { return Object.assign(baselineCfg(cfg), { panelen: 0, ev: false, batKwh: 0, slim: false, apparaten: 'vast', airco: false }); }
const NET_NUL = 0.05;   // kW: daaronder telt een uur als 'bijna nul' (netneutraal)
function netBanden(hourly, refHourly) {
  let ref = 0; for (let i = 0; i < refHourly.length; i++) if (refHourly[i] > ref) ref = refHourly[i];
  const b = { terugHoog: 0, terug: 0, nul: 0, x1: 0, x2: 0, x3: 0, xMeer: 0 };
  let boven = [0, 0, 0, 0];   // uren met afname boven 1×, 2×, 3× en 5× de referentie
  for (let i = 0; i < hourly.length; i++) {
    const v = hourly[i];
    if (v < -NET_NUL) { if (-v > ref) b.terugHoog++; else b.terug++; }
    else if (v <= NET_NUL) b.nul++;
    else if (v <= ref) b.x1++;
    else if (v <= 2 * ref) b.x2++;
    else if (v <= 3 * ref) b.x3++;
    else b.xMeer++;
    if (v > ref) boven[0]++; if (v > 2 * ref) boven[1]++; if (v > 3 * ref) boven[2]++; if (v > 5 * ref) boven[3]++;
  }
  const sorted = Float32Array.from(hourly).sort().reverse(), refSorted = Float32Array.from(refHourly).sort().reverse();
  return { ref, banden: b, boven, sorted, refSorted };
}

// ---------- zomercomfort: twee zones, per half uur, vrij zwevend (of gekoeld met de warmtepomp) ----------
function heatwaveDays() {   // hittegolf zoals juli 2019/2006: 4 aanloopdagen (niet geteld) en 10 dagen, onbewolkt
  const tx = [23, 23, 24, 24, 24, 25, 27, 29, 31, 33, 35, 34, 32, 28], tn = [13, 13, 14, 14, 13, 14, 15, 16, 17, 18, 20, 21, 19, 17];
  const days = [];
  for (let k = 0; k < tx.length; k++) {
    const te = [], pv = [];
    for (let h = 0; h < 24; h++) { te.push((tx[k] + tn[k]) / 2 + (tx[k] - tn[k]) / 2 * Math.cos(2 * Math.PI * (h - 15) / 24)); const cz = Math.max(0, Math.sin(Math.PI * (h + 0.5 - 5.2) / 17)); pv.push(0.72 * Math.pow(cz, 1.3)); }
    days.push({ te, pv, sol: 3.2, warmup: k < 4 });
  }
  return days;
}
const ZONW = { geen: 0.7, binnen: 0.45, buiten: 0.2 };   // incl. belemmering door omgeving en gordijnen
function summerSim(cfg, kind, over, opts) {
  const C = climate();
  const c = Object.assign({}, cfg, over || {});
  const pr = prep(c), dw = pr.dw, em = pr.em;
  const two = twoZone(c);
  const T = dw.T, pi = pIdx(c.period);
  const H = dw.H;
  const sB = k => two ? (ZSHARE[k] !== undefined ? ZSHARE[k] : 0.5) : 1;
  let HB = 0, HU = 0;
  for (const k of ['gevel', 'ramen', 'deur', 'binnen', 'kb']) if (H[k]) { HB += H[k] * sB(k); HU += H[k] * (1 - sB(k)); }
  const Hdak = H.dak || 0, Hfl = dw.Hvloer || 0;
  const { Afp } = coupling(c, dw.ag);
  const Hcz = two ? 2.3 * Afp + 15 : 0;          // warme lucht blijft boven: vooral geleiding door de tussenvloer
  const agB = two ? dw.ag * 0.5 : dw.ag, agU = two ? dw.ag * 0.5 : 0;
  const cspec = pi === 0 ? 40 : 60;               // Wh/(m²·K) effectieve warmtecapaciteit (houten vloeren vóór 1945)
  const CB = cspec * agB, CU = two ? cspec * 0.7 * agU : 1;
  const volB = agB * 2.6, volU = agU * 2.6;
  const Vq = dw.V.q;
  const Asol = (dw.A.ramen || 0) * dw.g.g * 0.75 * 0.9 * (ZONW[c.zonwering || 'geen'] || 0.7);   // kozijn 0,75, invalshoek 0,9
  const roofK = T.groep === 'eg' ? 0.016 : 0.030;  // zon-luchttemperatuur: geventileerde pannen (en zolder) resp. plat dak
  const persons = c.personen, eBase = huishoudStroom(persons) / 365 * 0.84;
  const gApp = 0.85 * eBase * 1000 / 24 + 40;
  const zv = c.zomerVent || 'normaal';
  const sys = c.system;
  const coolOn = !!c.koelen && (sys === 'ae_lucht' || sys === 'ae_bodem');
  const af = c.afgifte, vvOrg = !!BOUW[c.period].vloerverwarming;
  const floorB = em.floorB, floorU = em.floorU;
  const capZ = (floor, A, ag, ltConv) => floor ? 25 * A : ltConv ? 12 * ag : 0;
  let cB = coolOn ? capZ(floorB, em.AB, agB, af === 'lt') : 0, cU = coolOn && two ? capZ(floorU, em.AU, agU, af === 'lt') : 0;
  const capHP = sys === 'ae_lucht' ? 0.8 * pr.hp * 1000 : 2500;
  if (cB + cU > capHP) { const f = capHP / (cB + cU); cB *= f; cU *= f; }
  const eer = sys === 'ae_lucht' ? 3.5 : 15, TCOOL = 25;
  // airco (lucht/lucht): koelvermogen instelbaar; bij twee zones de helft beneden en de helft boven (aanname: multi-split)
  const airW = c.airco ? (c.aircoKw || 3.5) * 1000 : 0, aB = two ? airW * 0.5 : airW, aU = two ? airW * 0.5 : 0;
  const cBwp = cB, cUwp = cU; cB += aB; cU += aU;
  const fAirB = cB > 0 ? aB / cB : 0, fAirU = cU > 0 ? aU / cU : 0;
  const coolH = opts && opts.hourly ? new Float64Array(8760) : null;
  let days = [];
  if (kind === 'hittegolf') days = heatwaveDays();
  else {
    const off = kind === 'warm' ? 1.5 : 0;
    for (let d = 115; d < 273; d++) { const te = [], pv = []; for (let h = 0; h < 24; h++) { te.push(C.te[d * 24 + h] + off); pv.push(C.pv[d * 24 + h]); } days.push({ te, pv, sol: C.solDay[d] * (kind === 'warm' ? 1.08 : 1), warmup: d < 121, day: d }); }
  }
  let TB = 21, TU = 21;
  const out = { tb: [], tu: [], te: [], dayMax: [], hB25: 0, hB27: 0, hU25: 0, hU27: 0, maxB: -99, maxU: -99, nachtenU26: 0, coolKWh: 0, coolEl: 0, hours: 0, two, coolCap: cB + cU, coolCapWP: cBwp + cUwp, coolCapAir: airW };
  for (const D of days) {
    const pvSum = D.pv.reduce((a, b) => a + b, 0) || 1;
    let nightSum = 0, nightN = 0, dmB = -99, dmU = -99, dmE = -99;
    for (let h = 0; h < 24; h++) {
      const te = D.te[h];
      const Ivert = D.sol * 1000 * D.pv[h] / pvSum;
      const Iroof = D.pv[h] / 0.8 * 1000;
      const Tsa = te + roofK * Iroof;
      const night = h >= 23 || h < 7;
      const gPers = persons * 70 * (night ? 1 : 0.6);
      const gB = two ? (night ? 0.4 * gApp : gApp * 0.85 + gPers) : gApp + gPers;
      const gU = two ? (night ? gPers + 0.6 * gApp : 0.15 * gApp) : 0;
      for (let sub = 0; sub < 2; sub++) {
        const open = (Tz, nightAch, dayAch) => {
          if (zv === 'dicht') return 0;
          if (zv === 'slim') return te < Tz - 0.5 && Tz > 20.5 ? (night ? nightAch * 1.8 : dayAch * 1.5) : 0;
          // normaal: overdag ramen open bij mooi weer (ook als het buiten warmer is, tot ca. 28 °C), 's nachts op een kier
          if (night) return te < Tz - 0.5 && Tz > 20.5 ? nightAch : 0;
          return te > 15 && te < 28 ? dayAch : 0;
        };
        const aB = two ? open(TB, 0.4, 1.0) : open(TB, 0.8, 1.0), aU = two ? open(TU, 1.5, 0.8) : 0;
        const qInfl = 3.6 * dw.AL * Math.sqrt(dw.Cs * Math.abs(TB - te) + dw.Cw * 9);
        const fB = two ? 0.55 : 1;
        const HvB = RHOC * ((Vq + qInfl) * fB + aB * volB), HvU = two ? RHOC * ((Vq + qInfl) * (1 - fB) + aU * volU) : 0;
        const solB = Asol * Ivert * fB, solU = two ? Asol * Ivert * (1 - fB) : 0;
        const roofQ = Hdak * (Tsa - (two ? TU : TB));
        const flQ = Hfl * ((0.4 * te + 7.5 + 3) - TB);
        let qB = (HB + HvB) * (te - TB) + flQ + solB + gB + (two ? Hcz * (TU - TB) : roofQ);
        let qU = two ? (HU + HvU) * (te - TU) + roofQ + solU + gU + Hcz * (TB - TU) : 0;
        const eerA = eerAirco(te), TC = airW > 0 ? TCOOL_AIRCO : TCOOL;
        let eCool = 0;
        if (cB > 0) { const want = (TB + qB / CB * 0.5 - TC) * CB / 0.5; if (want > 0) { const k = Math.min(cB, want); qB -= k; out.coolKWh += k / 2000; eCool += k / 2000 * (fAirB / eerA + (1 - fAirB) / eer); } }
        if (cU > 0) { const want = (TU + qU / CU * 0.5 - TC) * CU / 0.5; if (want > 0) { const k = Math.min(cU, want); qU -= k; out.coolKWh += k / 2000; eCool += k / 2000 * (fAirU / eerA + (1 - fAirU) / eer); } }
        out.coolEl += eCool;
        if (coolH && D.day !== undefined) coolH[D.day * 24 + h] += eCool;
        TB += qB / CB * 0.5;
        if (two) TU += qU / CU * 0.5;
      }
      const Ts = two ? TU : TB;
      if (D.warmup) continue;
      out.tb.push(TB); out.tu.push(Ts); out.te.push(te); out.hours++; out.sumU = (out.sumU || 0) + Ts;
      if (TB > 25) out.hB25++; if (TB > 27) out.hB27++;
      if (Ts > 25) out.hU25++; if (Ts > 27) out.hU27++;
      if (TB > out.maxB) out.maxB = TB; if (Ts > out.maxU) out.maxU = Ts;
      if (TB > dmB) dmB = TB; if (Ts > dmU) dmU = Ts; if (te > dmE) dmE = te;
      if (night) { nightSum += Ts; nightN++; }
    }
    if (D.warmup) continue;
    out.dayMax.push([dmE, dmB, dmU]);
    if (nightN && nightSum / nightN > 26) out.nachtenU26++;
  }
  out.coolH = coolH;
  return out;
}
function heatRisk(n, hw) {   // n: normale zomer, hw: hittegolf
  const sc = Math.max(n.hU25 / 350, (hw.maxU - 27) / 6, hw.nachtenU26 / 6);
  return { score: sc, klasse: sc < 0.5 ? 'laag' : sc < 1 ? 'verhoogd' : 'hoog' };
}

// ---------- route naar aardgasvrij ----------
const STAPPEN = [
  { id: 'kieren', naam: 'Kieren dichten', kort: 'kieren dichten', apply: c => c.qv10 > 0.8 ? { qv10: Math.max(0.6, c.qv10 * 0.65) } : null },
  { id: 'dak', naam: 'Dak isoleren (Rc 4)', kort: 'dak isoleren', apply: (c, t) => (t.groep === 'eg' || c.positie === 'boven' || c.positie === 'beide') && c.rcDak < 2.5 ? { rcDak: 4.0 } : null },
  { id: 'gevel', naam: 'Spouwmuur isoleren (Rc 1,7)', kort: 'spouwmuur isoleren', apply: (c, t, b) => c.rcGevel < 1.3 && !b.massief ? { rcGevel: 1.7 } : null },
  { id: 'gevelm', naam: 'Gevel binnenzijde isoleren (Rc 2,5)', kort: 'gevel aan de binnenkant isoleren', apply: (c, t, b) => c.rcGevel < 1.3 && b.massief ? { rcGevel: 2.5 } : null },
  { id: 'vloer', naam: 'Vloer isoleren (Rc 3,5)', kort: 'vloer isoleren', apply: (c, t) => (t.groep === 'eg' || c.positie === 'onder' || c.positie === 'beide') && c.rcVloer < 2.0 ? { rcVloer: 3.5 } : null },
  { id: 'glas', naam: 'HR++ glas', kort: 'HR++ glas', apply: c => c.uRaam > 2.0 ? { uRaam: 1.8 } : null },
  { id: 'vent', naam: 'CO₂-gestuurde afzuiging', kort: 'CO₂-gestuurde afzuiging', apply: c => c.vent === 'C' ? { vent: 'C4' } : null },
  { id: 'wtw', naam: 'Balansventilatie met WTW', kort: 'wtw-ventilatie', apply: c => c.vent !== 'D' ? { vent: 'D' } : null },
  { id: 'diep', naam: 'Triple glas en isolatie naar streefwaarden', kort: 'isoleren naar de streefwaarden', apply: (c, t) => c.uRaam > 1.2 || c.rcGevel < 3.5 ? Object.assign({ uRaam: 1.0, rcGevel: Math.max(c.rcGevel, 3.5), qv10: Math.min(c.qv10, 0.4), deurGeisoleerd: true }, t.groep === 'eg' ? { rcDak: Math.max(c.rcDak, 6), rcVloer: Math.max(c.rcVloer, 3.5) } : {}) : null }
];
function standaardWaarde(cfg, dw) {
  const vf = dw.Als / dw.ag, oud = cfg.period === 'tot1945', eg = TYPES[cfg.type].groep === 'eg';
  if (eg) return oud ? 60 + 105 * Math.max(0, vf - 1) : 43 + 40 * Math.max(0, vf - 1);
  return oud ? 95 + 70 * Math.max(0, vf - 1) : 45 + 45 * Math.max(0, vf - 1);
}
const TMP8 = new Float64Array(8);
function theoHeat(cfg) {   // netto warmtebehoefte onder genormeerde omstandigheden (20 °C, geen gedragscorrectie)
  const C = climate();
  const dw = dwelling(cfg);
  const gInt = 2.6 * dw.ag + 120;
  const A_sol = (dw.A.ramen || 0) * dw.g.g * 0.75 * 0.65;
  let q = 0;
  for (let d = 0; d < 365; d++) {
    const g = gInt + A_sol * C.solDay[d] * 1000 / 24, w = C.Wd[d];
    for (let h = 1; h < 24; h += 3) { const i = d * 24 + h; q += 3 * Math.max(0, lossArr(dw, 20, C.te[i], w, TMP8) - g); }
  }
  return q / 1000;
}
const TH_CACHE = {};
function ntaEstimate(cfg) {
  const P = RVO[cfg.type][cfg.period];
  const th = theoHeat(cfg) / (cfg.ag || P.ag);
  if (P.wb) {
    const key = cfg.type + '|' + cfg.period + '|' + (cfg.ag || P.ag).toFixed(1) + '|' + cfg.positie;
    if (!(key in TH_CACHE)) TH_CACHE[key] = theoHeat(rvoCfg(cfg.type, cfg.period, { ag: cfg.ag, positie: cfg.positie })) / (cfg.ag || P.ag);
    return P.wb * th / TH_CACHE[key];
  }
  return th;
}
function route(cfg) {
  const T = TYPES[cfg.type], B = BOUW[cfg.period];
  const steps = [];
  let c = Object.assign({}, cfg);
  const evalc = (cc, naam, id, kort) => {
    const pr = prep(cc);
    const R = simulate(Object.assign({}, cc, { system: 'cv', tapwater: 'combi', koken: 'gas', panelen: 0, ev: false, batKwh: 0 }), { stride: 3 });
    const nta = ntaEstimate(cc), std = standaardWaarde(cc, pr.dw);
    return { id, naam, kort: kort || naam.toLowerCase(), Pd: pr.Pd, ts: pr.em.ts, tsB: pr.em.tsB, tuB: pr.em.tuB, gas: R.gasTot, gasSH: R.gasSH, nta, std, cfg: Object.assign({}, cc) };
  };
  steps.push(evalc(c, 'Huidige keuzes', 'start'));
  const tryStep = st => {
    const last = steps[steps.length - 1];
    const ch = st.apply(c, T, B);
    if (!ch) return;
    const c2 = Object.assign({}, c, ch);
    const e = evalc(c2, st.naam, st.id, st.kort);
    if (e.gas > last.gas * 0.98 && e.Pd > last.Pd * 0.98) return;
    c = c2; steps.push(e);
  };
  for (const st of STAPPEN.filter(x => ['kieren', 'dak', 'gevel', 'gevelm', 'vloer', 'glas'].includes(x.id))) tryStep(st);
  let last = steps[steps.length - 1];
  if (last.ts > 55 && (c.afgifte === 'bestaand' || c.afgifte === 'modern')) {
    c = Object.assign({}, c, { afgifte: 'groter' });
    last = evalc(c, 'Extra of grotere radiatoren (+50%)', 'afgifte', 'extra radiatoren'); steps.push(last);
  }
  if (last.ts > 55 && c.afgifte === 'groter') { c = Object.assign({}, c, { afgifte: 'lt' }); last = evalc(c, 'LT-radiatoren of convectoren', 'afgifte2', 'LT-radiatoren'); steps.push(last); }
  for (const st of STAPPEN.filter(x => ['vent', 'wtw', 'diep'].includes(x.id))) { const l = steps[steps.length - 1]; if (l.nta <= l.std) break; tryStep(st); }
  return steps;
}

// ---------- configuraties ----------
function baselineCfg(cfg) {
  const keep = ['ag', 'positie', 'personen', 'gedrag', 'tset', 'tslaap', 'panelen', 'pvRichting', 'ev', 'evKm', 'evKw', 'evMode', 'slim', 'douchewtw', 'zonwering', 'zomerVent', 'vaatwasser', 'wasmachine', 'droger', 'apparaten', 'profiel'];
  const o = {}; for (const k of keep) o[k] = cfg[k];
  return defaultCfg(cfg.type, cfg.period, Object.assign(o, { system: 'cv', tapwater: 'combi', koken: 'gas', afgifte: 'bestaand', hpKw: 0, batKwh: 0, koelen: false }));
}
function defaultCfg(type, period, over) {
  const P = RVO[type][period], B = BOUW[period], V = VOORRAAD[TYPES[type].groep][period];
  let dak = V.dak, u = V.u;
  if ((type === 'vrijstaand' || type === 'twee1kap') && pIdx(period) <= 1) { dak = 2.0; u = 2.4; }
  const c = {
    type, period, ag: P.ag, positie: 'midden',
    rcGevel: V.gevel, rcDak: dak, rcVloer: V.vloer, uRaam: u, qv10: B.qv10, vent: P.vent, deurGeisoleerd: false,
    system: period === '2021+' ? 'ae_lucht' : 'cv', hpKw: 0, afgifte: 'bestaand', tapwater: period === '2021+' ? 'wpvat' : 'combi', koken: pIdx(period) >= 6 ? 'inductie' : 'gas', douchewtw: false,
    personen: TYPES[type].groep === 'eg' ? 3 : 2, gedrag: 'normaal', tset: 20, tslaap: TSLAAP0,
    panelen: 0, pvRichting: 'zuid', ev: false, evKm: 12000, evKw: 11, evMode: 'direct', slim: false, hybSwitch: 0,
    boilerSturing: 'comfort', boilerTijd: 10, wpbKw: WPB_KW,
    vaatwasser: true, wasmachine: 'normaal', droger: 'warmtepomp', apparaten: 'vast', profiel: 'gemiddeld',
    elementKw: 'auto', elOnder: 'tekort',
    batKwh: 0, batKw: 5, batMode: 'nom', batLimit: 2.5, batPrijs: 700,
    zonwering: 'geen', zomerVent: 'normaal', koelen: false, airco: false, aircoKw: 3.5, aircoVerwarmen: false
  };
  return Object.assign(c, over || {});
}
// configuratie met de Rc-waarden zoals in de RVO-voorbeeldwoning (voor vergelijking met de NTA-warmtebehoefte)
function rvoCfg(type, period, over) {
  const P = RVO[type][period];
  return defaultCfg(type, period, Object.assign({ rcGevel: P.rcGevel, rcDak: P.rcDak, rcVloer: P.rcVloer, uRaam: P.uRaam, vent: P.vent }, over || {}));
}

// ---------- bandbreedte ----------
// Weerjaar: koud zoals 2010 (≈ 1,5 °C kouder), zacht zoals 2024 (≈ 1,2 °C warmer). Gedrag en bouwkundige onzekerheid
// als relatieve spreiding (1 sigma): ruimteverwarming ±20% (gedrag) en ±15% (werkelijke Rc/kieren), tapwater ±25%, huishoudstroom ±25%.
const UNC = { beh: 0.20, mod: 0.15, dhw: 0.25, el: 0.25 };
function uncertainty(cfg, R, scen, tar) {
  const cold = simulate(cfg, { dT: -1.5, stride: 2 }), warm = simulate(cfg, { dT: 1.2, stride: 2 });
  const sh = Math.sqrt(UNC.beh * UNC.beh + UNC.mod * UNC.mod);
  const gasSpread = Math.sqrt(Math.pow(R.gasSH * sh, 2) + Math.pow(R.gasDHW * UNC.dhw, 2));
  const heatEl = R.eHP + R.eBackup, dhwEl = R.eDHW, hhEl = R.eBase + R.eKook + R.eApp;
  const elSpread = Math.sqrt(Math.pow(heatEl * sh, 2) + Math.pow(dhwEl * UNC.dhw, 2) + Math.pow(hhEl * UNC.el, 2));
  const K = costs(cfg, R, scen, tar), Kc = costs(cfg, cold, scen, tar), Kw = costs(cfg, warm, scen, tar);
  const pVast = scen.elVast || 0.3, gVast = scen.gasVast || 1.5;
  const billSpread = Math.sqrt(Math.pow(gasSpread * gVast, 2) + Math.pow(elSpread * pVast, 2));
  const lo = cfg2 => prep(Object.assign({}, cfg, { hScale: cfg2 }));
  const pLo = lo(0.85), pHi = lo(1.15);
  const gLo = gridDay(Object.assign({}, cfg, { hScale: 0.85 }), 'koud'), gHi = gridDay(Object.assign({}, cfg, { hScale: 1.15 }), 'koud');
  const gMid = gridDay(cfg, 'koud');
  return {
    gas: { mid: R.gasTot, lo: Math.max(0, R.gasTot - gasSpread), hi: R.gasTot + gasSpread, cold: cold.gasTot, warm: warm.gasTot },
    el: { mid: R.eTot, lo: R.eTot - elSpread, hi: R.eTot + elSpread, cold: cold.eTot, warm: warm.eTot },
    bill: { mid: K.vast.totaal, lo: K.vast.totaal - billSpread, hi: K.vast.totaal + billSpread, cold: Kc.vast.totaal, warm: Kw.vast.totaal },
    Pd: { mid: R.pr.Pd, lo: pLo.Pd, hi: pHi.Pd },
    ts: { mid: R.pr.em.ts, lo: pLo.em.ts, hi: pHi.em.ts },
    peak: { mid: gMid.peakDiv, lo: gLo.peakDiv * 0.9, hi: gHi.peakDiv * 1.1, extreem: gMid.extreem.peakDiv },
    inst: { mid: gMid.inst.totaal, lo: gLo.inst.totaal, hi: gHi.inst.totaal },
    hpEl: { mid: heatEl, cold: cold.eHP + cold.eBackup, warm: warm.eHP + warm.eBackup }
  };
}

// ---------- validatie tegen praktijkbronnen ----------
// CBS-profielen aardgaswoningen: 'oud' = bouwjaar tot 1992, 'nieuw' = 1992 of later; klein = tot 100 m², middelgroot 100–150 m², groot > 150 m².
// Temperatuurgecorrigeerde levering 2022 (na de energiecrisis) en 2021 (daarvoor). Weging bouwperiodes naar woningvoorraad (indicatief).
const W_OUD_EG = [['tot1945', 0.15], ['1946-1964', 0.2], ['1965-1974', 0.3], ['1975-1991', 0.35]];
const W_OUD_MG = [['tot1945', 0.15], ['1946-1964', 0.25], ['1965-1974', 0.35], ['1975-1991', 0.25]];
const W_NIEUW = [['1992-2005', 0.5], ['2006-2014', 0.4], ['2015-2020', 0.1]];
const RIJ = [['tussen', 0.5], ['hoek', 0.25], ['twee1kap', 0.25]], APP = [['portiek', 0.45], ['galerij', 0.4], ['maisonnette', 0.15]];
const POS_MIX = [['onder', 0.3], ['midden', 0.4], ['boven', 0.3]];
const CBS_PROFIELEN = [
  { naam: 'Oud klein appartement, 1 bewoner', kort: 'App. oud, 1 p.', cbs: 730, cbs21: 840, p: 1, typen: APP, per: W_OUD_MG, ag: 62 },
  { naam: 'Nieuw klein appartement, 1 bewoner', kort: 'App. nieuw, 1 p.', cbs: 570, cbs21: 640, p: 1, typen: APP, per: W_NIEUW, ag: 68 },
  { naam: 'Oud klein appartement, 2+ bewoners', kort: 'App. oud, 2+', cbs: 910, cbs21: 1040, p: 2.7, typen: APP, per: W_OUD_MG, ag: 72 },
  { naam: 'Oude kleine rijwoning, 1 bewoner', kort: 'Rij klein oud, 1 p.', cbs: 920, cbs21: 1090, p: 1, typen: RIJ, per: W_OUD_EG, ag: 88 },
  { naam: 'Oude kleine rijwoning, 2+ bewoners', kort: 'Rij klein oud, 2+', cbs: 1080, cbs21: 1260, p: 2.7, typen: RIJ, per: W_OUD_EG, ag: 90 },
  { naam: 'Oude middelgrote rijwoning, 1 bewoner', kort: 'Rij middel oud, 1 p.', cbs: 1100, cbs21: 1300, p: 1, typen: RIJ, per: W_OUD_EG, ag: 118 },
  { naam: 'Oude middelgrote rijwoning, 2+ bewoners', kort: 'Rij middel oud, 2+', cbs: 1220, cbs21: 1430, p: 2.7, typen: RIJ, per: W_OUD_EG, ag: 120 },
  { naam: 'Nieuwe middelgrote rijwoning, 2+ bewoners', kort: 'Rij middel nieuw, 2+', cbs: 970, cbs21: 1120, p: 2.7, typen: RIJ, per: W_NIEUW, ag: 122 },
  { naam: 'Oude grote rijwoning, 2+ bewoners', kort: 'Rij groot oud, 2+', cbs: 1710, cbs21: 2020, p: 2.7, typen: RIJ, per: W_OUD_EG, ag: 172 },
  { naam: 'Oude grote vrijstaande woning, 2+ bewoners', kort: 'Vrijstaand groot oud, 2+', cbs: 2120, cbs21: 2500, p: 2.7, typen: [['vrijstaand', 1]], per: W_OUD_EG, ag: 185 }
];
const MC_MAATREGELEN = [   // Milieu Centraal-kentallen besparing (m³ gas per jaar), via gemeentelijke publicaties
  { naam: 'Dakisolatie', id: 'dak', mc: { tussen: 400, hoek: 420, twee1kap: 420, vrijstaand: 700 } },
  { naam: 'Spouwmuurisolatie', id: 'gevel', mc: { tussen: 180, hoek: 400, twee1kap: 400, vrijstaand: 600 } },
  { naam: 'Vloerisolatie', id: 'vloer', mc: { tussen: 250, hoek: 260, twee1kap: 330, vrijstaand: 500 } }
];
function validation() {
  const out = { cbs: [], nta: [], mc: [], hybride: null };
  for (const pf of CBS_PROFIELEN) {
    let sw = 0, sum = 0, mn = 1e9, mx = 0;
    for (const [t, wt] of pf.typen) for (const [p, wp] of pf.per) {
      if (!RVO[t] || !RVO[t][p]) continue;
      const pos = TYPES[t].groep === 'mg' ? POS_MIX : [['midden', 1]];
      let gm = 0;
      for (const [ps, wpos] of pos) gm += wpos * simulate(defaultCfg(t, p, { personen: pf.p, ag: pf.ag, positie: ps, system: 'cv', tapwater: 'combi', koken: 'gas', afgifte: 'bestaand' }), { stride: 6 }).gasTot;
      sum += wt * wp * gm; sw += wt * wp; mn = Math.min(mn, gm); mx = Math.max(mx, gm);
    }
    out.cbs.push({ naam: pf.naam, kort: pf.kort, cbs: pf.cbs, cbs21: pf.cbs21 || null, model: sum / sw, min: mn, max: mx });
  }
  for (const t of TYPE_KEYS) for (const p of PERIODS) { const P = RVO[t][p]; if (!P.wb || (p === 'tot1945' && RVO[t]['1946-1964'].wb === P.wb)) continue; const c = rvoCfg(t, p); out.nta.push({ t, p, rvo: P.wb, model: theoHeat(c) / c.ag }); }
  // maatregelen: van ongeïsoleerd (1965-1974, zoals gebouwd) naar geïsoleerd, met cv-ketel en 2,6 bewoners
  for (const ms of MC_MAATREGELEN) {
    const row = { naam: ms.naam, items: [] };
    for (const t of ['tussen', 'hoek', 'twee1kap', 'vrijstaand']) {
      const B = BOUW['1965-1974'];
      const base = defaultCfg(t, '1965-1974', { personen: 2.7, rcGevel: B.org.gevel, rcDak: B.org.dak, rcVloer: B.org.vloer });
      const ch = ms.id === 'dak' ? { rcDak: 3.5 } : ms.id === 'gevel' ? { rcGevel: 1.7 } : { rcVloer: 3.5 };
      const g0 = simulate(base, { stride: 3 }).gasTot, g1 = simulate(Object.assign({}, base, ch), { stride: 3 }).gasTot;
      row.items.push({ t, mc: ms.mc[t], model: g0 - g1 });
    }
    out.mc.push(row);
  }
  // hybride warmtepomp: gemiddelde over eengezinswoningen 1946-1991
  let gasSH0 = 0, gasSH1 = 0, dGas = 0, dEl = 0, spfQ = 0, spfE = 0, n = 0;
  for (const t of ['tussen', 'hoek', 'twee1kap', 'vrijstaand']) for (const p of ['1946-1964', '1965-1974', '1975-1991']) {
    const c0 = defaultCfg(t, p, { personen: 2.7 }), c1 = Object.assign({}, c0, { system: 'hybride', hybSwitch: 0 });
    const r0 = simulate(c0, { stride: 3 }), r1 = simulate(c1, { stride: 3 });
    gasSH0 += r0.gasSH; gasSH1 += r1.gasSH; dGas += r0.gasTot - r1.gasTot; dEl += r1.eTot - r0.eTot; spfQ += r1.qHP; spfE += r1.eHP; n++;
  }
  out.hybride = { reductieSH: 1 - gasSH1 / gasSH0, kwhPerM3: dEl / dGas, spf: spfQ / spfE, besparing: dGas / n };
  return out;
}

const MODEL_VERSIE = '2.4.1';   // zie WIJZIGINGEN.md
const API = { MODEL_VERSIE, LK, lossArr, VOORRAAD, gFromU, FCAL, TYPES, TYPE_KEYS, PERIODS, PERIOD_LABEL, RVO, BOUW, GLAS, VENT, AFGIFTE, PRIJS, TAR, STAPPEN, GAS_LHV, GAS_HHV, TI_D, TE_D, UNC,
  climate, dwelling, designLoss, designZones, zoneLoss, coupling, lossParts, emission, stooklijn, copAir, copGround, capAir, capGround, adviceKw, prep, simulate, costs, gridDay, gridProfile, coldDay, dayProfile,
  panelenVoorZonTapwater, zonTapwaterCurve, kruising, DHW_SEIZ, INST_GEM, tapSchedule, boilerVat, boilerSturing, BOILER_STURING, boilerTijd, WPB_KW, PV_RICHTING, pvRichting, restJaar, REST_VORM, REST_M, dagType, PRAKT, praktF, P_DHW,
  appSchedule, appKWhYear, restStroom, appStdKWh, APPL, kookElKWh, kalender, PROFIELEN, PROFIEL_KEYS, profielVan, SCHOOLVAK, FEESTDAG,
  eerAirco, aircoHeatCap, aircoHeat, AIRCO_DEEL,
  evSchedule, evYearKWh, refNetCfg, netBanden, NET_NUL, EV_KWH_KM, EV_THUIS, EV_DREMPEL, P_EV_DIV, P_EV_SLIM_DIV,
  summerSim, heatwaveDays, heatRisk, ZONW, route, defaultCfg, baselineCfg, rvoCfg, standaardWaarde, theoHeat, ntaEstimate, sumObj, huishoudStroom, dhwDemand, glasFromU, clamp, HP_TMAX, HP_SIZES, shareAtTmax,
  uncertainty, validation, CBS_PROFIELEN, MC_MAATREGELEN, twoZone, pct, TUNE, designParts, TSLAAP0, FLOOR_TSMAX, HP_TMAX_HYB: 55 };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.GasModel = API;
})(this);
