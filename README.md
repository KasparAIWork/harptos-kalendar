# Harptos kalendář

Malý nástroj pro DM: herní datum a čas v kalendáři Harptos (Forgotten Realms), počasí, fáze Selûne a události kampaně. Česky, bez instalace, běží v prohlížeči.

**Adresa:** https://kasparaiwork.github.io/harptos-kalendar/

Dá se vložit jako panel do DM Screenu v 5etools (menu **+** → Embed, vložit adresu výše), nebo otevřít samostatně, i na mobilu.

## Co umí
- **Harptos podle kánonu:** 12 měsíců po 30 dnech, pět svátků mimo měsíce i desetidení, Shieldmeet po Midsummeru v letech dělitelných čtyřmi. Datum ve tvaru „13. Mirtul 1491 DR · 2. desetidení, 3. den“ a pojmenovaný rok.
- **Čas:** posun o 10 min, hodinu, 8 h (dlouhý odpočinek), den, „Do rána“ (na nejbližší východ slunce), nebo nastavení data a času.
- **Slunce:** východ a západ podle ročního období.
- **Počasí** podle kraje (pobřeží, Neverwinter, vnitrozemí, sever a hory, pod zemí). Navazuje ze dne na den, fronty jsou společné pro celý Sever, takže se při cestě mezi kraji nepřeskakuje. Předpověď na 5 dní, ruční úprava kteréhokoli dne, u extrémů stručné herní dopady.
- **Selûne:** fáze a počet dní do úplňku a novu. Kalibruje se v Nastavení.
- **Události** ve čtyřech druzích (Sezení, Odehráno, Plán, Mimo hráče), v kalendáři jako barevné tečky.
- **Export a import** do souboru nebo jako text.

## Data
Všechno se ukládá jen v prohlížeči (localStorage). V tomto repozitáři je jen kód – žádná data kampaně.
V panelu DM Screenu a v samostatně otevřené stránce jsou dvě oddělená úložiště. Mezi nimi a do soukromého vaultu se data přenášejí exportem a importem. Import nahradí současná data.

## Co je kánon a co odhad
- **Kánon FR:** stavba kalendáře (měsíce, svátky, desetidení, Shieldmeet), pojmenované roky 1485–1493 (ověřeno v datech Storm King's Thunder), cyklus Selûne zhruba 30 dní 10,5 h (starší oficiální lore).
- **Rozhodnutí DM:** roční období podle svátků – léto od Midsummer do Highharvestide; ostatní hranice (jaro od Greengrass, podzim od Highharvestide, zima od Feast of the Moon) jsou návrh.
- **Odhad (ne kánon):** klima krajů, délka dne, generátor počasí, výchozí bod fází Selûne (proto kalibrace).
- **Herní dopady počasí** jsou vlastní stručná parafráze pravidel z DMG 2024, Environmental Effects (s. 68–69).

## Vývoj
Bez závislostí: `index.html` (rozhraní) a `harptos.js` (výpočty). Testy výpočtů: `node test.js`.
