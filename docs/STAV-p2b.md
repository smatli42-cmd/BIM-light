# STAV – P2b vlastní parametrické šablony nábytku

Návrh: `docs/navrh-p2b-sablony.md` (pojetí z `docs/navrh-volny-nabytek.md` 4.10, uživatel 2026-12-12).
Jednotný předmět (model + uložení + funkce, **schválen 2026-12-18**, mění PS2–PS8): `docs/navrh-jednotny-predmet.md`,
stav `docs/STAV-predmet.md`.

## Stav

- 2026-12-18: **návrh schválen** uživatelem („Schvaluji, sdílení“). Rozhodl Code 1–15 potvrzené.
- Pořadí etap: **PS1–PS5, pak PS8 sdílení, pak PS6–PS7 editor.**
- 2026-12-18: **PS1 hotovo** (jazyk vzorců v jádře `packages/core/src/item-template/`, bez formátu dat
  a bez viditelné části; kontrola rozdílu proběhla, nálezy opraveny s testy).
- Další krok: **nejdřív J1–J3 jednotného předmětu** (pokyn uživatele 2026-12-18), pak PS2 Šablona jako data
  s J6 (funkce, povolená uložení, díl výřez), náhled `nahledy/sablony`, přepínač `?flags=sablony`.
- 2026-12-19: **PS3 schváleno**, v `main`. Další krok: **PS4**.
- 2026-12-19: **PS4 schváleno 2026-12-19, v main** (kresba předmětu z dílů šablony; bez změny formátu dat).
  Další krok: **PS5** (AI cesta).
- 2026-12-19: **PS5 k ověření** v náhledu `nahledy/sablony-ai` (…/nahled/sablony-ai/?ukazka=sablony-ai);
  bez změny formátu dat. Po schválení: `git push origin nahledy/sablony-ai:auto/sablony-ai`, náhled smazat.
- 2026-12-19: **PS8 akceptační list schválen** („Schvaluji PS8“); tabulka výkazu až s P3, PS8 jen data.
  Kód za přepínačem `?flags=sablony-sdileni`, bez změny formátu dat. **PS8 schváleno** („Schvaluji PS8“),
  přepínač zapnut natrvalo.
- 2026-12-19: **KOV vlastní madla** – pokyn uživatele 2026-12-19 („Spustit KOV“, plán doplněn o uložení na
  čelo); akceptační list a Rozhodl Code schválené („Schvaluji KOV“); náhled schválen („Schvaluji KOV“), sloučeno do main.

## Etapy

| Etapa | Obsah | Odhad | Stav |
|---|---|---|---|
| PS1 | jazyk vzorců (parser bez `eval`, české chyby, limity) | 1 den | hotovo 2026-12-18 |
| PS2 | šablona jako data, kvádr / zaoblený kvádr, příkazy, evaluate, přepočet kusů (+ J6) | 1,5–2 dny | **schváleno 2026-12-19**, v `main` (rozhodnutí v `STAV-predmet.md` PS2 + J6) |
| PS3 | válec, vytažený obrys, profil po dráze, zkouška rozsahů (flex) | 1 den | **schváleno 2026-12-19**, v `main` (`SCHEMA_VERSION` 129) |
| PS4 | půdorys z dílů ve 3 podrobnostech, pohled a řez z těles | 1 den | **schváleno 2026-12-19, v main** |
| PS5 | AI cesta (language, pokyny AI, scénář, `$sheet` z PDF) | 1 den | **k ověření v náhledu** |
| PS6 | editor šablony (strom, vlastnosti, náhled; maketa Fable) | 1,5 dne | – |
| PS7 | kóty měr v náhledu, obrys dílu v Editoru 2D | 1 den | – |
| PS8 | sdílení (JSON, schránka, šablony projektu), pole pro výkaz | 0,5–1 den | **hotovo** (schváleno 2026-12-19, v main) |
| KOV | vlastní madla: šablona s uložením „na čelo“ jako úchytka čela (pokyn uživatele 2026-12-19) | 1 den | **hotovo** (schváleno 2026-12-19) |

## Otázka pro uživatele (rozhodnuto 2026-12-18)

Po AI cestě (PS1–PS5) nejdřív ruční editor, nebo sdílení? Uživatel: **sdílení dřív** (PS8 před PS6–PS7).

## Rozhodl Code (potvrzeno uživatelem 2026-12-18)

Seznam 1–15 v `docs/navrh-p2b-sablony.md` kap. 11 (šablona jako JSON s adaptérem na `ItemTemplate`,
bez referenčních rovin, česká jména měr, obálka z dílů, přepočet kusů po změně šablony, parser bez `eval`
s limity, povinná zkouška rozsahů, půdorys z dílů, atyp = výroba / šablona = zařízení, `cabinet/` jen
importem, natočení dílu až po P2b).

## Rozhodl Code – PS1 (2026-12-18)

1. `a` není vyhrazené slovo: spojka „a“ platí jen mezi dvěma výrazy, takže míra nebo vztah smí jmenovat `a`.
   Vyhrazená: jména funkcí, `pi`, `and`, `nebo`, `or`, `ne`, `not`, `i`, `n`.
2. Aliasy operátorů: `==` `!=` `≤` `≥` `≠` a typografické minus `−`; uvozovky `"…"`, `'…'`, `„…“`.
3. Porovnání se neřetězí (`1 < x < 3` je chyba s radou „použijte a“); v závorce je porovnání hodnota 0/1.
4. Rovnost čísel s tolerancí 1e-9 (`0.1 + 0.2 = 0.3` platí).
5. Text jen pro volby; porovnání míry s textem, který není mezi volbami, je chyba už při kontrole
   s návrhem („kulaty“ → „kulatý“). Výchozí hodnota volby musí být text.
6. `step` = násobky kroku od nuly, pak ořez na rozsah; každá úprava se hlásí (`adjusted`).
7. Hloubka 32 se měří na stromu (i řetěz `1+1+…`), délka 500 znaků v textu.
8. Hlídač „žádný eval“ = pravidla ESLint `no-eval` a `no-new-func` pro celé jádro (test se soubory jádro mít nesmí).
9. Limity dílů (200), opakování (100) a těles (500) jsou jen konstanty v `formula/limits.ts`; hlídá je až PS2.
10. Přepínač `sablony` v PS1 nezaveden – nic se neukazuje; přijde s PS2 i s ukázkou a nápovědou.
11. Pozor pro PS3: příklad zkoušky rozsahů v návrhu („výška 300, z_police 150 → padá kontrola“) při desce 40
    nepadá (150 < 260); v PS3 vzít příklad, který skutečně padá.

## Rozhodl Code – PS3 (2026-12-19)

Body 1–9 **potvrzené** schválením PS3 (2026-12-19). Další na řadě: **PS4** (půdorys z dílů ve 3 podrobnostech, pohled a řez z těles).

1. Formát dat se mění (tvary dílů, `ItemCut.shape: 'polygon'`, `ItemBox.pieces`) → náhled `nahledy/sablony-tvary`,
   `SCHEMA_VERSION` 128 bez převodu. Ukázka `?ukazka=sablony-tvary`.
2. Válec je vepsaný do kvádru dílu (průměr = kratší ze dvou příčných rozměrů, jako Revit extruze kruhu v referenčních
   rovinách); výchozí 24 stěn, rozsah 8–64.
3. Vytažený obrys: `fit: 'stretch'` roztáhne obálku obrysu do dílu (proporce obrysu se mění s mírami), `'exact'`
   bere body v mm od rohu dílu a rozměry dílu podél obrysu se z něj dopočítají. Nekonvexní obrys se pro 3D dělí
   na konvexní kusy. Chyby: < 3 body, křížení hran, nulová plocha, neznámý profil – vždy s cestou.
4. Obrys z profilu bere vnější obrys profilu; otvory (stěna trubky) se ve vytažení nevynechávají – plná tyč.
   Duté profily jen přes profil po dráze.
5. Profil po dráze počítá stejná funkce jako profilový dílec skříně (`partSegments`); body dráhy jsou vzorce
   relativně k počátku dílu, rozměry dílu = obálka těles.
6. Výřez: válec s osou z = kruh (průměr = min(dx, dy)), obrys s osou z = mnohoúhelník; jiná osa nebo profil po
   dráze u výřezu je chyba. Výřez na svislém líci (`faceSide`) zůstává obdélník (rozšíření jen na pokyn).
7. Půdorys kusu: válec osy z kruh, obrys osy z mnohoúhelník, ostatní obálka dílu (obdélník) – nahrazeno v PS4.
8. Zkouška rozsahů: každá míra na min / výchozí / max (ano/ne 0 a 1, volby všechny), ostatní výchozí; pak vše
   na min a vše na max. Selhání = chyba výpočtu, nesplněná kontrola, nekladný rozměr, díl volně stojícího
   předmětu pod podlahou (z < 0; výřezy se nepočítají). `itemTemplate.create / update` šablonu uloží
   a nejvýš 3 případy připíše do upozornění; plný výpis dotaz `itemTemplate.flex`. Výchozí hodnoty dál blokují.
9. Příklad z návrhu (bod 11 PS1) nahrazen: stolek s kontrolou „police + 100 mm pod deskou“ padá jen při výšce 300.

## Rozhodl Code – PS4 (2026-12-19)

Body 1–11 **potvrzené** schválením PS4 (2026-12-19). Další na řadě: **PS5** (AI cesta).

1. Bez změny formátu dat: viditelnost dílu v podrobnostech (`plan.show` z návrhu 4.5) se určuje sama;
   ruční přepis na díl až s editorem (PS6) – pak `SCHEMA_VERSION` +1. Mění se výchozí kresba → náhled.
2. Hrubá = sjednocený obrys všech dílů kromě výřezů a dílů pod lícem hostitele (Revit „Coarse“ = obálka).
3. Střední = obrys + viditelné hrany dílů shora; hrana na obrysu nebo na hraně vyššího dílu se nekreslí
   dvakrát. Jemná = navíc hrany zakryté vyšším dílem čárkovaně (Archicad: skryté nohy pod deskou).
4. Vytažený obrys s osou x / y se kreslí po konvexních kusech (vidět je schod boku křesla); profil po dráze
   jako sjednocení průmětů kusů; zaoblený kvádr se zaoblenými rohy; válec osy x / y jako obdélník.
5. Obrys výřezu čárkovaně od střední vždy (zjednodušení „je-li těleso pod plochou“ z jednotného předmětu 3.4).
6. Díl předmětu na horním líci, který leží celý pod lícem (z ≤ 0), se kreslí jen čárkovaně v jemné a do obrysu
   nepatří (dřez pod deskou je vidět, miska průchodky ne).
7. Kování uložené na bok nebo spodní líc se kreslí jen v jemné (obrys) – jako dosavadní kování skříní.
8. Pohled a řez zůstávají z těles dílů jako u ostatních předmětů (P2): podrobnost se v nich nerozlišuje.
9. Pera jen rolí (obrys / vnitřní / zakryté) → položky grafiky `item.*` (základy 11, 32); test to hlídá.
10. Půdorys se počítá z prvního povoleného uložení šablony (tvar je na šablonu a míry, ne na kus); šablona
    s více uloženími kreslí díly pod lícem podle prvního. Rozlišení podle uložení kusu jen na pokyn.
11. Překrývající se díly stejné výšky: hrana jednoho uvnitř druhého se ve střední kreslí (nelze říct, který
    je nahoře); obrys sjednocení zůstává správný.

## Rozhodl Code – PS5 (2026-12-19)

Body 1–7 odsouhlasené s akceptačním listem (2026-12-19); potvrdí je schválení náhledu.

1. Bez změny formátu dat: obrys z výkresu PDF se při zápisu převede na čísla `[u, v]` – šablona na PDF
   nezávisí (`item-template/sheet-contour.ts`).
2. Odkaz má dosavadní tvar mostu `{"$sheet": {sheet, region, outline | at, frame}}` (jako u stěn a desek).
3. Osa z (půdorys): výkres má čelo dole, kus měří y od zad k čelu → v' = maxY − y a vyboulení oblouků
   změní znaménko; osy x a y beze změny.
4. Otvory obrysu z výkresu se ve vytaženém dílu nevynechávají (PS3 bod 4) – díl se uloží a přijde upozornění.
5. „Snímek“ ve scénáři jádra je `drawing.render`; `app_capture` zůstává v pokynech AI (běží jen v programu).
6. Náhled `nahledy/sablony-ai` místo přepínače (dotaz a pokyny AI přepínač neschová). Po schválení
   `git push origin nahledy/sablony-ai:auto/sablony-ai` a smazání náhledové větve.
7. Popis jazyka (`itemTemplate.language`) se skládá z kódu (funkce, slova, tvary, uložení, meze), takže se
   nerozejde s tím, co jádro umí; test hlídá, že každá funkce vzorce má popis.

## Rozhodl Code – PS8 (potvrzeno uživatelem 2026-12-19)

1. Jedna šablona = jeden soubor `.json`: `{format: "bim-light/item-template", version, template (bez id),
   profiles}`; materiály se nepřenášejí (role nesou jen název, materiál přiřadí projekt).
2. Kreslený profil (blok Editoru 2D) do souboru nejde – export odmítne s radou „přeneste kus schránkou“;
   parametrické profily jsou v souboru, import založí nový nebo použije shodný (název + tvar).
3. Import data jen čte: parser bez `eval`, neznámá pole souboru, šablony i dílu se odmítnou česky s cestou.
4. Oprava schránky (šablona přinese i svůj profil, použitý profil nejde smazat) platí hned; přepínač schová
   jen tlačítka exportu a importu.
5. Šablony projektu (standardy) dostanou část „Šablony předmětů“ hned, dá se odškrtnout; šablona
   s kresleným profilem se přeskočí s hláškou.
6. `item.schedule` je jen dotaz (data pro výkaz); tabulka výkazu přijde s P3.

## KOV – akceptační list (testy `cabinet/handle-custom.test.ts`, scénář `ai/scenario-handle-custom.test.ts`, scéna `samples/vlastni-madla-sample.test.ts`; schváleno 2026-12-19)

1. Vlastní šablona s `mounts: ["front"]` a funkcí `hardware` projde `itemTemplate.evaluate` i `create`;
   `front` s jiným uložením nebo s jinou funkcí = chyba s radou.
2. `cabinet.setSpace {handle: {typeId}}` s oblým třmenovým madlem → všechna dvířka přihrádky ho mají v 3D,
   pohledu i řezu podle těles šablony (oblouk zůstane obloukem), poloha jako madlo J5.
3. Poloha jako J5: `orient: horizontal` madlo otočí o 90°, `place` + `edge`, `side`; tah myší v editoru skříně.
4. Výpis kování po typu („Třmen oblý 128“ vedle „Madlo rozteč 160 mm“); `cabinet.parts` vrací `typeId`.
5. Úprava šablony změní všechna madla typu; odebrání `front` u používané šablony a smazání typu / šablony
   použité jako úchytka se odmítne s počtem skříní.
6. `item.place` šablony s uložením na čelo = chyba s radou.
7. AI: `itemTemplate.language` popisuje `front` a osy úchytky; pokyny AI odstavec „Vlastní madlo“; krok
   scénáře „AI udělá oblé madlo z popisu a dá ho na dvířka“ = jeden krok Zpět.
8. Panel skříně nabídne i vlastní madla projektu; ukázka `?ukazka=vlastni-madla`, nápověda v `prvky/predmety.md`.

## Rozhodl Code – KOV (schváleno 2026-12-19)

1. Nové uložení `front` („na čelo“) – obdoba vnořené sdílené rodiny kování v Revitu / objektu kování
   v Archicadu: typ šablony se vybírá v pravidle čela skříně, kus se neukládá.
2. `front` je jediné uložení šablony a vyžaduje funkci `hardware` (IFC IfcDiscreteAccessory, výpis kování).
3. Osy jako u vestavěných úchytek J5: x = šířka, y = délka po čele, z = odstup od líce ven; střed obálky
   x / y sedí na místě úchytky. Svisle = y nahoru, vodorovně = otočeno o 90°.
4. Vlastní úchytka se umisťuje jako madlo (natočení, nahoře / uprostřed / dole, od hrany); lišta po celé
   hraně z vlastní šablony až později (fronta).
5. Je-li vlastní úchytka větší než čelo, kreslí se celá (tvar se neořezává) a příkaz vrátí upozornění.
6. Řádek kování = jméno typu (J5 bod 6), sčítá se po typu.
7. Panel nabídne vlastní typy úchytek, jen když v projektu jsou; volba „na čelo“ v editoru šablon až s PS6.
8. Přenos skříně s vlastním madlem do jiného projektu dělá PS8 (šablony projektu); KOV do něj nesahá.
9. Mění se formát dat (nová hodnota `mounts`) a AI cestu přepínač neschová → náhled `nahledy/vlastni-madla`,
   `SCHEMA_VERSION` +1, bez přepínače `?flags=`.

## PS6 a PS7 – editor šablon (schváleno uživatelem a zapnuto natrvalo 2026-12-22)

Hotové podle schválené makety `docs/maketa-editor-sablon.md`, varianta A. Ukázka `?ukazka=editor-sablon`, nápověda
`docs/napoveda/prvky/editor-sablon.md`. Formát dat se nemění.

### Rozhodl Code (schváleno 2026-12-22)

1. Prázdná nová šablona se uloží s nulou dílů; vložit kus z ní jde až s prvním dílem.
2. Zkoušené hodnoty měr a nedopsaný chybný vzorec jsou jen stav okna, do projektu se nezapisují.
3. „V půdorysu“ u dílu je jen ke čtení („podle polohy“) – jiná volba by měnila formát dat.
4. Materiály patří typu předmětu, ne šabloně; bez typu v projektu sekce ukáže jen skupiny.
5. Vybraný díl s vlastními čísly má v kresbě řadu kót jen pro sebe (maketa A7).
6. Obrys dílu se kreslí v Editoru 2D do dočasného bloku; Hotovo ho převezme a smaže, celé je to jeden krok Zpět.
   Otvor v obrysu se odmítne s radou přidat díl Výřez.
7. Hotovo beze změny kresby nechá v obrysu původní vzorce.
8. Knihovna programu šablony předmětů zatím nenese, proto je vstup z knihovny oddíl „Vlastní šablony“
   (šablony tohoto projektu) v kartě Nábytek.
9. Druhy dílů se berou z registru; neznámý druh se ukáže jen ke čtení.
10. Pracovní kresba obrysu, která zbyla po obnovení stránky nebo uložení uprostřed kreslení, se při otevření
    projektu zahodí; díl má obrys z posledního Hotovo.
11. Jméno nové míry do vzorců se odvodí z jejího názvu („Odsazení (nohy)“ → `odsazení_nohy`); jde přejmenovat.
12. Volba Číslo zapíše hodnotu pro výchozí míry, ne pro právě zkoušené.

## Předávka pro PS2

Vše z `@bim-light/core` (soubor `packages/core/src/item-template/index.ts`):
- `parseFormula(text | číslo)` → strom nebo `FormulaError` (nikdy nevyhodí, mezipaměť podle textu).
- `evaluateNumber(vzorec, scope)` → číslo nebo `FormulaError`; `scope` je `Map` jméno → hodnota. Pro `repeat`
  přidej do scope `i` (0…n−1) a `n`; jména jsou vyhrazená, takže nekolidují s mírami.
- `validateParams(params)` kontroluje definici měr (cesty `params[i].pole`), `resolveMeasures(params, hodnoty)`
  vrací `{values, issues, adjusted}`; `evaluateRelations(params, derived, checks, hodnoty)` vrací
  `{values, issues, failed}` (vztahy v pořadí závislostí, kruh hlášen jako `a → b → a`).
- Chyby: `FormulaIssue {path, message, at?}`, `issueOf(path, chyba)`, `formatIssue` → text pro AI i UI
  (`parts[2].dx: neznámá míra „šířkaa“ – myslel jste „šířka“? (znak 5)`).
- Limity `MAX_*` v `formula/limits.ts`; díly / repeat / tělesa hlídá PS2 v evaluate šablony.
