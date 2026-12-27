// Rychlé skládání skříně klikem na ikonu (pokyn uživatele 2026-12-27): klik přidá jednu věc a zbylé srovná, Ctrl nebo
// Shift + klik jednu ubere. Působí na vybranou přihrádku nebo řadu, bez výběru na celou skříň; výběr se nemění, takže
// další klik na tutéž ikonu pokračuje ve stejné řadě. Počítá jádro (cabinet.stepInside).
import {
  frontCellRef,
  nodeAt,
  placeOfPick,
  spacesOf,
  stepCount,
  stepPlaces,
  type Cabinet,
  type GridPath,
  type StepKind,
} from '@bim-light/core';
import { pickedBoardsOf, pickedSpacesOf, pickSpaces } from '../../session/cabinet-board.ts';
import { menuOf, openMenuPage } from '../../session/cabinet-menu.ts';
import { selectEditorTool } from '../../session/cabinet-tools.ts';
import { each } from '../cabinet-editor/editor-actions.ts';
import { frontsAt } from './ctx.ts';
import { openGroup } from './open.ts';
import type { Ctx, Target } from './targets.ts';

/** Vybraný je bok, záda nebo jiný dílec, který k žádné přihrádce nepatří. */
export const PICK_SPACE = 'Nejdřív klikni v kresbě na přihrádku, do které to má přijít.';

/** Vybrané přihrádky nebo přihrádka vybraného dílce; nic vybráno = celá skříň; null = nejde poznat kam. */
function stepPaths(c: Cabinet, kind: StepKind): readonly GridPath[] | null {
  const spaces = pickedSpacesOf(c.id);
  if (spaces.length) return spaces;
  const boards = pickedBoardsOf(c.id);
  const places = boards.flatMap((id) => {
    const p = placeOfPick(c, id, kind);
    return p ? [p] : [];
  });
  if (places.length) return places;
  return boards.length && spacesOf(c).kind === 'split' ? null : [[]];
}

/** Počet na ikoně: kolik jich je v přihrádce nebo řadě, u nestejných přihrádek nejvíc. */
function countOf(c: Cabinet, kind: StepKind): number {
  const paths = c.corpus && stepPaths(c, kind);
  if (!paths) return 0;
  return Math.max(0, ...stepPlaces(c, kind, paths).map((p) => stepCount(c, kind, p)));
}

/** Jeden krok; zmizel-li s deskou i výběr, zůstane vybraná její přihrádka. */
function go({ s, c }: Ctx, kind: StepKind, remove: boolean) {
  const paths = stepPaths(c, kind);
  selectEditorTool(s, c.id);
  if (!paths) return s.toast(PICK_SPACE);
  const picked = pickedBoardsOf(c.id);
  const { tab, page } = menuOf(c);
  const r = s.run('cabinet.stepInside', { cabinetId: c.id, kind, paths, ...(remove && { remove }) });
  const now = s.model.cabinets[c.id];
  if (!r.ok || !now || !picked.length) return;
  const gone = picked.some((id) => c.boards.some((b) => b.id === id) && !now.boards.some((b) => b.id === id));
  if (!gone) return;
  pickSpaces(s, c.id, paths);
  openMenuPage(s, now, page, tab);
}

/** Ikona s krokem; `place` = dosavadní nástroj s náhledem, který věc dá na kliknuté místo. */
export const step = (kind: StepKind, place: Target): Target => ({
  can: ({ c }) => !!c.corpus,
  ...(place.on && { on: place.on }),
  inside: true,
  run: (x) => go(x, kind, false),
  less: (x) => go(x, kind, true),
  count: ({ c }) => countOf(c, kind),
  place: place.run,
});

/** Je celá skříň jedna přihrádka nebo jedna řada rozdělená jen čelem? */
const oneFace = (c: Cabinet) => {
  const n = nodeAt(spacesOf(c), []);
  return n.kind === 'panel' || (n.bar === 0 && n.dir === 'rows');
};

/** Rozdělit jen dvířka: čelo vybrané přihrádky po jedné spáře; čela nezávislá na přihrádkách mají vlastní mřížku. */
export function stepFront(split: Target): Target {
  const free = ({ c }: Ctx) => {
    const board = c.boards.find((b) => b.id === pickedBoardsOf(c.id)[0]);
    return (board && frontCellRef(board)?.grid === 'fronts') || (!!c.fronts && !c.sliding);
  };
  const run = (x: Ctx, remove: boolean) => {
    const { s, c } = x;
    if (!free(x)) {
      const any = pickedSpacesOf(c.id).length || pickedBoardsOf(c.id).length;
      return any || oneFace(c) ? go(x, 'frontSplit', remove) : openGroup(s, c, 'cela');
    }
    if (!remove) return split.run(x);
    const at = frontsAt(c)?.filter((f) => f.path.length);
    if (!at?.length) return s.toast('Čelo není rozdělené, není co ubrat.');
    each(
      s,
      'Sloučit čela',
      at.slice(0, 1).map((f) => f.path),
      (path) => s.run('cabinet.mergeFront', { cabinetId: c.id, path }),
    );
  };
  return {
    can: ({ c }) => !!c.corpus,
    run: (x) => run(x, false),
    less: (x) => run(x, true),
    count: (x) => (free(x) ? 0 : countOf(x.c, 'frontSplit')),
  };
}
