/*
 * Harptos – výpočty kalendáře, času, Selûne a počasí.
 * Čisté funkce bez DOM, aby šly testovat v Node (test.js).
 *
 * Kánon (FR): 12 měsíců po 30 dnech, 5 svátků mimo měsíce i desetidení,
 * Shieldmeet po Midsummeru v letech dělitelných čtyřmi.
 * Klima, délka dne a generátor počasí jsou odhad, ne kánon.
 */
(function (root) {
  'use strict';

  const MONTHS = ['Hammer', 'Alturiak', 'Ches', 'Tarsakh', 'Mirtul', 'Kythorn',
    'Flamerule', 'Eleasis', 'Eleint', 'Marpenoth', 'Uktar', 'Nightal'];
  // svátek následuje po měsíci s daným indexem
  const FESTIVAL_AFTER = { 0: 'Midwinter', 3: 'Greengrass', 6: 'Midsummer', 8: 'Highharvestide', 10: 'Feast of the Moon' };

  // Pojmenované roky (Roll of Years) – ověřeno v databázi (SKT).
  const YEAR_NAMES = {
    1485: "Year of the Iron Dwarf's Vengeance",
    1486: 'Year of the Nether Mountain Scrolls',
    1487: 'Year of the Rune Lords Triumphant',
    1488: 'Year of Dwarvenkind Reborn',
    1489: 'Year of the Warrior Princess',
    1490: "Year of the Star Walker's Return",
    1491: 'Year of the Scarlet Witch',
    1492: 'Year of Three Ships Sailing',
    1493: 'Year of the Purple Dragons',
  };

  const DAY_MIN = 1440;

  function isLeap(y) { return y % 4 === 0; }
  function yearLength(y) { return isLeap(y) ? 366 : 365; }
  // počet dní před 1. dnem roku y (roky 1 … y-1)
  function daysBeforeYear(y) { const n = y - 1; return n * 365 + Math.floor(n / 4); }

  // Úseky roku v pořadí: měsíce a svátky.
  function segments(y) {
    const s = [];
    for (let m = 0; m < 12; m++) {
      s.push({ type: 'month', month: m, name: MONTHS[m], days: 30 });
      if (FESTIVAL_AFTER[m] !== undefined) {
        s.push({ type: 'festival', name: FESTIVAL_AFTER[m], days: 1 });
        if (m === 6 && isLeap(y)) s.push({ type: 'festival', name: 'Shieldmeet', days: 1, leap: true });
      }
    }
    let doy = 1;
    for (const seg of s) { seg.startDoy = doy; doy += seg.days; }
    return s;
  }

  const segCache = {};
  function segs(y) { return segCache[y] || (segCache[y] = segments(y)); }

  // adn = absolutní číslo dne (0 = 1. Hammer roku 1 DR)
  function adnFromDoy(y, doy) { return daysBeforeYear(y) + doy - 1; }

  function adnFromDate(y, segIndex, day) {
    const seg = segs(y)[segIndex];
    return adnFromDoy(y, seg.startDoy + (seg.type === 'month' ? day - 1 : 0));
  }

  function adnFromMonthDay(y, monthName, day) {
    const i = segs(y).findIndex(s => s.name === monthName);
    if (i < 0) throw new Error('Neznámý měsíc nebo svátek: ' + monthName);
    return adnFromDate(y, i, day);
  }

  function dateFromAdn(adn) {
    let y = Math.floor(adn / 365.25) + 1;
    while (daysBeforeYear(y) > adn) y--;
    while (daysBeforeYear(y + 1) <= adn) y++;
    const doy = adn - daysBeforeYear(y) + 1;
    const list = segs(y);
    let segIndex = list.length - 1;
    for (let i = 0; i < list.length; i++) {
      if (doy < list[i].startDoy + list[i].days) { segIndex = i; break; }
    }
    const seg = list[segIndex];
    const d = { adn, year: y, doy, segIndex, type: seg.type, name: seg.name };
    if (seg.type === 'month') {
      d.month = seg.month;
      d.day = doy - seg.startDoy + 1;
      d.tenday = Math.floor((d.day - 1) / 10) + 1;
      d.dayOfTenday = ((d.day - 1) % 10) + 1;
    }
    return d;
  }

  function festivalDoy(y, name) { const s = segs(y).find(x => x.name === name); return s ? s.startDoy : null; }

  // Roční období podle svátků (léto od Midsummer do Highharvestide – rozhodnutí DM; ostatní hranice návrh).
  function season(adn) {
    const d = dateFromAdn(adn);
    const gg = festivalDoy(d.year, 'Greengrass'), ms = festivalDoy(d.year, 'Midsummer');
    const hh = festivalDoy(d.year, 'Highharvestide'), fm = festivalDoy(d.year, 'Feast of the Moon');
    if (d.doy >= fm || d.doy < gg) return 'Zima';
    if (d.doy < ms) return 'Jaro';
    if (d.doy < hh) return 'Léto';
    return 'Podzim';
  }

  function formatDate(d, withYear = true) {
    const y = withYear ? ` ${d.year} DR` : '';
    return d.type === 'month' ? `${d.day}. ${d.name}${y}` : `${d.name}${y}`;
  }
  function tendayLabel(d) {
    return d.type === 'month' ? `${d.tenday}. desetidení, ${d.dayOfTenday}. den` : 'svátek mimo měsíce';
  }

  function pad(n) { return String(n).padStart(2, '0'); }
  function formatTime(minOfDay) { const m = Math.round(minOfDay); return `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`; }

  // ---------- Slunce (odhad pro Severní Mečové pobřeží) ----------
  // Nejdelší den kolem 20. Kythornu (doy 172); 16,25 h v létě, 7,75 h v zimě.
  function dayLengthHours(adn) {
    const d = dateFromAdn(adn);
    const yl = yearLength(d.year);
    return 12 + 4.25 * Math.cos(2 * Math.PI * (d.doy - 172) / yl);
  }
  function sunTimes(adn) {
    const L = dayLengthHours(adn);
    return { sunrise: Math.round((12 - L / 2) * 60), sunset: Math.round((12 + L / 2) * 60), length: L };
  }

  // ---------- Selûne ----------
  // Synodický cyklus ~30 dní 10,5 h (starší oficiální lore). Výchozí bod se kalibruje.
  const SYNODIC = 30.4375;
  const PHASES = [
    { name: 'úplněk', icon: '🌕' }, { name: 'ubývající měsíc', icon: '🌖' },
    { name: 'poslední čtvrť', icon: '🌗' }, { name: 'ubývající srpek', icon: '🌘' },
    { name: 'nov', icon: '🌑' }, { name: 'dorůstající srpek', icon: '🌒' },
    { name: 'první čtvrť', icon: '🌓' }, { name: 'dorůstající měsíc', icon: '🌔' },
  ];
  function mod(a, n) { return ((a % n) + n) % n; }
  // anchorFull = absolutní den (s desetinnou částí) úplňku
  function moon(dayFloat, anchorFull) {
    const f = mod((dayFloat - anchorFull) / SYNODIC, 1); // 0 = úplněk, 0,5 = nov
    const p = PHASES[Math.round(f * 8) % 8];
    return {
      fraction: f, name: p.name, icon: p.icon,
      daysToFull: mod(1 - f, 1) * SYNODIC,
      daysToNew: mod(0.5 - f, 1) * SYNODIC,
    };
  }

  // ---------- Počasí ----------
  const REGIONS = {
    pobrezi: { name: 'Pobřeží (Luskan)', tMin: -3, tMax: 16, wet: 0.07, wind: 0.06, fog: 0.35, daySwing: 3 },
    neverwinter: { name: 'Neverwinter', tMin: 0, tMax: 18, wet: 0.05, wind: 0.05, fog: 0.3, daySwing: 3.5 },
    vnitrozemi: { name: 'Vnitrozemí a kopce (Phandalin)', tMin: -7, tMax: 20, wet: 0, wind: 0, fog: 0.15, daySwing: 5 },
    sever: { name: 'Sever a hory (Mirabar)', tMin: -13, tMax: 14, wet: -0.03, wind: 0.08, fog: 0.1, daySwing: 5 },
    podzemi: { name: 'Pod zemí', underground: true },
  };

  const SKY = {
    jasno: { label: 'jasno', icon: '☀️' },
    polojasno: { label: 'polojasno', icon: '⛅' },
    zatazeno: { label: 'zataženo', icon: '☁️' },
    mlha: { label: 'mlha', icon: '🌫️' },
    prehanky: { label: 'přeháňky, mrholení', icon: '🌦️' },
    dest: { label: 'déšť', icon: '🌧️' },
    dest_snih: { label: 'déšť se sněhem', icon: '🌨️' },
    silny_dest: { label: 'silný déšť', icon: '🌧️', heavy: true },
    bourka: { label: 'bouřka', icon: '⛈️', heavy: true },
    snezeni_slabe: { label: 'slabé sněžení', icon: '🌨️' },
    snezeni: { label: 'sněžení', icon: '🌨️' },
    huste_snezeni: { label: 'husté sněžení', icon: '❄️', heavy: true },
    vanice: { label: 'vánice', icon: '❄️', heavy: true },
  };
  const WIND = {
    bezvetri: { label: 'bezvětří' },
    slaby: { label: 'slabý vítr' },
    mirny: { label: 'mírný vítr' },
    silny: { label: 'silný vítr', strong: true },
    vichrice: { label: 'vichřice', strong: true },
  };

  function rand(i, seed) {
    let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(seed + 0x632be5ab, 0xc2b2ae35);
    h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function noise(x, seed) {
    const i = Math.floor(x), f = x - i, t = f * f * (3 - 2 * f);
    const a = rand(i, seed), b = rand(i + 1, seed);
    return a + (b - a) * t;
  }
  function clamp(v, lo = 0, hi = 1) { return Math.max(lo, Math.min(hi, v)); }

  // Počasí dne: fronty jsou společné pro celý Sever (cesta mezi kraji nepřeskakuje),
  // kraj mění teplotu, vlhkost, vítr a mlhy.
  function weather(adn, regionKey, seed = 1, override = null) {
    const r = REGIONS[regionKey] || REGIONS.vnitrozemi;
    if (r.underground) return { underground: true, region: r.name };
    const d = dateFromAdn(adn);
    const yl = yearLength(d.year);
    const seasonal = (r.tMin + r.tMax) / 2 + (r.tMax - r.tMin) / 2 * Math.cos(2 * Math.PI * (d.doy - 202) / yl);
    const tNoise = (noise(adn / 4, seed + 11) * 0.7 + noise(adn / 1.5, seed + 12) * 0.3 - 0.5) * 14;
    const mean = seasonal + tNoise;
    const tMin = Math.round(mean - r.daySwing), tMax = Math.round(mean + r.daySwing);

    const front = noise(adn / 3.5, seed + 21) * 0.7 + noise(adn / 1.3, seed + 22) * 0.3;
    const seasonWet = 0.05 * Math.cos(2 * Math.PI * (d.doy - 320) / yl);
    const P = clamp((front - 0.5) * 1.4 + 0.5 + r.wet + seasonWet);
    const W = clamp(noise(adn / 2.5, seed + 31) * 0.65 + P * 0.3 + r.wind - 0.06);

    let wind = W < 0.3 ? 'bezvetri' : W < 0.5 ? 'slaby' : W < 0.7 ? 'mirny' : W < 0.86 ? 'silny' : 'vichrice';
    const cold = mean <= 0, mixed = mean > 0 && mean <= 2;
    let sky;
    if (P < 0.3) sky = 'jasno';
    else if (P < 0.48) sky = 'polojasno';
    else if (P < 0.64) sky = (wind === 'bezvetri' || wind === 'slaby') && rand(adn, seed + 41) < r.fog ? 'mlha' : 'zatazeno';
    else if (P < 0.79) sky = cold ? 'snezeni_slabe' : mixed ? 'dest_snih' : 'prehanky';
    else if (P < 0.93) sky = cold ? 'snezeni' : mixed ? 'dest_snih' : (mean >= 15 && W >= 0.6 ? 'bourka' : 'dest');
    else sky = cold ? (W >= 0.7 ? 'vanice' : 'huste_snezeni') : (mean >= 15 ? 'bourka' : 'silny_dest');

    const w = { region: r.name, sky, wind, tMin, tMax, mean, swing: r.daySwing, generated: { sky, wind, tMin, tMax } };
    if (override) {
      if (override.sky && SKY[override.sky]) w.sky = override.sky;
      if (override.wind && WIND[override.wind]) w.wind = override.wind;
      if (Number.isFinite(override.tMin)) w.tMin = override.tMin;
      if (Number.isFinite(override.tMax)) w.tMax = override.tMax;
      if (override.note) w.note = override.note;
      w.overridden = true;
      w.mean = (w.tMin + w.tMax) / 2;
    }
    w.skyLabel = SKY[w.sky].label; w.icon = SKY[w.sky].icon; w.windLabel = WIND[w.wind].label;
    w.effects = effects(w);
    return w;
  }

  // teplota v danou minutu dne (minimum kolem 5:00, maximum kolem 15:00)
  function tempAt(w, minOfDay) {
    const half = (w.tMax - w.tMin) / 2;
    return Math.round((w.tMin + w.tMax) / 2 + half * Math.cos(2 * Math.PI * (minOfDay / 60 - 15) / 24));
  }

  // Herní dopady – vlastní stručná parafráze pravidel DMG 2024 (Environmental Effects, s. 68–69).
  function effects(w) {
    const out = [];
    if (WIND[w.wind].strong) out.push('Silný vítr: útoky zbraněmi na dálku s nevýhodou; zhasíná otevřený oheň a rozhání mlhu; kdo letí bez magie, musí na konci tahu přistát, jinak padá.');
    if (SKY[w.sky].heavy) out.push('Silné srážky: okolí je lehce zakryté, všechny hody na Vnímání s nevýhodou' + (w.sky === 'silny_dest' || w.sky === 'bourka' ? '; silný déšť zhasíná otevřený oheň.' : '.'));
    if (w.tMin <= -18) out.push('Krutý mráz (−18 °C a méně): bez ochrany každou hodinu záchrana na Odolnost SO 10, jinak 1 úroveň vyčerpání (odolnost či imunita vůči chladu = automatický úspěch).');
    if (w.tMax >= 38) out.push('Úmorné vedro (38 °C a více): bez pitné vody každou hodinu záchrana na Odolnost (SO 5 a každou další hodinu +1), střední a těžká zbroj s nevýhodou.');
    if (w.sky === 'mlha') out.push('Mlha: okolí lehce nebo silně zakryté podle hustoty (rozhoduje DM).');
    return out;
  }

  const api = {
    MONTHS, YEAR_NAMES, REGIONS, SKY, WIND, PHASES, SYNODIC, DAY_MIN,
    isLeap, yearLength, daysBeforeYear, segments: segs, adnFromDoy, adnFromDate, adnFromMonthDay,
    dateFromAdn, season, formatDate, tendayLabel, formatTime, pad,
    dayLengthHours, sunTimes, moon, weather, tempAt, effects, noise, rand,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Harptos = api;
})(typeof window !== 'undefined' ? window : globalThis);
