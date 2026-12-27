// Cíle skupiny Vnitřek a desek k příčce: příčky, police a tyče klik hned přidá (targets-step.ts), ostatní obrázky a volba
// Umístit myší zapnou nástroj; náhled a vložení řeší cabinet-editor/inside-tool.ts příkazem cabinet.addInside.
import { nodeAt, spacesOf, type Cabinet, type GridPath, type InsideKind } from '@bim-light/core';
import { pickedSpacesOf } from '../../session/cabinet-board.ts';
import { insideToolOf, setInsideTool } from '../../session/cabinet-inside-tool.ts';
import { pickKindOf } from '../../session/cabinet-menu.ts';
import { selectEditorTool } from '../../session/cabinet-tools.ts';
import { each, merge } from '../cabinet-editor/editor-actions.ts';
import { joinNote, joinPickedBars, pickedBars } from './join-label.ts';
import { doubleBars } from '../cabinet-editor/shelf-actions.ts';
import { pickedBoard } from './ctx.ts';
import { step } from './targets-step.ts';
import type { Ctx, Target, Targets } from './targets.ts';

const corpus = ({ c }: Ctx) => !!c.corpus;

/** Nástroj na plochu; druhý klik na stejný obrázek ho vypne. */
function tool(kind: InsideKind | 'join'): Target {
  return {
    can: corpus,
    on: ({ c }) => insideToolOf(c.id)?.kind === kind,
    run: ({ s, c }) => {
      const same = insideToolOf(c.id)?.kind === kind;
      const board = pickedBoard(c);
      selectEditorTool(s, c.id);
      if (!same) setInsideTool(s, c.id, kind, board?.orientation === 'side' ? board.id : undefined);
    },
  };
}

/** Je vybraná přihrádka nebo dělení, které jde sloučit? Bez výběru se klikne na jednu přepážku. */
const pickedSplit = ({ c }: Ctx) =>
  pickedSpacesOf(c.id).some((p) => p.length > 0 || nodeAt(spacesOf(c), p).kind === 'split');

/** Řady, ve kterých vybrané přihrádky leží; dvě přihrádky téže řady ji srovnají jednou. */
function rowsAt(c: Cabinet): readonly GridPath[] {
  const picked = pickedSpacesOf(c.id);
  const row = (p: GridPath) => p.slice(0, -1).join();
  const rows = picked.filter(
    (p, i) => picked.findIndex((q) => row(q) === row(p) && !!q.length === !!p.length) === i,
  );
  return rows.length ? rows : [[]];
}

const join = tool('join');

export const INSIDE_TARGETS: Targets = {
  pricka: step('divider', tool('divider')),
  policeP: step('fixedShelf', tool('fixedShelf')),
  kratka: tool('shortDivider'),
  vice: tool('several'),
  policeN: step('shelf', tool('shelf')),
  policeCast: tool('shortShelf'),
  policeV: step('pullout', tool('pullout')),
  tyc: step('rail', tool('rail')),
  tyc2: step('railPair', tool('railPair')),
  tycV: step('railPullout', tool('railPullout')),
  volna: tool('freeBoard'),
  policeL: tool('boardLeft'),
  policePr: tool('boardRight'),
  policeObe: tool('boardBoth'),
  srovnat: {
    can: corpus,
    run: ({ s, c }) =>
      each(s, 'Srovnat na stejné', rowsAt(c), (path) =>
        s.run('cabinet.equalizeSpaces', { cabinetId: c.id, path: [...path] }),
      ),
  },
  sloucit: {
    ...join,
    note: joinNote,
    // Vybraná příčka nebo pevná police zmizí hned, jinak se na přepážku klikne.
    run: (x) => (pickedSplit(x) ? merge(x.s, x.c) : pickedBars(x.c).length ? joinPickedBars(x) : join.run(x)),
  },
  zdvojit: {
    ...tool('double'),
    // Vybraná příčka nebo pevná police se zdvojí hned, jinak se na ni klikne.
    run: (x) =>
      pickedBoard(x.c)?.gen?.startsWith('bar:') && ['pricka', 'police'].includes(pickKindOf(x.c) ?? '')
        ? doubleBars(x.s, x.c)
        : tool('double').run(x),
  },
};
