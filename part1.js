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

