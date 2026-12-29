// Skříně, předměty a pracovní desky v řezu: řezané kusy a pohledové plochy každého kusu. Chce je kresba (stairs.ts)
// i obsah řezu pro popisy skladby a kóty (content.ts). Po změně modelu se přepočítají jen kusy, jejichž vstupy se
// liší – co kus z modelu přečetl, zapisuje výpočet sám (solids-3d/scene-track.ts, stejně jako tělesa ve 3D).
import { cabinetFacts } from '../cabinet/draw-view.ts';
import {
  cabinetSectionCut,
  cabinetSectionProjection,
  sectionCabinets,
  type CabinetProjected,
} from '../cabinet/section.ts';
import { cabinetSectionMarks } from '../cabinet/section-marks.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import { itemFacts } from '../item/draw-view.ts';
import { itemSectionCut, itemSectionProjection, sectionItems } from '../item/section.ts';
import { MODEL_MEMO_LIMIT, ModelLru } from '../memo/model-memo.ts';
import { Recent } from '../memo/recent.ts';
import { countWork } from '../memo/work-counts.ts';
import type { Category } from '../model/categories.ts';
import type { Model } from '../model/types.ts';
import { TrackedCache } from '../solids-3d/scene-track.ts';
import type { ElementFacts } from '../style/conditions.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { worktopFacts } from '../worktop/draw-view.ts';
import { sectionWorktops, worktopSectionCut, worktopSectionProjection } from '../worktop/section.ts';
import { clipMarks, sheetBox } from '../window/view-clip.ts';
import type { CutPiece } from './cut.ts';
import { effectiveFrame, type SectionFrame } from './frame.ts';
import type { Section } from './types.ts';

interface Pieces {
  /** Řezané kusy; v pohledu (fasádě) prázdné. */
  readonly cut: readonly CutPiece[];
  readonly proj: readonly CabinetProjected[];
}
export interface FurnitureInSection extends Pieces {
  readonly id: Id;
  readonly g: ElementGraphics;
}

/** Jak se počítá jeden druh nábytku; vše čte z modelu `m`, který dostane. */
interface Kind<T> {
  /** Kategorie prvků, které výpočet prochází výčtem (šikmina skříně hledá střechy a desky). */
  readonly seen: readonly Category[];
  readonly facts: (m: Model, el: T) => ElementFacts;
  readonly cut: (m: Model, el: T, f: SectionFrame, s: Section, g: ElementGraphics) => CutPiece[];
  readonly proj: (m: Model, el: T, f: SectionFrame, s: Section, g: ElementGraphics) => CabinetProjected[];
}
type El<K> = K extends Kind<infer T> ? T : never;

const CABINET: Kind<Parameters<typeof cabinetFacts>[0]> = {
  seen: ['roof', 'slab'],
  facts: (m, c) => cabinetFacts(c, m),
  cut: cabinetSectionCut,
  proj: cabinetSectionProjection,
};
const ITEM: Kind<Parameters<typeof itemFacts>[1]> = {
  seen: [],
  facts: itemFacts,
  cut: itemSectionCut,
  proj: itemSectionProjection,
};
const WORKTOP: Kind<Parameters<typeof worktopFacts>[0]> = {
  seen: [],
  facts: (_, w) => worktopFacts(w),
  cut: worktopSectionCut,
  proj: worktopSectionProjection,
};

/** Jeden kus nábytku v řezu; `g` = jeho grafika pro kresbu. */
interface Shown<T> {
  readonly el: T & { readonly id: Id };
  readonly g: ElementGraphics;
}

/** Výsledky po kusech pro poslední modely; nezměněný kus se nepočítá znovu. */
class PerPiece<R> {
  private readonly cache = new TrackedCache<R>();

  constructor(private readonly s: Section) {}

  readonly begin = () => this.cache.begin();

  take<K extends Kind<never>>(
    m: Model,
    kind: K,
    { el }: Shown<El<K>>,
    build: (m: Model, f: SectionFrame, g: ElementGraphics) => R,
  ): R {
    const { s } = this;
    const facts = kind.facts as unknown as Kind<El<K>>['facts'];
    return this.cache.take(m, el.id, { key: [el], seen: kind.seen, keep: (_, next) => next }, (x) => {
      countWork('sectionFurniture');
      // Grafika znovu z téhož modelu, ať se zapíše, na čem závisí (podrobnost, položky kresby, přepisy).
      return build(x, effectiveFrame(x.sectionPresets, s), resolveGraphics(x.display, s, facts(x, el)));
    });
  }
}

/** Kolik posledních modelů drží jeden řez: kresba, výběr a náhled úpravy; starší kroky drží historie Zpět. */
const MODELS_PER_SECTION = 4;
/**
 * Kolik posledních podob jednoho řezu: posun obvodové stěny změní čáry automatických pohledů a jejich staré podoby
 * drží historie Zpět. Stejně jako hotová stavba řezu (sectionMemo) – kratší by po posunu počítala všechny kusy.
 */
const VERSIONS = MODEL_MEMO_LIMIT;
/** Kolik řezů (i z dříve otevřených projektů). */
const SECTIONS = 100;

/** Výpočet nad nábytkem řezu, který si pro každý řez pamatuje kusy a pro poslední modely celý výsledek. */
function perSection<R, T>(build: (m: Model, s: Section, pieces: PerPiece<R>) => T) {
  type Own = { readonly pieces: PerPiece<R>; readonly ofModel: ModelLru<T> };
  const known = new Recent<Id, Recent<Section, Own>>(SECTIONS);
  return (m: Model, s: Section): T => {
    const { pieces, ofModel } = known
      .take(s.id, () => new Recent(VERSIONS))
      .take(s, () => ({ pieces: new PerPiece<R>(s), ofModel: new ModelLru<T>(MODELS_PER_SECTION) }));
    return ofModel.take(m, '', () => {
      pieces.begin();
      return build(m, s, pieces);
    });
  };
}

/** Nábytek v řezu: skříně, předměty, pracovní desky v tomto pořadí (výsledek je sdílený, neměnit). */
export const sectionFurniture = perSection<Pieces, readonly FurnitureInSection[]>((m, s, pieces) => {
  const all = <K extends Kind<never>>(kind: K, shown: readonly Shown<El<K>>[]) => {
    const { cut, proj } = kind as unknown as Kind<El<K>>;
    return shown.map((x) => ({
      id: x.el.id,
      g: x.g,
      ...pieces.take(m, kind, x, (own, f, g) => ({
        cut: s.kind === 'section' ? cut(own, x.el, f, s, g) : [],
        proj: proj(own, x.el, f, s, g),
      })),
    }));
  };
  return [
    ...all(
      CABINET,
      sectionCabinets(m, s).map(({ c, g }) => ({ el: c, g })),
    ),
    ...all(
      ITEM,
      sectionItems(m, s).map(({ it, g }) => ({ el: it, g })),
    ),
    ...all(
      WORKTOP,
      sectionWorktops(m, s).map(({ w, g }) => ({ el: w, g })),
    ),
  ];
});

/** Čáry značek jen v šířce a výšce výkresu, stejně jako dílce skříně (za koncem čáry řezu nic není). */
const inSheet = (ps: readonly Primitive[], f: SectionFrame): Primitive[] =>
  ps.flatMap((p): Primitive[] => (p.kind === 'line' ? clipMarks([p], [sheetBox(f)]) : [p]));

/** Značky skříní v řezu a pohledu (cabinet/section-marks.ts) po skříních. */
export const drawCabinetSectionMarks = perSection<Primitive[], Primitive[]>((m, s, pieces) =>
  sectionCabinets(m, s).flatMap(({ c, g }) =>
    pieces.take(m, CABINET, { el: c, g }, (own, f, look) =>
      inSheet(cabinetSectionMarks(own, c, f, s, look), f),
    ),
  ),
);
