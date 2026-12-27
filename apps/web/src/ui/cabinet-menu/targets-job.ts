// Cíle „klik rovnou na desku“ (docs/maketa-menu-nabytku.md 3.4–3.6, etapa 3): čalounění celé desky, doplňky, výřez,
// podpěra. Bez výběru dlaždice vezme úkon do ruky a desku ukáže klik; na vybranou desku se to, co nemá co mířit
// (vzor, konzole, trny), dá hned, háčky, lišta, zrcadlo a polička na
// rozumné místo (pokyn uživatele 2026-12-27) a zbytek čeká na místo. Vždycky tentýž příkaz (planBoardJob).
import {
  planOnBoard,
  tableTop,
  type Board,
  type BoardJob,
  type Cabinet,
  type JobPlan,
} from '@bim-light/core';
import { runBoardJob } from '../../interaction/board-placer.ts';
import {
  accessoryJob,
  cutoutJob,
  ledJob,
  rowJob,
  softJob,
  supportJob,
} from '../../session/board-job-draft.ts';
import { placeToolOf } from '../../session/item-place-tool.ts';
import { menuOf, openMenuPage } from '../../session/cabinet-menu.ts';
import type { Session } from '../../session/session.ts';
import { faceOfBoard } from '../item-place/face-names.ts';
import { take } from '../item-place/take.ts';
import { pickedSpacesOf } from '../../session/cabinet-board.ts';
import { pickedBoard, spacesAt } from './ctx.ts';
import { cabinetFeet, onPlain, onShape, SLED, togglePlain, toggleShape, TURNED, type Feet } from './feet.ts';
import { FN, type FnId } from './fn-texts.ts';
import { BENT, type SOFT_KEYS } from './own-parts.ts';
import { ledSpaces } from './led-spaces.ts';
import type { Ctx, Target, Targets } from './targets.ts';

/** Vybraná deska; u stolu bez výběru deska stolu. */
export const boardOf = ({ c }: Pick<Ctx, 'c'>) =>
  pickedBoard(c) ?? (c.kind === 'table' ? tableTop(c) : undefined);

const hard = (b: Board) => b.role === 'glass' || b.role === 'mirror';
/** Patří úkon na tuhle desku? */
export function jobFits(j: BoardJob, b: Board): boolean {
  const flat = b.orientation === 'flat';
  if (j.kind === 'cutout' || j.kind === 'graphic') return true;
  if (j.kind === 'soft') return !hard(b);
  if (j.kind === 'support') return flat;
  if (j.kind === 'accessory') return !flat && !hard(b);
  if (j.fitting === 'led') return b.role !== 'mirror';
  return j.fitting === 'hook' || j.fitting === 'hangerRail' ? !flat && !hard(b) : flat;
}

/** Příkaz úkonu, který na desce nemá co mířit; null = místo ukáže klik. */
function noAim(c: Cabinet, b: Board, j: BoardJob) {
  const at = { cabinetId: c.id, host: b.id };
  if (j.kind === 'soft') {
    const { template, materials, thickness, inset } = j;
    const part = { template, ...(materials && { materials }) };
    return { ...at, kind: 'upholstery', part, thickness, ...(inset && { inset }) };
  }
  if (j.kind !== 'fitting' || j.fitting === 'hook' || j.fitting === 'hangerRail') return null;
  // Na svislé desce ukáže klik, na které straně pásek povede.
  if (j.fitting === 'led' && b.orientation !== 'flat') return null;
  return { ...at, kind: j.fitting, ...(j.template && { part: { template: j.template } }) };
}

/** Věc, která jde na vybranou desku hned; `place` ji nechá umístit myší. */
const HUNG: ReadonlySet<string> = new Set(['hook', 'hangerRail', 'mirror', 'shelf']);
const hung = (j: BoardJob) =>
  HUNG.has(j.kind === 'fitting' ? j.fitting : j.kind === 'accessory' ? j.accessory : '');

/** Co klik na dlaždici udělá s vybranou deskou; null = úkon jde do ruky. */
function atOnce(s: Session, c: Cabinet, b: Board, j: BoardJob): Pick<JobPlan, 'command' | 'problem'> | null {
  if (hung(j)) return planOnBoard(s.model, c, b, j);
  const params = noAim(c, b, j);
  return params && { command: { name: 'cabinet.addFitting', params }, problem: null };
}

interface JobTile {
  readonly tile: string;
  readonly name: string;
  readonly job: (s: Session) => BoardJob;
}

/** Dlaždice úkonu; použije ji i vlastní vzor a vlastní konzole z projektu. */
export const jobTarget = ({ tile, name, job }: JobTile): Target => {
  /** Úkon do ruky. Podpěra se umísťuje v pohledu zepředu; ostatní na vybrané desce rozvinuté čelem. */
  const hold = (x: Ctx) => {
    const { s, c } = x;
    const [b, j] = [boardOf(x), job(s)];
    const face = b && j.kind !== 'support' ? faceOfBoard(c, b) : null;
    take(s, c, { tile, template: '', name, params: {}, job: j, face });
  };
  return {
    can: (x) => {
      const b = boardOf(x);
      return !b || jobFits(job(x.s), b);
    },
    on: ({ c }) => placeToolOf(c.id)?.tile === tile,
    run: (x) => {
      const { s, c } = x;
      const [b, j] = [boardOf(x), job(s)];
      const plan = b && atOnce(s, c, b, j);
      // Druhý klik na úkon v ruce ho odloží.
      if (!b || !plan || placeToolOf(c.id)?.tile === tile) return hold(x);
      if (plan.problem) return s.toast(plan.problem, 'bad');
      runBoardJob(s, c.id, j, { boardId: b.id, command: plan.command });
    },
    place: hold,
    canPlace: (x) => !!boardOf(x) && hung(job(x.s)),
  };
};

const fn = (tile: FnId, job: JobTile['job']): Target =>
  jobTarget({ tile, name: FN[tile].name.replace(/\u00ad/g, ''), job });

const soft = (tile: FnId, key: (typeof SOFT_KEYS)[number]) =>
  fn(tile, (s) => softJob(s, `upholstery-${key}`));

/** Kolečka, nožky, noha nebo podnož z AI pod dnem; druhé kliknutí je odebere. */
const feet = (on: (f: Feet) => boolean, run: (f: Feet) => boolean): Target => ({
  can: ({ c }) => !!c.corpus,
  on: ({ s, c }) => on(cabinetFeet(s, c)),
  run: ({ s, c }) => {
    // Z palety a z hledání otevře i stránku s mírami.
    if (run(cabinetFeet(s, c)) && menuOf(c).page !== 'sokl') openMenuPage(s, c, 'sokl', 'pridat');
  },
});
const under = (kind: 'caster' | 'foot') =>
  feet(
    (f) => onPlain(f, kind),
    (f) => togglePlain(f, kind),
  );
const shaped = (kind: 'foot' | 'base', template: string) =>
  feet(
    (f) => onShape(f, template),
    (f) => toggleShape(f, kind, template),
  );

/** Vybrané přihrádky dostanou pásek hned, každá svůj; přesné místo ukáže zaměřovač. */
const ledTarget = (own: Target): Target => ({
  ...own,
  run: (x) => {
    const paths = pickedSpacesOf(x.c.id).length ? spacesAt(x.c, true) : null;
    if (paths && placeToolOf(x.c.id)?.tile !== 'led') ledSpaces(x.s, x.c, paths);
    else own.run(x);
  },
  canPlace: (x) => pickedSpacesOf(x.c.id).length > 0,
});

export const JOB_TARGETS: Targets = {
  vyrez: fn('vyrez', cutoutJob),
  trojuh: fn('trojuh', supportJob),
  ca_hladke: soft('ca_hladke', 'plain'),
  ca_lem: soft('ca_lem', 'piped'),
  ca_svisle: soft('ca_svisle', 'channels-v'),
  ca_vodorovne: soft('ca_vodorovne', 'channels-h'),
  ca_ctverce: soft('ca_ctverce', 'squares'),
  ca_kosoctverce: soft('ca_kosoctverce', 'diamonds'),
  konzole: fn('konzole', () => ({ kind: 'fitting', fitting: 'bracket' })),
  konzoleV: fn('konzoleV', () => ({ kind: 'fitting', fitting: 'bracket', template: BENT })),
  led: ledTarget(fn('led', ledJob)),
  trny: fn('trny', () => ({ kind: 'fitting', fitting: 'pin' })),
  hacky: fn('hacky', (s) => rowJob(s, 'hook')),
  vesLista: fn('vesLista', (s) => rowJob(s, 'hangerRail')),
  zrcadlo: fn('zrcadlo', (s) => accessoryJob(s, 'mirror')),
  policka: fn('policka', (s) => accessoryJob(s, 'shelf')),
  kolecka: under('caster'),
  nozky: under('foot'),
  nohySoustr: shaped('foot', TURNED),
  podAi: shaped('base', SLED),
};
