// Co udělá klik na funkci v levém panelu nábytku a v paletě zkratek: nástroj na plochu, hned provedená změna, nebo
// stránka s dnešními poli. Funkce bez cíle se v panelu neukáže (přidá ji její etapa, docs/maketa-menu-nabytku.md 5).
import { dimToolOn, toggleDimTool } from '../../session/cabinet-dim-tool.ts';
import { selectEditorTool } from '../../session/cabinet-tools.ts';
import { setLastStep } from '../../session/cabinet-step.ts';
import type { MenuCtx } from './ctx.ts';
import type { FnId } from './fn-texts.ts';
import { BODY_TARGETS } from './targets-body.ts';
import { BOARD_TARGETS } from './targets-boards.ts';
import { FRONT_TARGETS } from './targets-fronts.ts';
import { PLACE_TARGETS } from './targets-place.ts';
import { GRAPHIC_TARGETS } from './targets-graphic.ts';
import { INSIDE_TARGETS } from './targets-inside.ts';
import { JOB_TARGETS } from './targets-job.ts';
import { WORKTOP_TARGETS } from './targets-worktop.ts';

export type Ctx = Pick<MenuCtx, 's' | 'c'>;

export interface Target {
  readonly run: (x: Ctx) => void;
  /** Zapnutý nástroj nebo dnešní stav (modrý rámeček). */
  readonly on?: (x: Ctx) => boolean;
  /** Ctrl nebo Shift + klik a − u obrázku: ubere jednu. */
  readonly less?: (x: Ctx) => void;
  /** Kolik jich ve výběru je; ukáže se u obrázku s −. */
  readonly count?: (x: Ctx) => number;
  /** Umístit myší na přesné místo (nástroj s náhledem). */
  readonly place?: (x: Ctx) => void;
  /** Má Umístit myší u dnešního výběru smysl? Chybí = ano. */
  readonly canPlace?: (x: Ctx) => boolean;
  /** Přidává se dovnitř skříně: kresba se ukáže bez dvířek. */
  readonly inside?: boolean;
  /** Poznámka pod názvem podle dnešního výběru. */
  readonly note?: (x: Ctx) => string | undefined;
  /** Dá se na dnešní výběr a druh kusu použít? Chybí = ano. */
  readonly can?: (x: Ctx) => boolean;
}
export type Targets = Readonly<Partial<Record<FnId, Target>>>;

const DIM: Target = {
  on: ({ c }) => dimToolOn(c.id),
  run: ({ s, c }) => {
    if (!dimToolOn(c.id)) selectEditorTool(s, c.id);
    toggleDimTool(s, c.id);
  },
};

export const TARGETS: Targets = {
  ...INSIDE_TARGETS,
  ...FRONT_TARGETS,
  ...BOARD_TARGETS,
  ...JOB_TARGETS,
  ...GRAPHIC_TARGETS,
  ...PLACE_TARGETS,
  ...WORKTOP_TARGETS,
  ...BODY_TARGETS,
  kota: DIM,
};

/** Klik na obrázek: přidá nebo zapne, s Ctrl či Shiftem (nebo tlačítkem −) ubere jednu. */
export function press(x: Ctx, id: FnId, less: boolean) {
  const t = TARGETS[id];
  if (!t) return;
  setLastStep(undefined, null);
  (less && t.less ? t.less : t.run)(x);
  if (t.count) setLastStep(x.s.model.cabinets[x.c.id], id, t.inside);
  x.s.changed();
}
export const lessKey = (e: Pick<MouseEvent, 'ctrlKey' | 'metaKey' | 'shiftKey'>) =>
  e.ctrlKey || e.metaKey || e.shiftKey;

/** Jde funkce teď použít (má cíl a výběr ji dovolí)? */
export const usable = (x: Ctx, id: FnId) => {
  const t = TARGETS[id];
  return !!t && (t.can?.(x) ?? true);
};
