# BIM-light – stav: nábytek E4a–c (police, šatní deska, prosklená dvířka)

Pokračování `docs/STAV-nabytek.md` (ten má přes 40 KB – dělení dokumentu rozhoduje uživatel). Zadání:
`docs/navrh-editor-skrine.md` 7.2 body 1–3 a tabulka etap 7.4 (schváleno 2026-12-13).

## E4a–c – schváleno 2026-12-13 („police jsou ok“), přepínač `e4abc` zapnutý, ukázka `?ukazka=police`

Akceptační list (testy `cabinet/e4abc.test.ts`, scénář AI `ai/scenario-shelves.test.ts`, scéna
`samples/police-sample.test.ts`):

1. Smazaná záda → dno, strop a police do plné hloubky (E4a); šablona *Korpus bez zad (regál)*.
2. *Police nástěnná*: jeden dílec, 2 konzole 100 mm od konců, další od rozpětí 800 mm; řádek kování v legendě.
3. Průhyb: police 1 300 mm na dvou konzolích → „Police d1: rozpětí 1 100 mm, pro DTD 18 doporučeno do 800
   mm“; tabulka je data projektu (`project.shelfSpans`, příkaz `cabinet.setShelfSpans`).
4. *Police plovoucí* 35 mm na skrytých trnech.
5. *Šatní deska na stěnu*: obkladová deska 18, zrcadlo 4 mm (materiál Zrcadlo), háčky, věšáková lišta,
   úchyty zrcadla, polička na konzolích; tah háčků a zrcadla přes službu tahu (střed, hrany, řada, Alt, Esc).
6. Rámová dvířka: svislé a vodorovné vlysy zvlášť, sklo čiré / satinato / kouřové / reflexní 4 mm; legenda
   2 + 2 vlysy a sklo (světlost + 2 × 8); řez sklo v ose; 3D průhledné.
7. Celoskleněná dvířka 6 mm, v legendě *Závěs na sklo* (počet podle výšky).

Formát (SCHEMA 103, krok 102 → 103 bez převodu): role `panel`, `mirror`, `glass`; `Cabinet.fittings`;
`CabinetSpace.glazing`; `Project.shelfSpans`. Příkazy `cabinet.setGlazing`, `cabinet.addFitting` /
`updateFitting` / `removeFitting`, `cabinet.setShelfSpans`; dotaz `cabinet.fittings`.

## Rozhodl Code E4a–c (potvrzeno 2026-12-13 se schválením – uživatel neměl námitky, včetně bodů 2 a 10)

1. Korpus bez zad = smazaná záda (`removed: ['back']`), ne nový parametr – jeden mechanismus mazání dílců.
2. Police a deska na stěnu jsou skříň bez korpusu (jen dílce + kování); šablona nahradí všechny dílce skříně.
3. Konzole se kreslí jako L (rameno pod deskou + noha na stěně), trny uvnitř desky; háček 14 × 50 mm,
   vystupuje 45 mm; věšáková lišta 30 × 40 mm; úchyty zrcadla 2 = dole, 4 = rohy, 6 = rohy a středy stran.
4. Druh materiálu police pro tabulku podle názvu materiálu (MDF, masiv), role sklo = sklo, jinak DTD; řádek
   tabulky = největší tloušťka do tloušťky desky. Tabulku zatím upraví jen příkaz (AI); okno tabulky později.
5. Sklo dvířek má ve 3D a v řezu rozměr světlosti rámu; drážka 2 × 8 mm je jen v legendě (přířez skla).
6. Počet závěsů na sklo podle výšky dvířek: do 900 mm 2, do 1 600 mm 3, do 2 000 mm 4, výš 5.
7. Sklo a zrcadlo se načtou do projektu až s prvním skleněným dílcem (běžná skříň projekt nezaplní).
8. Značka skla v pohledu: obrys a 3 šikmé čárky v pravém horním rohu (zrcadlo 2 čárky), pero 1.
9. Ukázkový dům beze změny – nové kusy jen ve scéně `police` (dům by změnil zlaté snímky bez přepínače).
10. Přestavba bez zad platí i mimo přepínač: dříve uložená skříň se smazanými zády dostane dno a strop do plné
    hloubky při nejbližší přestavbě (návrh 7.2/1; formát se mění tak jako tak, proto náhled).
11. Kování jen na vhodný dílec: konzole a trny na vodorovnou polici, háček a lišta na svislou desku po čele,
    úchyt na zrcadlo; jinak příkaz odmítne.

## Známá omezení

- Tah háčků a zrcadla jen v pohledu na čelo; v řezu a půdorysu se nevybírají.
- Háčky a lišta se zadaným x / z drží polohu ve skříni; když se hostitelská deska posune nebo zmenší, kování
  se nepřesune s ní (bez x / z se poloha počítá z desky).
- U čtvercových dvířek se stejnými vlysy se v legendě svislé a vodorovné vlysy sečtou do jednoho řádku.
- Okno pro úpravu tabulky rozpětí není (jen příkaz `cabinet.setShelfSpans`).
