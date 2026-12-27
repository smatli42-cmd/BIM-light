// Dočasné kóty nábytku na obrazovce (standard ručního kreslení 2.6): stejné pro každý
// kus, sestavu i náhled vkládaného kusu. Odstupy počítá jádro (furniture-dims), tady se jen kreslí a číslo
// uhýbá popisce kusu a úchopům.
import {
  dimPiece,
  furnitureTagLayout,
  isFootingLabel,
  isTagShape,
  liveDraft,
  ModelLru,
  pieceGaps,
  pieceObstacles,
  previewObstacles,
  pieceOfSelection,
  type DimPiece,
  type FaceMount,
  type Id,
  type Model,
  type Obstacle,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../session/session.ts';
import { boxOf, gapViews, sideOf } from './gap-view.ts';
import { crossView } from './temp-view.ts';
import type { ScreenRect } from './screen.ts';
import type { TempDimView } from './temp-view.ts';
import { cabinetGripViews } from './tools/select/cabinet-ops.ts';
import { sharedEndGripViews } from './tools/select/shared-end-mode.ts';

/** Překážky se počítají jednou na model a kus – při tažení se hýbe jen kus, ne okolí. */
const around = new ModelLru<Obstacle[]>(4);

/** Okolí kusu; co se v náhledu `model` hýbe s ním (společný bok, záda), se měří v nové poloze. */
function obstaclesOf(m: Model, model: Model, p: DimPiece): readonly Obstacle[] {
  const face = p.mount && [p.mount.side, p.mount.host];
  const key = JSON.stringify([p.storeyId, [...p.own], face]);
  return previewObstacles(
    m,
    model,
    p,
    around.take(m, key, () => pieceObstacles(m, p)),
  );
}

/** Popisky nábytku podlaží a úchopy vybraného kusu – číslo kóty je nezakryje. */
function blockers(s: Session, m: Model): ScreenRect[] {
  const tags = Object.values(m.drafts).flatMap((d) => {
    if (d.owner.kind !== 'storey' || d.owner.storeyId !== s.storeyId || !isTagShape(d.shape)) return [];
    if (isFootingLabel(d)) return [];
    const { shape } = liveDraft(m, d);
    if (!isTagShape(shape)) return [];
    return furnitureTagLayout(shape, s.view.scale).areas.map((a) =>
      boxOf(a.map((p) => s.viewport.toScreen(p))),
    );
  });
  const grips = [...(cabinetGripViews(s) ?? []), ...(sharedEndGripViews(s) ?? [])];
  return [...tags, ...grips.map((g) => ({ x: g.at.x - 6, y: g.at.y - 6, w: 12, h: 12 }))];
}

const pieceViews = (s: Session, model: Model, key: string, p: DimPiece): TempDimView[] =>
  gapViews(s, key, pieceGaps(p, obstaclesOf(s.model, model, p)), blockers(s, model));

/** Dočasné kóty vybraného kusu nebo celé sestavy; null = výběr není jeden kus nábytku. */
export function furnitureTempViews(s: Session, model: Model): TempDimView[] | null {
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

/** Odstup kóty šířky před čelem náhledu (px). */
const WIDTH_OFF = 26;

/** Kóta šířky před čelem vkládaného kusu (maketa menu nábytku, scéna Nový kus). */
export function ghostWidthView(s: Session, outline: readonly Vec2[]): TempDimView | null {
  const [from, to] = outline;
  if (!from || !to) return null;
  const value = Math.hypot(to.x - from.x, to.y - from.y);
  if (!value) return null;
  const dir = { x: (to.x - from.x) / value, y: (to.y - from.y) / value };
  const off = -s.viewport.px(WIDTH_OFF);
  const move = (p: Vec2) => ({ x: p.x - dir.y * off, y: p.y + dir.x * off });
  return crossView(
    s,
    {
      ...{ kind: 'outline', side: 'y-', own: null, other: { outline: 'cabinet', ownerId: 'new' } },
      ...{ from: move(from), to: move(to), dir, value, parallel: true },
    },
    { x: -dir.y, y: dir.x },
    { key: 'new-width' },
  );
}

/** Dočasné kóty náhledu při vkládání skříně a předmětu. */
export function ghostTempViews(s: Session, g: GhostPiece): TempDimView[] {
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
