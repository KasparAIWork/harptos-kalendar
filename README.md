# Harptos kalendář

Malý nástroj pro DM: herní datum a čas v kalendáři Harptos (Forgotten Realms), počasí, fáze Selûne a události kampaně. Česky, bez instalace, běží v prohlížeči.

**Adresa:** https://kasparaiwork.github.io/harptos-kalendar/

Dá se vložit jako panel do DM Screenu v 5etools (menu **+** → Embed, vložit adresu výše), nebo otevřít samostatně, i na mobilu.

## Co umí
- **Harptos podle kánonu:** 12 měsíců po 30 dnech, pět svátků mimo měsíce i desetidení, Shieldmeet po Midsummeru v letech dělitelných čtyřmi. Datum ve tvaru „13. Mirtul 1491 DR · 2. desetidení, 3. den“ a pojmenovaný rok.
- **Čas:** posun o minutu, 10 min, hodinu, den, „Do rána“ (na nejbližší východ slunce), nebo nastavení data a času.
- **Odpočinky:** krátký (1 h) a dlouhý (8 h) podle PHB 2024.
- **Účinky a časovače:** kouzla, lektvary, pochodně… s trváním podle herního času nebo „do odpočinku“. U kouzel z PHB 2024 se trvání a soustředění vyplní samo (předvolby v `presets.js`), u světel podle PHB 2024 (pochodeň a svíčka 1 h, olej v lucerně 6 h). Když účinek vyprší (posunem času nebo odpočinkem), objeví se nahoře upozornění. Účinky na kola patří do trackeru iniciativy.
- **Družina:** postavy hráčů se zadají v Nastavení a nabízejí se v seznamu „Kdo“ u účinků (pro NPC je volba „jiný…“).
- **Slunce:** východ a západ podle ročního období.
- **Počasí** podle kraje (pobřeží, Neverwinter, vnitrozemí, sever a hory, pod zemí). Navazuje ze dne na den, fronty jsou společné pro celý Sever, takže se při cestě mezi kraji nepřeskakuje. Předpověď na 5 dní, ruční úprava kteréhokoli dne, u extrémů stručné herní dopady.
- **Selûne:** fáze a počet dní do úplňku a novu. Kalibruje se v Nastavení.
- **Události** ve čtyřech druzích (Sezení, Odehráno, Plán, Mimo hráče), v kalendáři jako barevné tečky.
- **Export a import** do souboru nebo jako text.

## Obrázky ke hře
Druhý nástroj na stejném webu: https://kasparaiwork.github.io/harptos-kalendar/obrazky.html

Soukromý prohlížeč obrázků pro DM – ukazuje obrázky ze složky v soukromém repu (vault), podle kterých se popisuje prostředí. Skupiny se tvoří z předpony názvu souboru před pomlčkou („Luskan – One-Eyed Jax“ → skupina Luskan). Šipky přepínají, klik přiblíží, přehled ukáže dlaždice. Obrázky jde stáhnout dopředu do prohlížeče, aby se u stolu přepínaly hned. Potřebuje token jen pro čtení (Contents: Read-only) k repu s obrázky.

## Poznámky z vaultu
Třetí nástroj: https://kasparaiwork.github.io/harptos-kalendar/poznamky.html

Čtečka poznámek z Obsidianu (jen čtení) pro DM Screen. Umí callouty včetně sbalovacích, texty „Nahlas“ zvýrazněné pro předčítání, tabulky, odkazy `[[…]]` včetně odkazů na nadpisy a aliasů, vkládání částí jiných poznámek (`![[Poznámka#Nadpis]]`), obrázky, rozcestník složek, obsah poznámky, hledání v celém vaultu, historii zpět/vpřed a velikost písma. Poznámky a obrázky jde stáhnout dopředu. Token převezme od prohlížeče obrázků (stejný web).

Interaktivní prvky pro hru:
- **Zaškrtávací položky** (`- [ ]`) jdou odškrtávat, s přeškrtnutím a ukazatelem průběhu. Stav se ukládá jen v prohlížeči (vault se nemění) a je stejný ve všech panelech.
- **Víc panelů:** `?panel=jméno` dá panelu vlastní paměť. `&target=jiný` posílá odkazy do panelu „jiný“ (Ctrl + klik otevře tady). Jde nastavit i v ⚙.
- **Jen oddíl:** v Obsahu tlačítko „jen oddíl“, nebo v adrese `&note=Poznámka&oddil=Nadpis`. Tlačítko „⤢ Celá“ vrátí celou poznámku.
- **Tvorové, kouzla a pravidla:** odkaz na 5e.tools v poznámce (`[Goblin Warrior](https://5e.tools/bestiary.html#goblin%20warrior_xmm)`) nebo značka `{@creature Goblin Warrior|XMM}` se otevře z vlastní databáze – v panelu Kompendium, když je otevřený, jinak v okně dole. V Obsidianu ten samý odkaz vede na 5e.tools.

## Kompendium
Čtvrtý nástroj: https://kasparaiwork.github.io/harptos-kalendar/kompendium.html

Statbloky tvorů, kouzla, stavy, předměty a pravidla z vlastní databáze ve formátu 5etools (soukromé repo, složka `DnD zdroje`). Hledání podle názvu ve vybraných zdrojích (výchozí XMM a PaBTSO, kouzla XPHB), historie zpět/vpřed, velikost písma.
- **Hody:** zelená čísla (útok, zranění, záchrany, iniciativa, HP) se hodí klikem, Shift = výhoda, Alt = nevýhoda.
- **Proklik:** kouzla, stavy a pravidla ve statbloku se otevřou v okně dole, Ctrl + klik v celém panelu.
- **Rozcestník:** poznámka z Obsidianu se seznamem odkazů v panelu poznámek – klik pošle tvora do Kompendia. Panel se jmenuje „kompendium“, další panely se pojmenují v ⚙.
- 🔗 zkopíruje odkaz na otevřenou položku pro Obsidian, ↗ ji otevře na 5e.tools.
- **Vlastní homebrew:** soubory JSON ve formátu 5etools ve složce `__Homebrew` kdekoli pod `Kampaně/` ve vaultu (složka jde změnit v ⚙). Hledá se v nich vždy a mají přednost, když odkaz míří na jejich zdroj (třeba `{@creature Gundren Rockseeker|PaBHB}`). Tvor může vycházet z oficiálního přes `_copy` a jen změnit, co je jinak. 🔗 u homebrew kopíruje značku `{@…}` (na 5e.tools ho nenajdeš).
- Tvory odvozené od jiných (`_copy`) skládá podle dat. Šablony (třeba rasové u některých NPC z PaBTSO) databáze nemá – takové statbloky panel označí.

Vykreslování je v `dnd5e.js` (společné pro Kompendium i poznámky). Herní data v repu nejsou, načítají se za běhu tokenem vlastníka.

## Data
V tomto repozitáři je jen kód – žádná data kampaně.

**Automatické ukládání na GitHub (doporučeno):** v Nastavení se zadá soukromé repo, název souboru a token. Každá změna se za pár vteřin uloží do souboru v repu (každé uložení = commit, historie slouží jako záloha) a při otevření stránky nebo návratu do okna se načte nejnovější stav. Panel v DM Screenu, samostatná stránka i mobil tak mají stejná data. Když je kalendář otevřený na dvou místech zároveň a změní se na obou, platí novější změna.

Token stačí jemně omezený (fine-grained): přístup jen k jednomu repu, oprávnění Contents: Read and write. Ukládá se jen v prohlížeči, do exportu nejde. Zadává se zvlášť v každém prohlížeči (panel v DM Screenu má vlastní úložiště).

**Bez GitHubu** se data drží jen v prohlížeči (localStorage) a přenášejí se exportem a importem. Import nahradí současná data.

## Co je kánon a co odhad
- **Kánon FR:** stavba kalendáře (měsíce, svátky, desetidení, Shieldmeet), pojmenované roky 1485–1493 (ověřeno v datech Storm King's Thunder), cyklus Selûne zhruba 30 dní 10,5 h (starší oficiální lore).
- **Rozhodnutí DM:** roční období podle svátků – léto od Midsummer do Highharvestide; ostatní hranice (jaro od Greengrass, podzim od Highharvestide, zima od Feast of the Moon) jsou návrh.
- **Odhad (ne kánon):** klima krajů, délka dne, generátor počasí, výchozí bod fází Selûne (proto kalibrace).
- **Herní dopady počasí** jsou vlastní stručná parafráze pravidel z DMG 2024, Environmental Effects (s. 68–69).

## Vývoj
Bez závislostí: `index.html` (rozhraní) a `harptos.js` (výpočty) kalendáře, `obrazky.html`, `poznamky.html`, `kompendium.html` s `dnd5e.js` a `zoom.js`. Testy výpočtů kalendáře: `node test.js`.
