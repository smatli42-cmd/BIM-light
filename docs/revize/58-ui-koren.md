# 58 – Sandbox: rozhraní, kořen složky `ui` a kostra aplikace

Rozsah: `apps/sandbox/src/ui/` (kořen) – 31 souborů; k tomu kostra `app/App.tsx`. Cesty jsou od
`apps/sandbox/src/`.

Jak jsem část četl: kostru aplikace, napojení rozhraní na sezení (`use-session.ts`), formulář generovaný ze
schématu, číselné pole a vrstvu nad plátnem (`Overlays.tsx`) řádek po řádku; panely (materiály, vrstvy,
otvor, pohled, výška stěny) na volané příkazy.

Obecně: rozhraní je tenké – každý ovládací prvek volá jeden příkaz registru, formuláře vlastností se generují
ze schémat parametrů z jádra (základ 15), žádný panel nesahá do modelu přímo. Každá část obrazovky je
zabalená do hranice chyb se jménem (základ 35), takže pád jednoho panelu nesloží celou aplikaci.

## Nálezy

**58-1 | ui/use-session.ts:5–9, app/App.tsx (`Windows`), 19 komponent s `useSession` | C | střední | jisté**
Celé rozhraní se překresluje při každém oznámení změny sezení – a to přichází při každém pohybu myši nad
výkresem. `useSession` používá 19 komponent včetně všech hlavních (horní lišta, lišta příkazů, paleta,
info box, panel Obsah, spodní lišta, okna pohledů, 3D okno, otevřené dialogy); každá při pohybu myši znovu
sestaví svůj strom a všechno, co při tom počítá (info box: vlastnosti a kontroly vybraného prvku, 26-2;
panel Obsah: seznam pohledů a řezů; editor typů: náhledy). Virtuální strom pak většinou zjistí, že se nic
nezměnilo, ale výpočet už proběhl. Spolu s 54-1 je to hlavní důvod, proč cena pohybu myši roste s velikostí
projektu.
Návrh: rozdělit oznámení na dva druhy – „změnil se model / výběr / nástroj“ (překreslí panely) a „pohnul se
kurzor“ (překreslí jen plátno, tracker a kartu prvku). Je to změna na jednom místě (`Session.changed`
a `useSession` s parametrem, co komponentu zajímá).

**58-2 | ui/NumberInput.tsx:3–17 | A | nízký | jisté**
Číselné pole zapíše hodnotu jen klávesou Enter. Po Tab nebo kliknutí jinam napsané číslo zmizí bez hlášky
a pole ukáže původní hodnotu; neplatný text (písmena) se zahodí také potichu. V Revitu i Archicadu se
hodnota potvrzuje i opuštěním pole.
Návrh: potvrdit i při opuštění pole (`onBlur`), Esc vrátí původní hodnotu, neplatný vstup zvýraznit.

**58-3 | ui/SchemaForm.tsx:19, 73–83 | B | nízký | jisté**
Formulář ze schématu poznává barvu podle slova „barva“ v českém popisu parametru – stejný vzorec jako 54-3
(chování závisí na textu). Smazané číselné pole pošle příkazu hodnotu 0 (`Number('')`), kterou zachytí až
kontrola rozsahu v jádře, pokud ji schéma má.
Návrh: do schématu přidat výslovný údaj o druhu pole (`format: 'color'`); prázdné číslo neposílat.

**58-4 | session/session.ts:218–229 (`toast`), ui/Overlays.tsx:98–110 | D | nízký | jisté**
Hlášky včetně chybových („příkaz se neprovedl, protože…“) zmizí po 4 sekundách, najednou jsou vidět nejvýš
tři a nikde se neukládají. Důvod odmítnutí si tak uživatel, který se zrovna dívá jinam, už nepřečte.
Návrh: chybové hlášky nechat do zavření nebo dalšího úspěšného příkazu a vést krátký seznam posledních hlášek.

## Bez nálezů

`DrawingParts.tsx`, `ExportIfc.tsx` (viz 48-1), `FloatingDialogs.tsx`, `GroupDialogs.tsx`, `HatchLibrary.tsx`,
`HatchSwatch.tsx`, `HoverCard.tsx`, `LayerMaterials.tsx`, `LayersPanel.tsx`, `LineTypeSwatch.tsx`,
`MaterialsPanel.tsx`, `OpeningPanel.tsx`, `Overlays.tsx` (kromě 58-4), `PetPalette.tsx`, `ScaleDialog.tsx`,
`SegmentMenu.tsx`, `TempFrame.tsx`, `ViewControls.tsx`, `WallFields.tsx`, `WallHeightFields.tsx`,
`WallRoofFields.tsx`, `WallTopSelect.tsx`, `hover-card-data.ts`, `keep-inside.ts` a test, `panel-sizes.ts`,
`theme.ts`, `use-temporary-keys.ts`; `app/App.tsx`.
