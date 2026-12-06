# Schodiště – rozhodnutí k návrhu 2 (2026-12-06)

Závazné shrnutí pro etapy K0–K6. Návrh (`navrh-schodiste-ai-2.md`) a podklady (`…-pruzkum*.md`, `…-archicad.md`)
jsou zdůvodnění; **při rozporu platí tento soubor**. Část 1 rozhodl uživatel, část 2 rozhodl Code na jeho pokyn
(„udělej věci, na které jsem neodpověděl, podle sebe“) a čeká na potvrzení.

## 1. Rozhodl uživatel

- **U1 – nad rovinou řezu čerchovaně se dvěma tečkami** (opraveno 2026-12-06: uživatel napsal „čerchovaná“, upřesnil „se dvěma tečkami“; zdroj skripta ČVUT FA, ISO 128-2 typ 05, `dash-double-dot`; tloušťku uživatel ještě ověří, jedno číslo `ABOVE_PEN`). „Čára nad rovinou řezu je vždy ve všech výkresech čerchovaná, nehledě na
  to, o jaký objekt se jedná.“ Mění dosavadní „čárkovaně“ (rozhodnutí prvky stavby 7, `katalog-typu-car.md`,
  `katalog-okna-dvere.md` ř. 83, `katalog-schodiste-zabradli.md` bod 8). Provede se samostatným krokem: užití čáry
  `LINE_USE.above`, dotčené dokumenty a testy najednou. Skryté hrany pod řezem zůstávají čárkovaně.
  **Provedeno 2026-12-06** (`LINE_USE.above = 'dash-double-dot'` (opraveno z dash-dot), test `line-type/u1-above-cut.test.ts`, scéna `?ukazka=cara-nad-rezem`).
- **U2 – popis schodiště podle normy:** n × h × b u každého ramene.
- **U3 – výstupní stupeň a odskok hran u mezipodesty** nemají obvyklý stav, „vše záleží na tom, o jaké konkrétní
  schodiště se jedná“ → obojí je nastavení schodiště, program nic nevynucuje.
- **U4 – jak která věc přesně vypadá, se liší** podle schodiště → neptat se, udělat nastavitelné.
- **U5 – tělesa v řezu** (jak na sebe tělesa různých prvků navazují, „práce s tělesy“ z videí) je jiná kategorie
  a řeší se zvlášť, mimo etapy schodiště.
- **U6 – co je důležité** (body uživatele 1–7) – splnění je měřítkem etap:

| # | Požadavek uživatele | Jak ho návrh plní | Etapa |
|---|---|---|---|
| 1 | kreslí se čárou na vnitřním nebo vnějším okraji nebo ve středu schodiště | nástroj: čára + šířka, poloha čáry vlevo / střed / vpravo (C1) | K1 |
| 2 | stupně se dopočítají podle vzorce, ale jde do něj zasáhnout (stávající schodiště mimo normu musí jít nakreslit) | dělení jádrem + špendlíky; norma jen upozorňuje (C2) | K1 |
| 3 | půdorysná značka podle ČSN | návrh 5.1, doplňky E7–E12, U1, U2 | K1, K5 |
| 4 | u hotového schodiště jdou upravovat hranice | okraje zón a obrys podesty se táhnou po bodech | K1 |
| 5 | monolit (tloušťka desky, tvar spodku), bočnice, nosné prvky uprostřed – např. dva ocelové pásy a na nich jen dřevěné stupnice | díly `body`, `stringer` (počet, odsazení od okrajů), `tread` (C7) | K2 |
| 6 | monolit a na něm dřevo, upravitelné zvlášť | obklad = díly `tread` a `riser` nad `body`, každý díl se upravuje sám | K2 |
| 7 | nastavit napojení spodní a horní strany na okolní konstrukce (nosná na nosnou) | zakončení `foot` a `head` u nosných dílů (doplněk E6, C6) | K2 |

## 2. Rozhodl Code (k potvrzení)

- **C1 – zadání.** Hlavní nástroj kreslí **čárou se šířkou** (bod 1), stejně jako dnes a jako Archicad; uloží se
  ale **stopa ze zón** (návrh 2.3, varianta B), takže hranice jdou potom upravovat (bod 4) a nic se samo
  neposouvá. Varianta A (program navrhne tvar z prostoru) se odkládá a bude jen dotazem pro AI (K3).
- **C2 – zásah do výpočtu.** Špendlíky (počet stupňů, výška podesty, hrana, šířka b) platí vždy. Kontrola
  normy **nikdy nebrání uložení ani kresbě**, jen hlásí nálezy. Sada pravidel „stávající schodiště“ nehlásí nic
  a dovolí vlastní výšku a hranu každého stupně (zaměřené schodiště).
- **C3 – výstupní stupeň.** Obě možnosti z doplňku E7 jedním přepínačem u schodiště; výchozí „končí podstupnicí
  na hraně stropu“ (`below`).
- **C4 – odskok hran u mezipodesty.** Žádné výchozí odsazení; hrana je tam, kde ji uživatel nakreslil. Upozornění
  z doplňku E2 („hrany se potkávají v jednom bodě“) se nezavádí.
- **C5 – zkušební schodiště** místo dvou výkresů od uživatele: **Z1** dvouramenné železobetonové s mezipodestou
  a dřevěným obkladem (výška 3 100, 18 × 172,2 × 275, šířka ramene 1 000 – sestava z videa); **Z2** do L, jednou
  s podestou a jednou se zabíhavými stupni; **Z3** schodiště do projektu uživatele: dva ocelové pásy pod stupni
  a dřevěné stupnice bez podstupnic (rozměry dodá uživatel před K2).
- **C6 – napojení (bod 7).** V K2 jen tvar zakončení nosných dílů dole a nahoře (blok na nosnou desku, ozub,
  do líce desky). Samočinné odečítání vrstev podlahy a spojování materiálů v řezu patří do tématu U5.
- **C7 – skladby pro bod 5.** Knihovna skladeb začne čtyřmi: železobetonová deska (tloušťka, spodek rovnoběžný /
  lomený / vodorovný), totéž s obkladem, dvě bočnice se stupnicemi, dva středové pásy se stupnicemi.
- **C8 – pořadí etap: K1 → K0 → K2**, dál podle návrhu. Důvod: body 1–4 uživatele jsou o nástroji a jádře
  a most k AI nad dnešním (odmítnutým) modelem by nic neukázal; s AI se začne, jakmile stojí stopa a kostra,
  a díly (K2) se už ladí promptem.
- **C9 – snímky z Arditu** si session vyžádá až před stavbou okna nástroje (druhá session K1), ne dřív.
- **C10 – otázky.** Session se uživatele ptá nejvýš na jednu rozhodující věc; ostatní rozhodne a zapíše sem.

## 3. Bod 8 uživatele – co jsem si všiml navíc

Podrobně v `navrh-schodiste-ai-2-archicad.md`, část 4: náhled zbývajících stupňů při kreslení (E1); výstupní čára
se kreslí vždy výpočtová a ne přes podestu (E8); počet výšek po ramenech (E9); ruční posun značky zlomu a popisu
kvůli příčce v patře nad (E11); stěna pod ramenem jako vazba stěny (E13); schodiště nad sebou samým, točité přes
360° (E14); otvor ve stropě zůstává samočinný (E16); sady pravidel s platností od – do (vyhláška 146/2024 Sb.).

## 4. Další kroky

| Krok | Obsah | Model, effort |
|---|---|---|
| U1 | čára nad rovinou řezu dvojčerchovaně u všech prvků: `LINE_USE.above`, dokumenty, testy, ukázka | Sonnet 5.5, medium |
| K1a | data stopy a kostry, dělení (přímá ramena a podesty), špendlíky, migrace z čáry, kontroly z kostry | Fable 5.2, high |
| K1b | nástroj (čára vlevo / střed / vpravo, náhled E1), úprava hranic, půdorysná značka podle ČSN, zabíhavé stupně | Fable 5.2, high |
| K0 | most k AI (MCP server, obrázek zpět) | Opus 5.5, high |
| K2 | díly a skladby (C7), zakončení (C6), zkouška Z3 | Fable 5.2, high |
