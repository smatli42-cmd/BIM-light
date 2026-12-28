# Stav: pravý panel (revize rozhraní R6)

Zadání: `navrh-revize-rozhrani.md` (5.1 F', část 6 R6, část 7), schválená
[maketa](https://claude.ai/artifact/C9sxwSED1dQn67StPdgmWq). **Zapnuto natrvalo 28. 12. 2026** („Zapnout oboje“);
přepínač `rozhrani-sekce` je výchozí zapnutý, starý panel (`ContentPanel.tsx`) se smaže po pár dnech používání. Formát dat beze změny. Kód: `apps/web/src/ui/side-panel/`, stav `apps/web/src/session/side-panel.ts`.

## Akceptační list

1. Lišta vpravo má šest sekcí s názvem pod ikonou: Obsah, Vrstvy, Knihovna, Údaje, AI, Nápověda (maketa R6).
2. Knihovna má šest dlaždic (Typy, Materiály, Povrchy, Šrafy, Symboly 2D, Nábytek) a jedno hledání přes všechny.
3. Malé okno (pod 125 rem = 1500 px při velikosti Střední), volba „vyjíždí“: po startu zavřený, klik na sekci ho vysune
   přes výkres; zavře ho otevření pohledu, klik do výkresu, × nebo druhý klik na sekci.
4. Volba „vedle výkresu“: výkres se zúží, zavře ho jen × nebo druhý klik na sekci. Velké okno je takhle vždy.
5. Volba je v Nastavení ▾ › Program i na tlačítku v hlavičce panelu, je to jeden stav uložený v prohlížeči; Obnovit
   rozhraní vrátí „vyjíždí“.
6. Odkaz z jiného místa (nápověda, AI, úprava kombinace vrstev, O projektu…) otevře správnou sekci.
7. Všechno, co dnes panel umí, jde i s přepínačem (tabulka níž). Bez přepínače je panel jako dřív.

## Staré → nové

Kroky = kliky od zavřené nabídky do výsledku; „→“ = dnes → s přepínačem. Když je sekce nebo dlaždice už otevřená, je
o klik méně (panel si ji pamatuje).

### Lišta sekcí

| Dnes (testid) | S přepínačem | Kroky |
|---|---|---|
| Obsah `tab-contents` | Obsah | 1 → 1 |
| Informace o projektu `tab-info` | **Údaje** (název „Projekt“ už má záložka v Obsahu; tak ho má maketa) | 1 → 1 |
| Vrstvy `tab-layers` | Vrstvy | 1 → 1 |
| Editor typů `tab-types` (otevřel rovnou okno) | Knihovna › Typy; řádek otevře typ v okně, dole Otevřít Editor typů | okno 1 → 2–3, určitý typ 2–4 → 2–3 |
| Materiály `tab-materials` | Knihovna › Materiály | 1 → 2 |
| Povrchy `tab-appearances` | Knihovna › Povrchy | 1 → 2 |
| Šrafy `tab-hatches` | Knihovna › Šrafy | 1 → 2 |
| Knihovna 2D (ikona čáry) `tab-library2d` | Knihovna › Symboly 2D | 1 → 2 |
| Knihovna, okno (ikona čtyř čtverců) `tab-library` | Knihovna › Nábytek a Symboly 2D, odtud i okno | viz Nábytek a Symboly |
| AI `tab-ai` | AI | 1 → 1 |
| Nápověda `tab-help` | Nápověda | 1 → 1 |
| druhý klik na otevřenou sekci: nic | zavře panel (maketa) | – |
| × v hlavičce, dělítko šířky a dvojklik na něj | stejné | 1 → 1 |

### Obsah, Údaje, AI

Obsah beze změny (Projekt, Pohledy, Výkresy, Export; záložka Export vydává výkresy do PDF, proto zůstává). Údaje a AI
beze změny obsahu. Nově vede do Údajů i Nastavení ▾ › Projekt › O projektu…

### Vrstvy

| Dnes | S přepínačem | Kroky |
|---|---|---|
| nadpis „Vrstvy · Studie“ | výběr kombinace nahoře („Podle sady Studie“); řádek s názvem jen u 3D, řezu a výkresu obkladu | – |
| × Zrušit úpravy | stejné, řádek pod seznamem se ukáže, když pohled úpravy má | 1 → 1 |
| hledání, oko / šedě / skrýt, zámek, tažení přes sloupec, klávesy, pravé tlačítko, Všechny vrstvy, Skupiny anotací | stejné | 1 → 1 |
| počet prvků (v úzkém panelu schovaný) | vidět vždy | – |
| výběr kombinace v patičce | nahoře | 1 → 1 |
| Uložit jako…, Přejmenovat, Přepsat, Smazat | nabídka vedle výběru | 1 (v úzkém panelu 2) → 2 |
| Nastavení zobrazení…, Nastavení kót… | táž nabídka (a dál Nastavení ▾) | 1 → 2 |
| režim úpravy kombinace stylu, Hotovo | stejné | 1 → 1 |

### Knihovna

| Dnes | S přepínačem | Kroky |
|---|---|---|
| hledání zvlášť v Materiálech a Površích | jedno pole přes všech šest dlaždic, i bez háčků a čárek | 1 → 1 |
| materiál: klik na řádek rozbalí vlastnosti, tažení na plochu ve 3D | stejné | 2 → 2–3 |
| + Nový, Editor materiálů… | Nový materiál, Editor materiálů… dole | 2 → 3 |
| povrch: skupiny, klik vybere, tažení na plochu (Shift celý prvek) | stejné | 2 → 3 |
| Upravit v editoru typů | Upravit v Editoru typů dole; nově i Nový povrch | 2 → 3 |
| šrafy: mřížka 76 náhledů, barva náhledu | seznam se vzorkem, barva náhledu dole | 1 → 2 |
| Knihovna 2D › Symboly: dvojklik nebo Upravit = Editor 2D, Nový symbol | dvojklik nebo tužka na řádku, Nakreslit nový ▾ | 2 → 3 |
| Knihovna 2D › Profily: míry, Upravit, Kopie, Smazat, Nový ze šablony | klik na řádek rozbalí totéž, Nakreslit nový ▾ | 2 → 3 |
| okno Knihovna › Značky 2D: klik = na kurzor, tažení = puštěním | klik a tažení na řádku symbolu; celé okno tlačítkem Značky 2D… | 3 → 3–4 |
| okno Knihovna › Nábytek: klik = na kurzor, tažení = puštěním, šablona se vloží a otevře editor | totéž na řádku; celé okno (kategorie, ⋯, import, export) tlačítkem Knihovna nábytku… | 4 → 3–4 |
| Shift+Z dvakrát, tlačítka v info boxu a v menu nábytku otevřou okno Knihovna | stejné (kategorie a správa jsou jen v okně) | beze změny |

### Nápověda

| Dnes | S přepínačem | Kroky |
|---|---|---|
| hledání, Zpět, Rozcestník, Otevřít v okně, stránky | stejné; úvodní stránka má navíc Průvodní lekce a Kapitoly | 2 → 2 |
| tlačítko ? v horní liště › okno Průvodní lekce | Nápověda › lekce (maketa: tlačítko ? nahoře není) | 2 → 2 |
| připravované lekce (zašedlé) | zašedlé pod lekcemi | – |

## Rozhodl Code

1. **Export zůstává** v Obsahu, protože vydává PDF. Maketa ho skrývala jen „až bude hotový“.
2. **Co maketa nezná, zůstává pod stejnou dlaždicí:** Přepsat kombinaci a odkazy na nastavení v nabídce kombinací,
   profily v Symbolech 2D, okna Značky 2D… a Knihovna nábytku… jako druhé tlačítko dole.
3. **„Nová šrafa“ z makety chybí:** program zatím nemá, kde šrafu nakreslit nebo upravit. Prázdné tlačítko by nic nedělalo.
4. **Povrchy zůstávají ve skupinách** (přes sto kusů); vzorek a výška řádku podle makety. Při hledání se skupiny rozbalí.
5. **Pořadí při hledání:** nejdřív otevřená dlaždice, potom ostatní; prázdné se neukážou. V nadpisu je počet.
6. **Klik na symbol nebo kus nábytku** ho dá na kurzor jako v okně Knihovna. Panel, který vyjíždí přes výkres, se zavře,
   jakmile myš z panelu odejde do výkresu – jako se zavíralo okno.
7. **Otevření pohledu zavírá vysunutý panel až po 0,4 s**, aby dál šel dvojklik na přejmenování pohledu. Zavře ho i klik
   na pohled, který už okno ukazuje (maketa). Dokud je
   v panelu rozepsané pole (název nového pohledu), panel počká na klik do výkresu; ten rozepsanou hodnotu zapíše.
8. **Šířka panelu** má vlastní paměť (výchozí 24,2 rem podle makety), dnešní šířka panelu se nemění.
9. **Šrafy mají v názvu číslo** podle Arditu (jako výběr šrafy u materiálu), dřív bylo v mřížce taky.
10. **Rozměry makety** jsou v px při 12 px / rem; v programu jsou v rem, takže rostou s velikostí rozhraní.
11. **Nastavení ▾ › Panel vpravo** je přepínač se dvěma tlačítky podle makety, první v části Program, aby byl vidět i na malém okně.
12. **Na úvodní stránce Nápovědy** není tlačítko Rozcestník (už na něm jsi), hledání je proto široké jako v maketě. Zpět se
    ukáže, když je kam se vrátit.
13. **Typy:** v seznamu jsou všechny druhy z Editoru typů; Povrchy a Materiály mají vlastní dlaždici.
14. **Ukázková scéna:** nová není potřeba. Ukázkový dům má položky ve všech šesti dlaždicích, hlídá to test
    `side-panel/library/library.test.tsx`; povrchy ve 3D má scéna `knihovna-materialu`, symboly scéna `znacky`.

## Maketa × program

| Prvek makety | Program | Shoda |
|---|---|---|
| lišta 66 px, šest ikon 23 px s názvem, vybraná plná modrá | stejné | ano |
| panel 290 px, nadpis, tlačítko vedle výkresu, × | stejné; na velkém okně bez tlačítka, nic by nepřepínalo | ano |
| vysunutý panel se stínem přes výkres | stejné | ano |
| Obsah: záložky Projekt, Pohledy, Výkresy | navíc Export a dnešní řádek hledání (nic nesmí zmizet) | odchylka 1 |
| Vrstvy: výběr „Podle sady Studie“, nabídka vedle, hledání | stejné; řádky mají dnešní sloupce oko / šedě / skrýt / zámek místo jednoho oka | odchylka: dnešní funkce |
| Knihovna: hledání, šest dlaždic 82 × 60, nadpis, řádky se vzorkem 38 × 26, tlačítko dole | stejné; v nadpisu navíc počet, dole druhé tlačítko do velkého okna | odchylky 2, 3, 4 |
| vzorek typu stěny barvami materiálů | miniatura skladby z Editoru typů (jedna kresba na obou místech) | odchylka: společná kresba |
| Údaje: Stavba, Zpracovatel, šest polí | dnešní panel s vlastními poli a standardem | odchylka: dnešní funkce |
| Nápověda: hledání, Průvodní lekce, Kapitoly | stejné; navíc Otevřít v okně, připravované lekce a text úvodní stránky | odchylka: dnešní funkce |
| Nastavení: O projektu…, Panel vpravo a věta pod ním | stejné | ano |

## Kroky čtyř nejčastějších úloh

Naklikáno myší v ukázkovém domě, na šířkách 1366 a 1920 stejně.

| Úloha | Starý panel | Nový panel |
|---|---|---|
| vybrat materiál | 2 | 3 (podruhé 2, Knihovna si dlaždici pamatuje) |
| najít typ stěny a otevřít ho | 2 | 2 |
| vypnout vrstvu | 2 | 2 |
| vložit nábytek ze šablony | 4 | 3 |
