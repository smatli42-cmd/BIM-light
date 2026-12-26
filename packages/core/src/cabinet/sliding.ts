// Posuvné dveře skříně (Rozhodl Code STAV-nabytek-atyp „posuvné dveře“, docs/navrh-posuvne-dvere.md): křídla jedou
// ve dvou nebo třech kolejích za sebou, sousední se na šířku překrývají. Kování je v sliding-systems.ts, míry
// v sliding-measures.ts. Křídlo = dílec s klíčem `slide:<i>` (deska čel, nebo zrcadlo / sklo v hliníkovém rámu –
// rám je kování). Kontroly měr jsou v sliding-check.ts, tělesa kolejnic v sliding-tracks.ts.
import type { Ctx } from './corpus.ts';
import { roleThickness } from './roles.ts';
import { leafClear, leafFront, slideMeasures, type SlideMeasures } from './sliding-measures.ts';
import { defaultSystem, slidingSpec } from './sliding-systems.ts';
import type { Gen } from './spaces.ts';
import type {
  BoardRole,
  Cabinet,
  CabinetSpace,
  CorpusParams,
  SlidingCarrier,
  SlidingDoors,
  SlidingMount,
  SpaceNode,
} from './types.ts';

/** Výchozí dveře: dvě křídla ve dvou kolejích, kování podle velikosti skříně. */
export const slidingDefaults = (p: Pick<CorpusParams, 'height'>): SlidingDoors => ({
  ...{ leaves: 2, tracks: 2, overlap: 30, fill: 'board' },
  system: defaultSystem(p),
});
export const MIN_LEAVES = 2;
export const MAX_LEAVES = 6;

/** Křídlo posuvných dveří (generovaný klíč `slide:<i>`). */
export const isSlideWing = (b: { readonly gen?: string | undefined }) => !!b.gen?.startsWith('slide:');
/** Pořadí křídla zleva (0…). */
export const wingIndex = (b: { readonly gen?: string | undefined }) => Number(b.gen?.slice(6) ?? 0);

export const slidingMount = (sl: SlidingDoors): SlidingMount => slidingSpec(sl).mount;
/** Nosná kolejnice: ručně zvolená, jinak podle kování. */
export const slidingCarrier = (sl: SlidingDoors): SlidingCarrier => sl.carrier ?? slidingSpec(sl).carrier;

/** Míry dveří skříně podle tloušťky čel; bez posuvných dveří null. */
export const cabinetSlide = (c: Pick<Cabinet, 'roles' | 'sliding'>): SlideMeasures | null =>
  c.sliding ? slideMeasures(c.sliding, roleThickness(c.roles, 'door')) : null;

/** Kolej křídla (0 = zadní): křídla střídají koleje zleva, prostřední ze tří je vpředu. */
export const wingTrack = (sl: SlidingDoors, i: number) => i % sl.tracks;
/** Směr posunu křídla při otevírání: krajní ke středu, prostřední oběma směry (0). */
export const slideDir = (sl: SlidingDoors, i: number): -1 | 0 | 1 =>
  i === 0 ? 1 : i === sl.leaves - 1 ? -1 : 0;

/** Otvor pro křídla: mezi boky, nebo přes celé čelo korpusu; výška podle kolejnic. */
export function slideOpening(p: CorpusParams, s: number, sl: SlidingDoors, m: SlideMeasures) {
  const inset = slidingMount(sl) === 'inset';
  const clear = leafClear(sl, m);
  const x0 = inset ? s : 0;
  const z0 = p.plinth + (inset ? s : 0) + clear.bottom;
  const top = p.height - (inset ? s : 0) - clear.top;
  return { x0, width: p.width - 2 * x0, z0, height: top - z0 };
}

/** Šířka křídla: (šířka otvoru + (n − 1) · překrytí) / n. */
export const wingWidth = (open: number, sl: SlidingDoors) =>
  (open + (sl.leaves - 1) * sl.overlap) / sl.leaves;

const FILL_NAME: Record<SlidingDoors['fill'], string> = {
  board: '',
  mirror: ' – zrcadlo v Al rámu',
  glass: ' – sklo v Al rámu',
};

/** Křídla posuvných dveří (dílce `slide:<i>`); `base` = kontext korpusu (y od čela skříně). */
export function slidingWings(base: Ctx, sl: SlidingDoors, m: SlideMeasures): Gen[] {
  const { p, t } = base;
  const o = slideOpening(p, t('carcass'), sl, m);
  const w = wingWidth(o.width, sl);
  // Pojistka: vadné rozměry (skříň zmenšená mimo příkaz) nedají křídla s nulovou nebo zápornou délkou.
  if (w <= 0 || o.height <= 0) return [];
  const role: BoardRole = sl.fill === 'board' ? 'door' : sl.fill;
  const tw = t(role);
  return Array.from({ length: sl.leaves }, (_, i) => ({
    role,
    name: `křídlo posuvné ${i + 1}${FILL_NAME[sl.fill]}`,
    gen: `slide:${i}`,
    orientation: 'front' as const,
    x: o.x0 + i * (w - sl.overlap),
    // Zrcadlo a sklo je uprostřed hloubky rámu.
    y: leafFront(sl, m, wingTrack(sl, i)) + (m.leaf - tw) / 2,
    z: o.z0,
    length: w,
    width: o.height,
    thickness: tw,
  }));
}

/** Přihrádky za posuvnými dveřmi: vlastní dvířka a výplně odpadnou, zásuvky zůstanou jako vnitřní (vložené). */
export function behindSliding(n: SpaceNode): SpaceNode {
  if (n.kind === 'split') return { ...n, children: n.children.map(behindSliding) };
  const sp: CabinetSpace = n;
  if (sp.front === 'drawers') return { ...sp, overlay: 'inset' };
  if (sp.front === 'none') return sp;
  const { hinge: _h, ...rest } = sp;
  return { ...rest, front: 'none' };
}
