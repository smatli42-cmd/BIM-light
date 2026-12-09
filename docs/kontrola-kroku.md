# Kontrola kroku – průběžná kontrola kódu

Zavedeno 2026-12-04 na pokyn uživatele místo velkých jednorázových revizí (revize 2026-12-02 a osm opravných
kol trvaly tři dny). Kontrolu dělá pomocník Claude Code `kontrola-rozdilu` (`.claude/agents/kontrola-rozdilu.md`,
model Sonnet, effort medium, jen čte). Tento soubor je jeho kontrolní seznam – jedno místo, pomocník ho čte odtud.

## Kontrola rozdílu na konci balíku (a velké drobnosti)

1. Před sloučením balíku do `main` (u drobnosti jen nad ~100 změněných řádků kódu) session spustí pomocníka
   (nástroj Agent, typ `kontrola-rozdilu`) a předá mu **výchozí commit balíku** (commit, na kterém balík začal;
   `docs/navrh-rychlejsi-prace.md`). Pomocník projde jen `git diff <výchozí>..HEAD`.
2. **Chyby** opraví session hned, ještě v kroku (oprava chyby = nejdřív test, který ji chytí).
3. **Rizika a drobnosti** zapíše do `docs/fronta-nalezu.md` nebo `fronta-nalezu-2.md` (podle oblasti) do své oblasti (ID `R<MMDD>-<n>`).
4. Nález, který se může opakovat, dostane **automatický hlídač** (test nebo pravidlo ESLint), ne jen opravu.
5. Řádek do `docs/modely-chybovost.md` (počet chyb a rizik z kontroly).

Když typ `kontrola-rozdilu` v nástroji Agent není (session ho načte až po svém startu), spusť obecného
subagenta s modelem Sonnet a effortem medium a pokynem: „přečti `.claude/agents/kontrola-rozdilu.md`
a postupuj podle něj; výchozí commit …“.

Pomocník nehledá styl, formát, pojmenování ani velikost souborů – to hlídá `npm run check` (lint, Prettier,
`check:size`, hlídače v `tools/`). Hlásí jen to, co doloží konkrétním místem v rozdílu. Číslo řádku je řádek
v dnešním souboru (ověřený přes Read nebo Grep), ne pozice ve výpisu `git diff`.

**Závažnost:** **chyba** = špatné chování, ztráta nebo poškození dat, porušení závazného pravidla projektu;
**riziko** = selže za určitých podmínek, chybí test rizikové cesty, výkon při pohybu myši; **drobnost** = ostatní.

## Kontrolní seznam – deset opakujících se vzorců revize

Z `docs/revize/99-souhrn.md`, oddíl „Opakující se vzorce“. Každá otázka se klade rozdílu.

1. **Ruční výčty druhů.** Přidává změna nový ruční výčet druhů prvků (pole druhů, `switch`, řada `if` podle
   druhu) místo registru `packages/core/src/rules/`? Přidává nový druh prvku, aniž by ho zapsala do registru?
2. **Zpět.** Volá změna historii (`undo` / `redo`) jinudy než jednou metodou sezení, dělá jedna akce uživatele
   víc kroků Zpět, nebo zapisuje pouhé prohlížení do modelu?
3. **Kopie a odkazy na pořadí.** Kopíruje změna prvek i s tím, co nést nemá (značka generátoru, označení O01,
   vazba na cizí prvek)? Odkazuje nový údaj pořadovým číslem (hrana, rovina, otvor) místo id?
4. **Mazání a „je to použité?“.** Maže, slučuje nebo dělí změna prvek bez navázaných odkazů (kóty, značky,
   výjimky povrchů, vazby, skrytí v pohledech, typy vikýře)? Zná novou vazbu kontrola celistvosti (`model.integrity`)?
5. **Výkon.** Je nová drahá věc (geometrie všech prvků, průchod všech prvků ve smyčce, kopie modelu) počítaná
   při pohybu myši nebo v náhledu příkazu? Má nová mezipaměť klíč jen podle objektu `Model`, který zahodí každý příkaz?
6. **Jedna chyba složí výkres.** Může jeden vadný prvek shodit celý půdorys, řez, 3D, výkaz nebo export IFC?
   Vyhazuje nový kód obyčejnou výjimku tam, kde má být odmítnutí příkazu nebo přeskočení prvku?
7. **Text a volná schémata.** Rozhoduje kód podle českého textu (popisek, role primitiva, název materiálu)?
   Má nový vnořený parametr příkazu ve schématu jen „objekt“ nebo „řetězec“ bez kontroly tvaru (barva, pole)?
8. **Vzhled napevno.** Je v generátoru kresby pevný typ čáry (`'solid'`), barva, tloušťka v mm nebo šrafa
   místo funkce grafiky (základy 11, 32)?
9. **Dvě cesty pro totéž.** Zavádí změna druhou cestu pro něco, co už dělá společná služba (výběr, otvory,
   mazání, obsluha myši a kláves, tělesa 3D, mezipaměť)?
10. **Testy míjejí riziko.** Testuje změna jen šťastnou cestu? Chybí test na starý soubor u migrace, na
    vykreslení ukázky, na celistvost modelu po scénáři AI, na chybu stránky v e2e?

## Pravidla z `CLAUDE.md`, která hlídač neumí

11. **AI:** nová funkce má příkaz v registru, dotaz v `queries/` (když ho AI potřebuje) a krok ve scénáři
    `packages/core/src/ai/scenario*.test.ts`; logika je v jádře, ne v rozhraní.
12. **Oprava chyby:** je v rozdílu test, který by bez opravy padal? Začíná název testu odkazem na zdroj pravidla?
13. **Ukázka:** nová scéna nahoře v `packages/core/src/samples/scenes.ts`, nová funkce i v `samples/house.ts`.
14. **Nápověda:** odstavec v `docs/napoveda/` (co to je, jak na to, typický postup); generované části se nepíšou ručně.
15. **Data:** změna tvaru uložených dat má `SCHEMA_VERSION`, migraci a test migrace.
16. **Stav:** `docs/STAV.md` aktualizovaný, nová rozhodnutí v „Rozhodl Code (k potvrzení)“.

## Malá pravidelná kontrola

Jednou za **zhruba 10 kroků** nebo před přechodem na novou etapu spustí koordinátor (nebo session na jeho
pokyn) stejného pomocníka s jiným rozsahem: **soubory změněné od poslední pravidelné kontroly** (celé soubory,
ne jen rozdíl). Hledá, co rozdíl jednoho kroku nevidí:

- dvě cesty pro totéž, které vznikly v různých krocích;
- souběžné výčty (tentýž seznam druhů, voleb nebo textů na více místech);
- rostoucí soubory a funkce (blízko 250 řádků, funkce nad 50 řádků) – návrh rozdělení;
- výkon: co se přidalo do cesty pohybu myši, náhledu a kresby.

Výsledek: nálezy do `docs/fronta-nalezu.md` / `-2.md`, řádek do `docs/modely-chybovost.md` (krok „pravidelná kontrola“)
a sem nový commit poslední kontroly. Značky v gitu se nepoužívají.

**Poslední pravidelná kontrola:** `8b18f69` (2026-12-04, konec opravných kol 1–8; výchozí hodnota).
