// Dočasné kóty z odstupů prvku (jádro temp-dims): kresba stejná pro nábytek, trám i schodiště. Číslo uhýbá
// tomu, co by zakrylo (`taken` – popisky, úchopy, ostatní čísla).
import {
  add,
  mul,
  type GapTarget,
  type OutlineRef,
  type OutlineTempDimension,
  type PieceGap,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../session/session.ts';
import type { ScreenRect } from './screen.ts';
import { crossView, type TempDimView } from './temp-view.ts';

/** Obdélník kolem bodů na obrazovce. */
export const boxOf = (pts: readonly Vec2[]): ScreenRect => {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
};

const hits = (a: ScreenRect, b: ScreenRect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Místa čáry ve společné šířce kusu a souseda (podíl od středu) a strana čísla (nad / pod čarou). */
const PLACES = [0, 0.5, -0.5, 0.8, -0.8, 0.25, -0.25].flatMap((at) =>
  [false, true].map((below) => ({ at, below })),
);

/** Druh obrysu v popisu kóty; ostatní prvky (vpusť, okraj střechy…) vlastní nemají, kótu nejde připnout. */
const OWNER: Partial<Record<GapTarget['kind'], OutlineRef['outline']>> = {
  host: 'cabinet',
  furniture: 'cabinet',
  beam: 'beam',
  stair: 'stair',
  slabOpening: 'slabOpening',
};

const SIDE = { left: 'x-', right: 'x+', front: 'y-', back: 'y+' } as const;

function gapView(s: Session, key: string, g: PieceGap, taken: readonly ScreenRect[]): TempDimView {
  const face = { x: -g.dir.y, y: g.dir.x };
  const dim = (shift: number): OutlineTempDimension => ({
    kind: 'outline',
    side: SIDE[g.side],
    own: null,
    // Tato kóta nejde připnout, odkaz na druhý prvek jen popisuje, k čemu se měří.
    other:
      g.other.kind === 'wall'
        ? { wallId: g.other.id, face: 'ref' }
        : { outline: OWNER[g.other.kind] ?? 'slab', ownerId: g.other.id },
    from: add(g.from, mul(face, shift)),
    to: add(g.to, mul(face, shift)),
    dir: g.dir,
    value: g.value,
    parallel: true,
  });
  const centre = crossView(s, dim(0), face, { key });
  // Čáru, kterou uživatel odtáhl, program už nepřemisťuje.
  if (s.tempOffsets[key] !== undefined) return centre;
  let best = { view: centre, over: taken.filter((r) => hits(r, centre.textRect)).length };
  for (const p of PLACES) {
    if (!best.over) break;
    const v = crossView(s, dim(Math.abs(p.at) * g.span[p.at < 0 ? 0 : 1]), face, {
      key,
      below: p.below,
    });
    const over = taken.filter((r) => hits(r, v.textRect)).length;
    if (over < best.over) best = { view: v, over };
  }
  return { ...best.view, base: g.from };
}

/** Kóty všech odstupů prvku `key`; čísla uhýbají `taken` i sobě navzájem. */
export function gapViews(
  s: Session,
  key: string,
  gaps: readonly PieceGap[],
  blocked: readonly ScreenRect[],
): TempDimView[] {
  const taken = [...blocked];
  return gaps.map((g) => {
    const v = gapView(s, `fd-${key}-${g.side}`, g, taken);
    taken.push(v.textRect);
    return v;
  });
}

/** Strana prvku, ke které kóta patří (z klíče). */
export const sideOf = (v: TempDimView) => v.key.slice(v.key.lastIndexOf('-') + 1);
