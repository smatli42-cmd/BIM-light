// Co udělá klik na funkci v levém panelu nábytku a v paletě zkratek: nástroj na plochu, hned provedená změna, nebo
// stránka s dnešními poli. Funkce bez cíle se v panelu neukáže (přidá ji její etapa, docs/maketa-menu-nabytku.md 5).
import { dimToolOn, toggleDimTool } from '../../session/cabinet-dim-tool.ts';
import { openMenuPage } from '../../session/cabinet-menu.ts';
import { selectEditorTool } from '../../session/cabinet-tools.ts';
import type { PageId } from './catalog.ts';
import type { MenuCtx } from './ctx.ts';
import type { FnId } from './fn-texts.ts';
import { BOARD_TARGETS } from './targets-boards.ts';
import { FRONT_TARGETS } from './targets-fronts.ts';
import { PLACE_TARGETS } from './targets-place.ts';
import { INSIDE_TARGETS } from './targets-inside.ts';
import { JOB_TARGETS } from './targets-job.ts';
import { WORKTOP_TARGETS } from './targets-worktop.ts';

export type Ctx = Pick<MenuCtx, 's' | 'c'>;

export interface Target {
  readonly run: (x: Ctx) => void;
  /** Zapnutý nástroj nebo dnešní stav (modrý rámeček). */
  readonly on?: (x: Ctx) => boolean;
  /** Dá se na dnešní výběr a druh kusu použít? Chybí = ano. */
  readonly can?: (x: Ctx) => boolean;
}
export type Targets = Readonly<Partial<Record<FnId, Target>>>;

const page = (id: PageId): Target => ({ run: ({ s, c }) => openMenuPage(s, c, id, 'pridat') });
const cabinetOnly = (id: PageId): Target => ({ ...page(id), can: ({ c }) => !!c.corpus });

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
  ...PLACE_TARGETS,
  ...WORKTOP_TARGETS,
  ohyb: page('ohyby'),
  lamely: page('ohyby'),
  listaD: page('profil'),
  listaK: page('profil'),
  sokl0: cabinetOnly('sokl'),
  soklZ: cabinetOnly('sokl'),
  soklP: cabinetOnly('sokl'),
  soklN: cabinetOnly('sokl'),
  soklProf: page('profil'),
  listaL: cabinetOnly('listy'),
  listaP: cabinetOnly('listy'),
  listaN: cabinetOnly('listy'),
  listyV: cabinetOnly('listy'),
  sikmina: cabinetOnly('listy'),
  sikRuc: cabinetOnly('listy'),
  zaklop: cabinetOnly('listy'),
  kota: DIM,
};

/** Jde funkce teď použít (má cíl a výběr ji dovolí)? */
export const usable = (x: Ctx, id: FnId) => {
  const t = TARGETS[id];
  return !!t && (t.can?.(x) ?? true);
};
