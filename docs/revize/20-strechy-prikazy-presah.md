# 20 – Příkazy střech, přesah a podbití, stěna pod střechou

Rozsah: `packages/core/src/commands/roof/` (10), `roof-overhang/` (6), `wall-roof/` (11) – 27 souborů.
Příkazy `edit.ts`, `outline.ts`, `type.ts` a `shared.ts` jsou vyhodnocené už v části 19 (nálezy 19-2 až 19-4).
Cesty jsou od `packages/core/src/`.

Obecně: příkazy typů střech sdílejí úpravu vrstev se stěnami a deskami (`typeLayerCommands`), skladba pro
střechu se kontroluje (`use.roof`). Stěna pod střechou se ořezává výpočtem z roviny střechy (nic se neukládá),
vazba je jen odkaz `roofAttach` / `roofBase` a při smazání střechy se zruší.

## Nálezy

**20-1 | wall-roof/attach.ts:35, 86 a wall-roof/underside.ts:52 | C | nízký | jisté**
Tři mezipaměti ořezu stěn střechou jsou klíčované celým objektem `Model`, takže je zahodí každý příkaz
i každý náhled při tažení, i když se střecha ani stěna nezměnila (stejný vzorec jako 11-2 a 12-1).
Návrh: klíčovat podle identity stěny a střechy.

**20-2 | commands/roof/overhang.ts:40 | A | nízký | jisté**
Výchozí materiál podbití se hledá podle názvu „Dřevo“ (stejný vzorec jako 03-4). Po přejmenování materiálu
příkaz `roofType.setOverhang` bez zadaného materiálu skončí chybou „Materiál podbití neexistuje“, i když
dřevo v projektu je. Návrh: hledat podle původu v knihovně (`source.itemId`).

## Bez nálezů

`commands/roof/create.ts`, `storey.ts`, `overhang.ts` (kromě 20-2), `all.ts`; `roof-overhang/zone.ts`,
`clips.ts`, `soffit.ts`, `library.ts`; `wall-roof/attach.ts`, `underside.ts`, `prisms.ts`, `beam-stops.ts`,
`plate-ends.ts`, `plan.ts`, `section.ts`. Pevné barvy, pera ani typy čar v těchto složkách nejsou.
