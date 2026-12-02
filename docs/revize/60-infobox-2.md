# 60 – Sandbox: info box, 2. část

Rozsah: `apps/sandbox/src/ui/infobox/`, soubory `RoofStorey.tsx` až `wall-controls.tsx` – 28 souborů.
Cesty jsou od `apps/sandbox/src/ui/infobox/`, není-li uvedeno jinak. Postup čtení stejný jako v části 59;
panel stěny (`WallInfo.tsx`), značek stěn a místnosti jsem četl řádek po řádku.

## Nálezy

**60-1 | WallInfo.tsx:84–87 a 116–119, WallTags.tsx:47–49 | A | střední | jisté**
Tři úpravy více vybraných stěn posílají příkaz pro každou stěnu zvlášť: tloušťka (`wall.setThickness`),
referenční čára (`wall.setReferenceLine`) a poloha značky (`wallTag.move`). Jedna akce uživatele tak udělá
N kroků Zpět (u 20 stěn dvacetkrát Ctrl+Z) a když se příkaz u některé stěny odmítne (zámek, kóta), zůstane
změna napůl – část stěn změněná, část ne, s řadou chybových hlášek. Všechny ostatní panely to dělají jedním
příkazem se seznamem id; AI stejnou úpravu jedním příkazem udělat nemůže (základ 6 a pravidlo „co jde myší,
jde jedním příkazem“).
Návrh: příkazům přidat `wallIds` / `tagIds` (všechno, nebo nic), případně do opravy sloučit kroky
existujícím `editor.squash`.

**60-2 | ui/layout/AppBar.tsx:191 a 199, interaction/keyboard.ts:44–49, ui/priorities/PrioritiesDialog.tsx:68–69, ui/section/section-tool-key.ts:7–8, ui/window-editor/WindowEditor.tsx:60–61, ui/bottom/groups.tsx:112 | B | střední | jisté**
Zpět a Znovu se volají přímo na editoru (`s.editor.undo()`) ze šesti míst – z tlačítek, z kláves výkresu
a ze tří vlastních obsluh kláves v dialozích a v okně řezu. Jakékoli pravidlo kolem Zpět (nesmí vrátit krok
před vstupem do úprav skupiny – 04-1, nesmí běžet během cvičné lekce – 05-1, má ukončit rozdělaný nástroj –
50-2) by se muselo opravit na všech šesti místech.
Návrh: jedna metoda sezení `undo()` / `redo()` s těmito pravidly; přímé volání editoru z rozhraní zakázat
pravidlem ESLint.

**60-3 | RoomInfo.tsx:79 a 125 | C | nízký | jisté**
Panel místností počítá plochu a výšky každé vybrané místnosti (`roomInfo`, 26-2) při každém vykreslení,
tedy při každém pohybu myši (58-1); u výběru mnoha místností (Ctrl+A) je to znát.
Návrh: řeší 58-1 a mezipaměť z 26-2.

## Bez nálezů

`RoofStorey.tsx`, `RoomFields.tsx`, `RoomLeaderFields.tsx`, `RoomStamp.tsx`, `Section.tsx`,
`SectionFields.tsx`, `SectionInfo.tsx`, `SectionStyle.tsx`, `SlabInfo.tsx`, `SlabLinkSection.tsx`,
`SlabOpeningInfo.tsx`, `SlabRoofSection.tsx`, `TempSection.tsx`, `ToolOptions.tsx`, `WallDisplay.tsx`,
`WallEdits.tsx`, `WallJoins.tsx`, `WallProps.tsx`, `WallTaper.tsx`, `WindowInfo.tsx`, `WindowNewInfo.tsx`,
`WindowTagFields.tsx`, `WindowTypeFields.tsx`, `beam-fields.tsx`, `wall-controls.tsx`.
