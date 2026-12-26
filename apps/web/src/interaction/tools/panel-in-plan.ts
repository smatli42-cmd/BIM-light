// Panel v půdorysu projektu (docs/maketa-menu-nabytku.md 6, řádky „Panel na stěnu místnosti“ a „Sedák a opěrák mezi
// skříně“): kurzor u boku nábytku, u stěny nebo v mezeře mezi kusy určí, na čem panel drží. Náhled i příkaz berou totéž
// uložení, takže obrys leží tam, kde panel skončí.
import {
  add,
  betweenState,
  draftItem,
  faceFrame,
  faceMountAt,
  faceUnder,
  facePose,
  gapInPlan,
  mul,
  sideInPlan,
  snapOnFace,
  toFace,
  wallUnder,
  type BetweenMount,
  type FaceHost,
  type FaceMount,
  type FaceSpot,
  type Item,
  type ItemParams,
  type Model,
  type RowGap,
  type Vec2,
} from '@bim-light/core';
import { levelIn } from '../item-placer.ts';

/** Výška středu panelu na stěně nad podlahou (mm); po vložení se mění mírami od hran. */
const ON_WALL = 1200;
/** Hloubka nového sedáku v mezeře (maketa 6.4). */
const SEAT_DEPTH = 450;

export interface InPlan {
  readonly model: Model;
  readonly item: Item;
  readonly mount: FaceMount | BetweenMount;
  readonly params?: ItemParams;
  readonly label: string;
}

export interface PlanAim {
  readonly model: Model;
  readonly storeyId: string;
  readonly template: string;
  readonly params: ItemParams;
  readonly at: Vec2;
  readonly rotation: number;
  /** Dosah k boku a ke stěně, dosah přichycení (mm); 0 = Alt. */
  readonly reach: number;
  readonly tol: number;
}

type Draft = NonNullable<ReturnType<typeof draftItem>>;

const posed = (d: Draft, mount: FaceMount, label: string): InPlan | null => {
  const pose = facePose(d.model, { ...d.item, mount }, mount);
  return pose && { model: d.model, item: { ...d.item, ...pose, mount }, mount, label };
};

function seat(d: Draft, gap: RowGap): InPlan | null {
  const params = { height: Math.min(SEAT_DEPTH, Math.round(gap.y1 - gap.y0)) };
  const mount: BetweenMount = {
    ...{ kind: 'between', cabinets: gap.cabinets, pose: 'seat', offset: 0, fit: 'width' },
    level: levelIn(d.model, gap, 'seat'),
  };
  const item = { ...d.item, params: { ...d.item.params, ...params } };
  const { place, problem } = betweenState(d.model, item, mount);
  if (!place || problem) return null;
  return {
    ...{ model: d.model, mount, params, label: 'Sedák mezi skříněmi' },
    item: { ...item, ...place, mount },
  };
}

function wallSpot(a: PlanAim): FaceSpot | null {
  // Nad skříní nebo stolem u zdi má přednost jejich horní deska.
  if (faceUnder(a.model, a.storeyId, a.at, 'top')) return null;
  const host = wallUnder(a.model, a.storeyId, a.at, a.reach);
  const f = host && faceFrame(a.model, host, 'front');
  if (!host || !f) return null;
  return { host, side: 'front', u: toFace(f, 'front', { ...a.at, z: 0 }).x, v: ON_WALL, seen: 'u' };
}

/** Na čem panel u kurzoru drží; null = u kurzoru nic není. */
export function panelHold(a: PlanAim): InPlan | null {
  const d = draftItem(a.model, a.storeyId, a.template, a.params);
  if (!d) return null;
  const gap = gapInPlan(a.model, a.storeyId, a.at);
  const inGap = gap && seat(d, gap);
  if (inGap) return inGap;
  const side = sideInPlan(a.model, a.storeyId, a.at, a.reach);
  const spot = side ?? wallSpot(a);
  // Výšku půdorys neukazuje: panel drží střed boku nebo výšku na stěně, přichytí se jen po délce.
  const snap = spot && snapOnFace(d.model, d.item, spot, { angle: 0, tol: a.tol, keep: 'v' });
  return snap && posed(d, snap.mount, side ? 'Na bok nábytku' : 'Na stěnu');
}

/** Panel položený na pracovní desku, stůl nebo strop skříně: leží, bod je střed zadní hrany. */
export function panelOnTop(a: PlanAim, host: FaceHost): InPlan | null {
  const d = draftItem(a.model, a.storeyId, a.template, a.params);
  if (!d) return null;
  const item = { ...d.item, point: a.at, rotation: a.rotation };
  const mount = faceMountAt(d.model, item, host, 'top');
  return mount && posed({ ...d, item }, mount, 'Na ploše');
}

/** Střed ležícího panelu pod kurzorem (podle něj se hledá plocha). */
export const lyingCentre = (at: Vec2, rotation: number, height: number): Vec2 => {
  const r = (rotation * Math.PI) / 180;
  return add(at, mul({ x: Math.sin(r), y: -Math.cos(r) }, height / 2));
};
