// Posuvné dveře skříně (zadání koordinátora 2026-12-18, Rozhodl Code STAV-nabytek-atyp „posuvné dveře“).
// Truhlářská praxe (kování typu Hettich SlideLine / TopLine, Sevroll): křídla jedou ve dvou (nebo třech)
// kolejích za sebou, sousední křídla se překrývají (výchozí 30 mm). Montáž mezi boky = kolejnice na dně
// a pod stropem, vnitřek (police, příčky, vnitřní zásuvky) ustoupí za zónu kolejí; před korpusem = křídla
// přes boky, korpus stojí za zónou kolejí. Křídlo = dílec s klíčem `slide:<i>` (deska čel, nebo zrcadlo /
// sklo v hliníkovém rámu – rám je kování). Kování do výpisu: kolejnice, vozíky, vodítka, rámy.
import type { Ctx } from './corpus.ts';
import { roleThickness } from './roles.ts';
import type { Gen } from './spaces.ts';
import type { BoardRole, Cabinet, CabinetSpace, CorpusParams, SlidingDoors, SpaceNode } from './types.ts';

export const SLIDING_DEFAULTS: SlidingDoors = {
  leaves: 2,
  tracks: 2,
  overlap: 30,
  mount: 'inset',
  fill: 'board',
  carrier: 'bottom',
};
export const MIN_LEAVES = 2;
export const MAX_LEAVES = 6;
/** Vůle mezi křídly na sousedních kolejích (mm); rozteč kolejí = tloušťka křídla + vůle. */
export const TRACK_CLEAR = 12;
/** Okraj zóny kolejí před předním a za zadním křídlem (mm). */
export const TRACK_MARGIN = 5;
/** Spodní kolejnice pod křídlem a horní profil nad křídlem (odpočet výšky křídla, mm). */
export const BOTTOM_GAP = 10;
export const TOP_GAP = 30;
/** Nejužší křídlo (mm). */
export const MIN_WING = 300;

/** Křídlo posuvných dveří (generovaný klíč `slide:<i>`). */
export const isSlideWing = (b: { readonly gen?: string | undefined }) => !!b.gen?.startsWith('slide:');
/** Pořadí křídla zleva (0…). */
export const wingIndex = (b: { readonly gen?: string | undefined }) => Number(b.gen?.slice(6) ?? 0);

/** Rozteč kolejí: tloušťka čela + vůle. */
export const trackPitch = (thick: number) => thick + TRACK_CLEAR;
/** Hloubka zóny kolejí od čela skříně (mm). */
export const slideZone = (sl: SlidingDoors, thick: number) =>
  2 * TRACK_MARGIN + sl.tracks * trackPitch(thick);
/** Kolej křídla (0 = zadní): křídla střídají koleje zleva, prostřední ze tří je vpředu. */
export const wingTrack = (sl: SlidingDoors, i: number) => i % sl.tracks;
/** Osa koleje k (lokální y od čela skříně, 0 = zadní kolej). */
export const trackAxis = (sl: SlidingDoors, thick: number, k: number) =>
  TRACK_MARGIN + (sl.tracks - 1 - k) * trackPitch(thick) + thick / 2;
/** Směr posunu křídla při otevírání: krajní ke středu, prostřední oběma směry (0). */
export const slideDir = (sl: SlidingDoors, i: number): -1 | 0 | 1 =>
  i === 0 ? 1 : i === sl.leaves - 1 ? -1 : 0;

/** Otvor pro křídla: mezi boky (od dna po strop bez kolejnic), nebo přes celé čelo korpusu. */
export function slideOpening(p: CorpusParams, s: number, sl: SlidingDoors) {
  const inset = sl.mount === 'inset';
  const x0 = inset ? s : 0;
  const z0 = p.plinth + (inset ? s : 0) + BOTTOM_GAP;
  const top = p.height - (inset ? s : 0) - TOP_GAP;
  return { x0, width: p.width - 2 * x0, z0, height: top - z0 };
}

/** Šířka křídla: (šířka otvoru + (n − 1) · překryv) / n. */
export const wingWidth = (open: number, sl: SlidingDoors) =>
  (open + (sl.leaves - 1) * sl.overlap) / sl.leaves;

const FILL_NAME: Record<SlidingDoors['fill'], string> = {
  board: '',
  mirror: ' – zrcadlo v Al rámu',
  glass: ' – sklo v Al rámu',
};

/** Křídla posuvných dveří (dílce `slide:<i>`); `base` = kontext korpusu (y od čela skříně). */
export function slidingWings(base: Ctx, sl: SlidingDoors): Gen[] {
  const { p, t } = base;
  const o = slideOpening(p, t('carcass'), sl);
  const w = wingWidth(o.width, sl);
  const thick = t('door');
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
    y: trackAxis(sl, thick, wingTrack(sl, i)) - tw / 2,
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

/** Proč posuvné dveře do skříně nejdou; null = v pořádku. */
export function slidingProblem(
  p: CorpusParams,
  t: (r: BoardRole) => number,
  sl: SlidingDoors,
): string | null {
  if (!Number.isInteger(sl.leaves) || sl.leaves < MIN_LEAVES || sl.leaves > MAX_LEAVES)
    return `Počet křídel ${sl.leaves} – posuvné dveře mají ${MIN_LEAVES} až ${MAX_LEAVES} křídel`;
  if (sl.tracks > sl.leaves)
    return `Kolejí ${sl.tracks} je víc než křídel ${sl.leaves} – kolej by zůstala prázdná`;
  const o = slideOpening(p, t('carcass'), sl);
  const w = wingWidth(o.width, sl);
  if (sl.overlap >= w / 2)
    return `Překryv ${sl.overlap} mm je moc velký na křídlo široké ${Math.round(w)} mm`;
  if (w < MIN_WING) return `Křídlo by mělo ${Math.round(w)} mm – nejužší posuvné křídlo je ${MIN_WING} mm`;
  if (o.height < MIN_WING) return `Na posuvné dveře chybí výška (křídlo ${Math.round(o.height)} mm)`;
  const zone = slideZone(sl, t('door'));
  if (p.depth - zone - t('back') < 100)
    return `Hloubka ${p.depth} mm nestačí: zóna kolejí ${zone} mm, za ní aspoň 100 mm vnitřku`;
  return null;
}

/** Kontrola posuvných dveří skříně po změně korpusu (rozměry, šablona); bez posuvných dveří null. */
export const cabinetSlidingProblem = (c: Pick<Cabinet, 'corpus' | 'roles' | 'sliding'>): string | null =>
  c.sliding && c.corpus ? slidingProblem(c.corpus, (r) => roleThickness(c.roles, r), c.sliding) : null;
