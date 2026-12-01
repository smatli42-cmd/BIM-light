# Formulář – okna a dveře: co se kreslí kde a kdy

Pokyn uživatele 2026-12-01: místo průběžných nápadů vyplnit tabulku pravidel pro značky oken a dveří
(půdorys, řez, pohled, 3D; jednoduchá značka vs. přesný obraz modelu; otevírání, kování, obložky…).
Tento soubor popisuje obsah; interaktivní stránku k vyplnění z něj dělá koordinátor. Kreslení oken v řezu
čeká na vyplněný formulář.

## Soubory

| Soubor | Obsah |
| --- | --- |
| `formular-okna-dvere.json` | hlavička: zobrazení, podrobnosti, sady hodnot, formát buňky, seznam dílčích souborů |
| `formular-okna-dvere-okna.json` | sekce Okna – 14 položek |
| `formular-okna-dvere-dvere.json` | sekce Dveře – 13 položek |
| `formular-okna-dvere-obecne.json` | sekce Otvory bez výplně (2 položky) a 27 otázek mimo matici |

JSON je rozdělený po sekcích kvůli limitu dokumentů (~40 KB). Generoval ho jednorázový skript; při úpravě
ručně stačí dodržet strukturu níže.

## Struktura

- **Matice „co × kde × kdy“:** položka (řádek) × zobrazení `plan | section | elevation | 3d` × podrobnost
  `coarse` (hrubá ≈ 1:200–1:100, Studie) | `medium` (střední ≈ 1:50, Projekt) | `fine` (jemná ≈ 1:20–1:5).
- **Položka:** `id`, `label`, `cells`, `why` (zdůvodnění výchozích hodnot po zobrazeních), `now` (co BIM-light
  umí dnes), `needsData` (kresba potřebuje nová data v modelu, např. překlad, typ zárubně), `examples`
  (náčrtky SVG k hodnotám: `examples[zobrazení][hodnota]`), `valueSet` (chybí = `show`).
- **Buňka:** `{ show, weight, dash }`; `null` = netýká se.
  - `show` ze sady hodnot: `none` nezobrazit / `symbol` jednoduchá značka / `outline` zjednodušený obrys /
    `model` přesný obraz 3D modelu; ve 3D `none / outline / model`; zvláštní sady `arc` (bez / úsečka /
    čtvrtkruh), `swingMark` (nezobrazit / hlavní směr / všechny), `onoff`.
  - `weight` tenká / střední / silná a `dash` plná / čárkovaná / čerchovaná jsou **relativní** – čísla per
    a mm určuje funkce grafiky a tabulka per (základy 11, 32), ne formulář.
- **Otázky:** `id`, `topic`, `question`, `options` (`id`, `label`, volitelně `svg`), `default`, `why`, `now`.
- **SVG:** `viewBox 0 0 100 100`, černé čáry bez barev (tenká 0,8, střední 1,6, silná 3), nakreslené pro
  tento formulář.
- Výchozí hodnoty = ČSN 01 3420 a obvyklá česká praxe; uživatel mění jen to, s čím nesouhlasí. Vyplněný
  formulář = stejný JSON se změněnými `show / weight / dash` a `default` (koordinátor ho předá session oken).

## Zdroje

- ČSN 01 3420 Výkresy pozemních staveb – Kreslení výkresů stavební části (2004), anotace
  [tzb-info.cz](https://www.tzb-info.cz/normy/csn-01-3420-2004-07); plný text norma (ÚNMZ) – nebyl k dispozici,
  pravidla podle výkladů níže.
- Výklad pro praxi: [estav.cz – osazení oken a jak se zakreslí](https://www.estav.cz/cz/13491) (ostění řezem
  velmi tlustě, parapety pohledem, výplň schematicky, typ zasklení se v 1:50 nerozlišuje, překlad sklopeně
  tenkou čarou, značka otevírání plně / čárkovaně); [estav.cz – dveře](https://www.estav.cz/cz/13612) (křídlo
  a směr otevírání tlustě, práh nad podlahou jako hrana, příklady normy z roku 2004 už neodpovídají praxi);
  [VUT FAST – čáry, písmo, šrafy](https://www.fce.vutbr.cz/pst/hlavsa.p/AH01_vykresyCaryPismoSrafy.pdf).
- Revit: Detail Level Coarse / Medium / Fine, symbolické čáry jen v pohledu, kde jsou nakreslené,
  podkategorie Plan Swing / Elevation Swing
  ([Autodesk – 2D geometrie v rodině](https://help.autodesk.com/cloudhelp/2023/ENU/Revit-Model/files/GUID-4949A893-E556-4426-AE1D-0BC3C90BF672.htm),
  [podkategorie](https://help.autodesk.com/cloudhelp/2018/ENU/Revit-Customize/files/GUID-55A3626E-D458-48BA-9169-915F53014006.htm)).
- Archicad: Model View Options – podrobnost značek dveří a oken (např. „plné – otevřené křídlo“, „plné
  – dvojité sklo“), čáry otevírání ve 2D a v řezu / pohledu, orientace k závěsům / ke klice
  ([Graphisoft – podrobnost značek](https://help.graphisoft.com/AC/29/INT/_AC29_Help/140_UserInterfaceDialogBoxes/140_UserInterfaceDialogBoxes-40.htm),
  [zobrazení dveří a oken v půdorysu](https://help.graphisoft.com/AC/29/CZE/_AC29_Help/040_ElementsVB/040_ElementsVB-308.htm),
  [čárkované čáry otevírání v pohledech](https://support.graphisoft.com/hc/en-us/articles/35602813633297-How-to-make-opening-lines-of-windows-and-doors-display-as-dashed-lines-in-elevations)).
- Stav BIM-light: `docs/katalog-okna-dvere.md`, `docs/STAV-okna-dvere.md` (Rozhodl Code 1–26),
  `packages/core/src/style/parts.ts` (podprvky kresby ve stylu), `window/plan-draw.ts` (3 podrobnosti).

## Kde se praxe nejvíc liší (rozhodnutí uživatele je tu nejdůležitější)

1. **Přepínání značka ↔ přesný obraz** (`q.prepinani`): BIM-light dnes jen podrobností stylu; Archicad
   předvyplňuje podle měřítka.
2. **Okno pod rovinou řezu** (`q.podRovinou`): dnes čárkovaně stejně jako nad rovinou; podle pravidla
   „vidět shora = plně“ by se změnilo.
3. **Vrchol značky otevírání** (`q.znackaVrchol`): EN 12519 / Revit / Archicad k závěsům, některé výklady
   ČSN uvádí obráceně.
4. **Popiska dveří** (`q.popiskaSirka`, `q.popiskaVyska`): jmenovitý rozměr dveří, průchod, nebo stavební otvor.
5. **Zárubně a překlad** (`needsData`): obložková a bezfalcová zárubeň, obložky, skládací a kyvné dveře
   a překlad v řezu potřebují nová data v typu – rozhodnutí určí rozsah další etapy.
