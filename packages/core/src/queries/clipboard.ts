// Dotazy pro kopii mezi projekty (docs/STAV-kopie-mezi-projekty.md): balíček z výběru (Ctrl+C, Uložit výběr do
// souboru, most k AI) a náhled vložení – co balíček nese a které typy a materiály se použijí nebo přidají.
import { importPackage, withoutDefinitionDrafts } from '../clipboard/drawings.ts';
import { packSelection } from '../clipboard/pack.ts';
import { readClipPackage } from '../clipboard/read.ts';
import { CLIP_PACKAGE_SCHEMA } from '../commands/edit/clipboard.ts';
import { pickSelection, SELECTION_HELP, SELECTION_PROPS } from '../commands/edit/move-copy.ts';
import { S } from '../commands/schema.ts';
import { withAssemblyDecks } from '../furniture-assembly/deck-items.ts';
import type { Id } from '../ids/index.ts';
import { allItems, kindName, selectionByKind } from '../rules/items.ts';
import type { SelectionIds } from '../transform/types.ts';
import { withOwnWorktops } from '../worktop/transform.ts';
import { defineQuery } from './types.ts';

export const clipboardPack = defineQuery<SelectionIds & { ids?: Id[] }, unknown>({
  name: 'clipboard.pack',
  label: 'Výběr do balíčku',
  description:
    'Balíček výběru pro vložení do jiného projektu (clipboard.paste): vybrané prvky s otvory ve stěnách ' +
    'a zábradlím schodišť a všechny jejich typy, skladby, materiály, šrafy a sady pravidel. ids = id prvků ' +
    'libovolného druhu (nebo klíče výběru jako u selection.copy). Okno bez stěny nebo zábradlí bez ' +
    'schodiště odmítne; kóta bez svých prvků se vynechá, vršek k desce mimo výběr se změní na pevnou výšku. ' +
    SELECTION_HELP,
  group: 'Úpravy',
  params: S.object({ ...SELECTION_PROPS, ids: { type: 'array', items: S.id } }, []),
  examples: [{ ids: ['STAIR_ID'] }, { wallIds: ['WALL_ID'], openingIds: ['OPENING_ID'] }],
  run(m, p) {
    const own = pickSelection(p);
    const byKind = selectionByKind(m, p.ids ?? []);
    const sel: Record<string, Id[]> = { ...own } as Record<string, Id[]>;
    for (const [k, v] of Object.entries(byKind)) sel[k] = [...new Set([...(sel[k] ?? []), ...(v ?? [])])];
    // Celá linka jde i s deskou, věcmi na ní, spotřebiči a digestoří – stejně jako kopie v projektu.
    return packSelection(m, withAssemblyDecks(m, withOwnWorktops(m, sel)));
  },
});

export const clipboardInspect = defineQuery<{ package: unknown }, unknown>({
  name: 'clipboard.inspect',
  label: 'Náhled vložení z jiného projektu',
  description:
    'Co balíček z clipboard.pack nese (zdrojový projekt, počet prvků po druzích) a co se při vložení do ' +
    'tohoto projektu stane s definicemi: reuse = typ / materiál už v projektu je a použije se, add = přidá se, ' +
    'rename = přidá se pod novým názvem „Název (2)“ (stejný název, jiný obsah). Model nemění.',
  group: 'Úpravy',
  params: S.object({ package: CLIP_PACKAGE_SCHEMA }, ['package']),
  examples: [{ package: { format: 'bim-light-vyber' } }],
  run(m, p) {
    const pkg = readClipPackage(p.package);
    const counts: Record<string, number> = {};
    for (const it of allItems(withoutDefinitionDrafts(pkg.model))) {
      const name = kindName(it.kind)[0];
      counts[name] = (counts[name] ?? 0) + 1;
    }
    let n = 0;
    const uses = importPackage(m, pkg.model, () => `NOVE_ID_${++n}`).uses;
    return { source: pkg.source, items: counts, definitions: uses };
  },
});
