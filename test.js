// Testy výpočtů: node test.js
const H = require('./harptos.js');
let fail = 0;
const eq = (a, b, msg) => { if (a !== b) { fail++; console.log('✗', msg, '→', a, '≠', b); } else console.log('✓', msg); };

// 13. Mirtul 1491: den roku 135, 2. desetidení, 3. den
let d = H.dateFromAdn(H.adnFromMonthDay(1491, 'Mirtul', 13));
eq(d.doy, 135, '13. Mirtul 1491 je 135. den roku');
eq(`${d.tenday}/${d.dayOfTenday}`, '2/3', '13. Mirtul = 2. desetidení, 3. den');
eq(H.formatDate(d), '13. Mirtul 1491 DR', 'formát data');

// 13. Eleasis 1491 = 226. den (shoda s původním 5etools souborem)
eq(H.dateFromAdn(H.adnFromMonthDay(1491, 'Eleasis', 13)).doy, 226, '13. Eleasis 1491 je 226. den');
eq(H.dateFromAdn(H.adnFromMonthDay(1491, 'Eleint', 1)).doy, 244, '1. Eleint 1491 je 244. den');

// přestupný rok 1492: Shieldmeet po Midsummeru
eq(H.isLeap(1492), true, '1492 je rok Shieldmeetu');
eq(H.isLeap(1491), false, '1491 není přestupný');
eq(H.yearLength(1492), 366, '1492 má 366 dní');
const sm = H.dateFromAdn(H.adnFromMonthDay(1492, 'Midsummer', 1) + 1);
eq(sm.name, 'Shieldmeet', 'den po Midsummeru 1492 je Shieldmeet');
eq(H.dateFromAdn(H.adnFromMonthDay(1492, 'Eleasis', 1)).doy, 215, '1. Eleasis 1492 je 215. den');
eq(H.dateFromAdn(H.adnFromMonthDay(1491, 'Midsummer', 1) + 1).name, 'Eleasis', 'v roce 1491 po Midsummeru hned Eleasis');
eq(sm.tenday, undefined, 'svátek nemá desetidení');

// navazování přes konec roku
const last = H.adnFromMonthDay(1491, 'Nightal', 30);
eq(H.formatDate(H.dateFromAdn(last + 1)), '1. Hammer 1492 DR', '30. Nightal 1491 + 1 = 1. Hammer 1492');

// zpětný převod pro všechny dny 1480–1500
let bad = 0;
for (let y = 1480; y <= 1500; y++) for (let doy = 1; doy <= H.yearLength(y); doy++) {
  const adn = H.adnFromDoy(y, doy), x = H.dateFromAdn(adn);
  const back = x.type === 'month' ? H.adnFromMonthDay(x.year, x.name, x.day) : H.adnFromMonthDay(x.year, x.name, 1);
  if (back !== adn || x.year !== y || x.doy !== doy) bad++;
}
eq(bad, 0, 'zpětný převod 1480–1500 bez chyby');

// roční období
const s = (m, day = 1, y = 1491) => H.season(H.adnFromMonthDay(y, m, day));
eq(s('Tarsakh', 30), 'Zima', '30. Tarsakh = zima');
eq(s('Greengrass'), 'Jaro', 'Greengrass = jaro');
eq(s('Flamerule', 30), 'Jaro', '30. Flamerule = jaro');
eq(s('Midsummer'), 'Léto', 'Midsummer = léto');
eq(s('Shieldmeet', 1, 1492), 'Léto', 'Shieldmeet = léto');
eq(s('Eleint', 30), 'Léto', '30. Eleint = léto');
eq(s('Highharvestide'), 'Podzim', 'Highharvestide = podzim');
eq(s('Feast of the Moon'), 'Zima', 'Feast of the Moon = zima');

// Selûne
const m0 = H.moon(1000, 1000), m1 = H.moon(1000 + H.SYNODIC / 2, 1000);
eq(m0.name, 'úplněk', 'kotva = úplněk');
eq(m1.name, 'nov', 'půl cyklu = nov');

// počasí: deterministické a navazující
const a = H.adnFromMonthDay(1491, 'Mirtul', 13);
eq(JSON.stringify(H.weather(a, 'pobrezi', 1)), JSON.stringify(H.weather(a, 'pobrezi', 1)), 'stejný den = stejné počasí');
let jumps = 0, sum = 0;
for (let i = 0; i < 365; i++) {
  const dt = Math.abs(H.weather(a + i + 1, 'vnitrozemi', 1).mean - H.weather(a + i, 'vnitrozemi', 1).mean);
  sum += dt; if (dt > 8) jumps++;
}
console.log('  průměrná změna teploty mezi dny:', (sum / 365).toFixed(2), '°C, skoky nad 8 °C:', jumps);
eq(jumps, 0, 'teplota mezi dny neskáče o víc než 8 °C');
eq(H.weather(a, 'podzemi', 1).underground, true, 'pod zemí bez počasí');

// rozložení počasí podle období (kontrola rozumnosti)
for (const reg of ['pobrezi', 'vnitrozemi', 'sever']) {
  for (const [label, m] of [['zima', 'Hammer'], ['jaro', 'Mirtul'], ['léto', 'Eleasis'], ['podzim', 'Uktar']]) {
    const c = {}; let tmin = 99, tmax = -99, strong = 0;
    for (let y = 1480; y < 1500; y++) for (let day = 1; day <= 30; day++) {
      const w = H.weather(H.adnFromMonthDay(y, m, day), reg, 1);
      c[w.sky] = (c[w.sky] || 0) + 1; tmin = Math.min(tmin, w.tMin); tmax = Math.max(tmax, w.tMax);
      if (H.WIND[w.wind].strong) strong++;
    }
    const top = Object.entries(c).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([k, v]) => `${k} ${Math.round(v / 6)}%`).join(', ');
    console.log(`  ${reg} ${label}: ${tmin}…${tmax} °C, silný vítr ${Math.round(strong / 6)}% | ${top}`);
  }
}
console.log(fail ? `\n${fail} chyb` : '\nvše v pořádku');
process.exit(fail ? 1 : 0);
