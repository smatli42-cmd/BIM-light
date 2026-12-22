// Dočasné kóty nábytku na obrazovce (přepínač docasne-koty; standard ručního kreslení 2.6): stejné pro každý
// kus, sestavu i náhled vkládaného kusu. Odstupy počítá jádro (furniture-dims), tady se jen kreslí a číslo
// uhýbá popisce kusu a úchopům.
import {
  add,
  dimPiece,
  furnitureTagLayout,
  isTagShape,
  liveDraft,
  ModelLru,
  mul,
  pieceGaps,
  pieceObstacles,
  pieceOfSelection,
  type DimPiece,
  type FaceMount,
  type Id,
  type Model,
  type Obstacle,
  type OutlineTempDimension,
  type PieceGap,
  type Vec2,
} from '@bim-light/core';
import { flag } from '../flags.ts';
import type { Session } from '../session/session.ts';
import type { ScreenRect } from './screen.ts';
import { crossView, type TempDimView } from './temp-view.ts';
import { cabinetGripViews } from './tools/select/cabinet-ops.ts';
import { sharedEndGripViews } from './tools/select/shared-end-mode.ts';

/** Překážky se počítají jednou na model a kus – při tažení se hýbe jen kus, ne okolí. */
const around = new ModelLru<Obstacle[]>(4);

function obstaclesOf(m: Model, p: DimPiece): Obstacle[] {
  const face = p.mount && [p.mount.side, p.mount.host];
  const key = JSON.stringify([p.storeyId, [...p.own], face]);
  return around.take(m, key, () => pieceObstacles(m, p));
}

const boxOf = (pts: readonly Vec2[]): ScreenRect => {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
};

const hits = (a: ScreenRect, b: ScreenRect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Popisky nábytku podlaží a úchopy vybraného kusu – číslo kóty je nezakryje. */
function blockers(s: Session, m: Model): ScreenRect[] {
  const tags = Object.values(m.drafts).flatMap((d) => {
    if (d.owner.kind !== 'storey' || d.owner.storeyId !== s.storeyId || !isTagShape(d.shape)) return [];
    const { shape } = liveDraft(m, d);
    if (!isTagShape(shape)) return [];
    return furnitureTagLayout(shape, s.view.scale).areas.map((a) =>
      boxOf(a.map((p) => s.viewport.toScreen(p))),
    );
  });
  const grips = [...(cabinetGripViews(s) ?? []), ...(sharedEndGripViews(s) ?? [])];
  return [...tags, ...grips.map((g) => ({ x: g.at.x - 6, y: g.at.y - 6, w: 12, h: 12 }))];
}

/** Místa čáry ve společné šířce kusu a souseda (podíl od středu) a strana čísla (nad / pod čarou). */
const PLACES = [0, 0.5, -0.5, 0.8, -0.8, 0.25, -0.25].flatMap((at) =>
  [false, true].map((below) => ({ at, below })),
);

const SIDE = { left: 'x-', right: 'x+', front: 'y-', back: 'y+' } as const;

function gapView(s: Session, key: string, g: PieceGap, taken: readonly ScreenRect[]): TempDimView {
  const face = { x: -g.dir.y, y: g.dir.x };
  const dim = (shift: number): OutlineTempDimension => ({
    kind: 'outline',
    side: SIDE[g.side],
    own: null,
    // Kóta nábytku nejde připnout, odkaz na druhý prvek jen popisuje, k čemu se měří.
    other:
      g.other.kind === 'wall'
        ? { wallId: g.other.id, face: 'ref' }
        : { outline: 'cabinet', ownerId: g.other.id },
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

function pieceViews(s: Session, model: Model, key: string, p: DimPiece): TempDimView[] {
  const taken = blockers(s, model);
  return pieceGaps(p, obstaclesOf(s.model, p)).map((g) => {
    const v = gapView(s, `fd-${key}-${g.side}`, g, taken);
    taken.push(v.textRect);
    return v;
  });
}

/** Dočasné kóty vybraného kusu nebo celé sestavy; null = výběr není jeden kus nábytku (nebo vypnutý přepínač). */
export function furnitureTempViews(s: Session, model: Model): TempDimView[] | null {
  if (!flag('docasne-koty')) return null;
  const elementId = pieceOfSelection(model, s.selection.ids());
  const piece = elementId && dimPiece(model, elementId);
  if (!elementId || !piece) return null;
  if (piece.storeyId !== s.storeyId) return [];
  return pieceViews(s, model, elementId, piece).map((v) => ({
    ...v,
    zero: true,
    edit: (value) => s.run('furniture.setDistance', { elementId, side: sideOf(v), value }),
  }));
}

const sideOf = (v: TempDimView) => v.key.slice(v.key.lastIndexOf('-') + 1);

/** Kus u kurzoru, který ještě není v modelu. */
export interface GhostPiece {
  readonly outline: readonly Vec2[];
  readonly angle: number;
  readonly height: number;
  readonly elevation?: number;
  /** Plocha pod kusem, na kterou se položí. */
  readonly host?: FaceMount['host'] | null;
  /** Kus visí pod plochou (zásuvka, žlab). */
  readonly under?: boolean;
}

/** Dočasné kóty náhledu při vkládání skříně a předmětu. */
export function ghostTempViews(s: Session, g: GhostPiece): TempDimView[] {
  if (!flag('docasne-koty')) return [];
  const z0 = (s.model.storeys[s.storeyId]?.elevation ?? 0) + (g.elevation ?? 0);
  const own: ReadonlySet<Id> = new Set();
  const part = { outline: g.outline, z0, z1: z0 + g.height };
  const base: DimPiece = { storeyId: s.storeyId, angle: g.angle, parts: [part], own };
  const side = g.under ? 'bottom' : 'top';
  const piece: DimPiece = g.host
    ? { ...base, mount: { kind: 'face', host: g.host, side, u: 0, v: 0, angle: 0 } }
    : base;
  return pieceViews(s, s.model, 'new', piece);
}
