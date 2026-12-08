# Stav – jednotné nastavení zobrazení (NZ)

Návrh: `docs/navrh-nastaveni-zobrazeni.md` (+ `-soupis.md`, `-pruzkum.md`). Rozhodnutí uživatele 2026-12-08:
**každý styl má jednu sadu hodnot položek; podrobnost je jen předloha továrních hodnot; styl ukládá jen odchylky.**
Scéna `?ukazka=nastaveni-zobrazeni`, nápověda `docs/napoveda/anotace/nastaveni-zobrazeni.md`.

## Hotovo

### NZ1 – jádro a významy čar (2026-12-08)

- **Katalog položek kresby** (`style/items/catalog.ts`): položka = klíč `druh.název`, skupina, název, tovární
  viditelnost podle podrobnosti, význam čáry. Každý druh prvku má svůj `<druh>/draw-items.ts`.
- **Významy čar jsou data:** řez, pohled, vrstvy, nad řezem, zakryté, osa, rovina řezu, hranice. Úplná tabulka
  v projektu (`display.lineMeanings`), styl ukládá jen odchylky (`style.lineMeanings`). Konstanty `LINE_USE`
  a `ABOVE_PEN` jsou pryč (`line-type/uses.ts` smazán) – vyřízen nález U1-1.
- **Funkce grafiky zná položky:** generátor dostane `ElementGraphics { effect, item(klíč) }`; `item` vrátí pero,
  barvu a typ čáry, nebo `null` (položka je vypnutá). Hodnota prochází šesti patry: katalog → styl → pravidlo
  grafiky → pohled → přepis prvku v projektu → přepis prvku v pohledu. „Proč“ řekne patro i pro položku.
- **Úložiště:** `style.items`, `style.lineMeanings`, `view.local.items`, `effect.items` u pravidel a přepisů.
  Migrace projektu 78 → 79 (staré `parts` → `items`), balíček zobrazení 12 → 13.
- **Příkazy:** `display.setItems` (styl nebo pohled), `display.resetItems` (položky, skupina, významy čar),
  `display.setLineMeanings` (projekt nebo styl). **Dotazy:** `display.items`, `display.compare` (styly vedle sebe),
  `element.graphics` vrací `items` s důvodem. Staré `style.setParts` / `view.setParts` fungují dál (zapisují do
  `items`), zruší je NZ7.
- **Převod generátorů:** čáry nad a pod rovinou řezu, osy, zakryté hrany a čáry řezu (stěna, deska, prostup,
  střecha, trám, otvor, schodiště, zábradlí, místnost, řez) berou vzhled z položek. Kresba se nezměnila
  (zlaté snímky před převodem a po něm shodné).
- **Zlaté snímky kresby** (`tools/golden-drawings.test.mjs`, `tools/vzory/zlate-snimky.json`): otisk každého
  půdorysu, řezu a pohledu všech ukázek v každém stylu. **Změněný i chybějící otisk je chyba.**
- **Ráčna ESLint** (`tools/display-ratchet.*`): v generátorech nesmí přibýt pevné pero, pevný typ čáry ani
  podmínka na podrobnost. Dnešní stav: 26 souborů, 40 míst; počet smí jen klesat.
- **Okno Nastavení zobrazení** (Zobrazení ⋯, horní lišta ⚙, panel Vrstvy): skupiny vlevo, tabulka se styly
  vedle sebe nebo „Tento pohled“, detail buňky (vidět, pero, typ čáry, proč), tečka „upraveno“, obnovit buňku,
  skupinu nebo sloupec, hledání, „jen upravené“. Celé se generuje z katalogu, zapisuje jen příkazy registru.
- Scénář AI `ai/scenario-display-items.test.ts`, e2e `apps/web/e2e/nastaveni-zobrazeni.spec.ts`, dům: Studie
  kreslí čáry nad řezem perem 3.

## Rozhodl Code (k potvrzení)

Řídil jsem se body 1–16 a částí 9 návrhu. K tomu při práci:

1. **Klíče 14 dřívějších podprvků se nepřejmenovaly** (např. `window.planHardware`); migrace jen přesouvá
   `parts` → `items`. V katalogu mají příznak `quick` (rychlé přepínače v Zobrazení ⋯).
2. **Položka bez čáry** (kóta okna, popis) má jen viditelnost; pero a typ čáry okno u ní nenabízí.
3. **Tovární významy čar = dnešní kresba:** nad řezem pero 5 čerchovaná se dvěma tečkami, zakryté pero pohledu
   čárkovaná, osa pero vrstev čerchovaná, rovina řezu pero pohledu čerchovaná, hranice pero vrstev čárkovaná.
4. **`display.setItems` má cíl styl nebo pohled.** Pravidlo a přepis prvku nesou položky ve svém efektu
   (`effect.items`, příkazy `rule.*` a `element.setGraphicOverride`); přímý cíl pravidlo / prvek až NZ7.
5. **Styl ukládá jen to, co bylo nastaveno;** `null` v příkazu (celá položka, jedna vlastnost, jedna volba) vrací
   výchozí. Hodnota nastavená shodně s tovární se sama nemaže (zůstane „upraveno“, dokud ji uživatel neobnoví).
6. **Sloupec tabulky projektu se jmenuje „Tabulka projektu“** (styl se může jmenovat „Projekt“).
7. **Podpěry schodiště (zakryté a nad řezem) jsou od střední podrobnosti z katalogu,** ne z podmínky v generátoru.
8. **Vypnutá čára výšky 1,30 m v podkroví skryje i svůj popis;** vypnutá čára úrovně podlaží v řezu nechá praporek.
9. **Řezané konstrukce zatím berou čáry z efektu prvku** (`CutItem.g`); na položky je převede NZ4.
10. **Zlaté snímky jsou přísné** (nová ukázka bez otisku = chyba), aby nešla přidat scéna mimo hlídání.
11. **Ukázkový dům:** Studie má čáry nad řezem perem 3 (tenčí než Projekt), aby byl rozdíl stylů vidět.
12. **Balíček zobrazení ze starší verze programu nepřepíše významy čar projektu** ani v režimu „nahradit“
    (balíček je nikdy nenesl; z kontroly rozdílu). Balíček z dnešní verze je přenese.
13. **`display.compare` vrací hodnoty podle id stylu** (názvy stylů se mohou opakovat), názvy jsou ve `styles`.

**Návrh doplnění základů (čeká na pokyn, `rozhodnuti-bim-light.md` jsem neměnil):** základ 11 „funkce grafiky
zná položku kresby a vrací její čáru i důvod“; základ 5 „podrobnost je předloha továrních hodnot položek,
styl má jednu sadu hodnot“.

## Otevřené

- `element.setGraphicOverride` umí jen stěny a místnosti (stávající omezení); přepis položky u jiného prvku
  jde zatím jen v pohledu (`view.elementOverrides`). Rozšířit v NZ7.
- Okno: chybí náhled, barva a volby položek (velikosti, úhly), přepínač jednoduché / podrobné, „proč“
  v info boxu – NZ2. Hledání je na vlastním řádku (kosmetické).
- Sloupec „Tento pohled“ = půdorys nebo řez v aktivním okně; ve 3D okně je to podkladový půdorys (3D pohled
  položky kresby nemá). Pohled z listu výkresu zatím vybrat nejde.
- Ráčna: 40 míst v 26 souborech čeká na NZ3–NZ6 (`tools/display-ratchet.json` je seznam práce).
- Podmínku „zakryté stupně jen když je schodiště pod deskou“ nechává `stair.hidden` v generátoru (NZ5).

## Návod pro NZ2–NZ8

**Nová položka.** Do `<druh>/draw-items.ts` přidej řádek (klíč, skupina, název, `visible: ALWAYS | NEVER |
FROM.medium | FROM.fine`, `line: 'projection' | 'above' | …` nebo nic). Okno, dotazy, balíček i nápověda
příkazů ji uvidí samy; `style/items/catalog.test.ts` hlídá jedinečnost klíčů a českých názvů.

**Převod generátoru** (vzor `wall/draw-extras.ts`, `beam/draw.ts`):

```ts
export function drawX(el: X, gx: ElementGraphics, …): Primitive[] {
  const g = gx.effect; // výplně, šrafy a čáry řezu jako dřív
  const axis = gx.item('beam.axis'); // null = položka vypnutá
  if (axis) out.push({ kind: 'line', …, stroke: axis.stroke, ...axis.options });
}
```

Volající předává celé `ElementGraphics` (dřív `.effect`). Podmínka `detail === 'fine'` se smaže a přejde do
katalogu jako `FROM.fine`. Pevné `pen: 2` / `lineType: 'dashed'` nahradí význam čáry u položky.

**Testy.** V testu generátoru použij `plainGraphics(effect, 'medium')` (`style/items/plain.ts`). Změnu položky
ověř přes příkaz a výkres (vzor `style/items/drawing.test.ts`). Název testu začíná
„navrh-nastaveni-zobrazeni / část N: …“.

**Ráčna.** Po převodu souboru spusť `node tools/display-ratchet-count.mjs > tools/display-ratchet.json`
a sniž `MAX_TOTAL` v `tools/display-ratchet.test.mjs`. Soubor bez míst ze seznamu zmizí a ESLint ho hlídá naostro.

**Zlaté snímky.** Převod nesmí kresbu změnit: `npx vitest run tools/golden-drawings` musí projít bez zápisu.
Zapsat nové otisky (`ZLATE_SNIMKY=zapis npx vitest run tools/golden-drawings`) jen když se kresba mění záměrně
nebo přibyla scéna; do commitu napsat, které řádky se změnily a proč.

**Přejmenování nebo rozdělení klíče** (NZ3: okno × dveře): krok migrace projektu (`persistence/migrations.ts`,
nové číslo `SCHEMA_VERSION`, otisky v `persistence/vzory/otisky-migraci.json`) a krok migrace balíčku
(`style/items/migrate-v12.ts` je vzor). Starý klíč v uložených datech nesmí tiše zmizet.

**Volby položek** (NZ3–NZ6: velikosti, úhly, formáty): mechanismus je hotový a prochází všemi patry – v katalogu
`options: { název: { label, description, enum | type + min / max } }` (`ItemOption`), hodnoty v `ItemValue.options`,
generátor čte `gx.item('…')?.options`. Katalog zatím žádnou volbu nemá a okno je nekreslí (obecný formulář, NZ2).

**Pořadí pater a „proč“** jsou v `style/items/resolve.ts`; nové patro se nepřidává.
