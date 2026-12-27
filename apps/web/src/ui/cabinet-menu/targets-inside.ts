// Cíle skupiny Vnitřek a desek k příčce: příčky, police a tyče klik hned přidá (targets-step.ts), ostatní obrázky a volba
// Umístit myší zapnou nástroj; náhled a vložení řeší cabinet-editor/inside-tool.ts příkazem cabinet.addInside.
import { nodeAt, spacesOf, type InsideKind } from '@bim-light/core';
import { pickedSpacesOf } from '../../session/cabinet-board.ts';
import { insideToolOf, setInsideTool } from '../../session/cabinet-inside-tool.ts';
import { pickKindOf } from '../../session/cabinet-menu.ts';
import { selectEditorTool } from '../../session/cabinet-tools.ts';
import { merge } from '../cabinet-editor/editor-actions.ts';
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

/** Leží vybraná přihrádka v dělení jen čelem (bez desky)? Takové dělení nemá přepážku ke kliknutí. */
function frontSplit({ c }: Ctx): boolean {
  const [path, more] = pickedSpacesOf(c.id);
  if (!path?.length || more) return false;
  const up = nodeAt(spacesOf(c), path.slice(0, -1));
  return up.kind === 'split' && up.bar === 0;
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
      s.run('cabinet.equalizeSpaces', { cabinetId: c.id, path: [...(pickedSpacesOf(c.id)[0] ?? [])] }),
  },
  sloucit: { ...join, run: (x) => (frontSplit(x) ? merge(x.s, x.c) : join.run(x)) },
  zdvojit: {
    ...tool('double'),
    // Vybraná příčka nebo pevná police se zdvojí hned, jinak se na ni klikne.
    run: (x) =>
      pickedBoard(x.c)?.gen?.startsWith('bar:') && ['pricka', 'police'].includes(pickKindOf(x.c) ?? '')
        ? doubleBars(x.s, x.c)
        : tool('double').run(x),
  },
};
