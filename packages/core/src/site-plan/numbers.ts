// Rozmístění čísel parcel (navrh-situace 6.5): místo z katastru, přisunutí do výřezu, posun rukou a vynechání čísel,
// která by se kryla. Velikost je na papíře, proto rozhoduje měřítko pohledu, ne přiblížení obrazovky.
import { textWidth } from '../drawing/text-width.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Parcel } from '../terrain/types.ts';
import type { View } from '../view/types.ts';
import { planOf } from './backdrops.ts';
import { boxesMeet, boxOf, inBox, planFrame, toPlan, type PlanBox, type PlanFrame } from './frame.ts';
import { innerPoint, insideRings, pointInFrame } from './geometry.ts';

export interface NumberSizes {
  readonly normal: number;
  readonly subject: number;
}

export interface PlacedNumber {
  readonly parcel: Parcel;
  readonly at: Vec2;
  /** Místo bez posunu rukou (z katastru, ve výřezu) – sem míří odkazová čára. */
  readonly origin: Vec2;
  /** Posunuté rukou. */
  readonly moved: boolean;
  /** Kreslit odkazovou čáru: posunuté číslo leží mimo svou parcelu. */
  readonly leader: boolean;
  readonly heightMm: number;
  /** Obálka textu (mm situace). */
  readonly box: PlanBox;
}

export interface NumberLayout {
  readonly shown: readonly PlacedNumber[];
  /** Parcely ve výřezu, jejichž číslo se nevešlo. */
  readonly dropped: readonly Id[];
}

/** Volné místo kolem čísla (násobek výšky). */
const PAD = 0.3;

/** Obálka vodorovného textu s volným místem kolem. */
export const textBox = (p: Vec2, text: string, h: number): PlanBox => {
  const [w2, h2] = [textWidth(text, h) / 2 + PAD * h, h * (0.5 + PAD)];
  return { min: vec(p.x - w2, p.y - h2), max: vec(p.x + w2, p.y + h2) };
};

interface Spot {
  readonly at: Vec2;
  readonly rings: readonly (readonly Vec2[])[];
}
const spots = new WeakMap<Parcel, { georef: PlanFrame; spot: Spot | null }>();

/** Místo čísla podle katastru; parcela bez definičního bodu ho dostane uvnitř plochy. */
function spotOf(g: PlanFrame, p: Parcel): Spot | null {
  const known = spots.get(p);
  if (known?.georef === g) return known.spot;
  const rings = p.rings.map((r) => r.map((q) => toPlan(g, q)));
  const own = p.labelAt && toPlan(g, p.labelAt);
  const at = own ?? innerPoint(rings);
  const spot = at && { at, rings };
  spots.set(p, { georef: g, spot });
  return spot;
}

/** Číslo celé uvnitř výřezu: zmenšený výřez o půlku textu. */
const roomFor = (f: PlanBox, text: string, h: number): PlanBox => {
  const b = textBox(vec(0, 0), text, h);
  return { min: vec(f.min.x + b.max.x, f.min.y + b.max.y), max: vec(f.max.x - b.max.x, f.max.y - b.max.y) };
};

/** Místo čísla bez posunu rukou; parcela ve výřezu, do které se celé nevejde, null. */
function autoSpot(spot: Spot, text: string, h: number, frame: PlanBox | null): Vec2 | null {
  const area = boxOf(spot.rings[0] ?? []);
  if (!frame || !area || !boxesMeet(area, frame)) return spot.at;
  const room = roomFor(frame, text, h);
  // Parcela do výřezu zasahuje, ale její číslo by bylo mimo: přisune se do viditelné části.
  const at = inBox(spot.at, room) ? spot.at : pointInFrame(spot.rings, room);
  // Obdélník parcely do výřezu zasahuje, sama parcela ne: její číslo tu nikomu nechybí.
  return at || pointInFrame(spot.rings, frame) ? at : spot.at;
}

function place(m: Model, view: View, p: Parcel, sizes: NumberSizes): PlacedNumber | Id | null {
  const g = planFrame(m.project.georef, view.sitePlan);
  const spot = spotOf(g, p);
  if (!spot) return null;
  const heightMm = p.role === 'subject' ? sizes.subject : sizes.normal;
  const h = heightMm * view.scale;
  const own = planOf(view).numbers[p.id];
  const auto = autoSpot(spot, p.number, h, view.crop);
  const at = own ? toPlan(g, own) : auto;
  if (!at) return p.id;
  const leader = !!own && !insideRings(at, spot.rings);
  const box = textBox(at, p.number, h);
  return { parcel: p, at, origin: auto ?? spot.at, moved: !!own, leader, heightMm, box };
}

/** Přednost: řešený, posunuté rukou, označené, pak větší parcela. */
const rank = (n: PlacedNumber) => (n.parcel.role === 'subject' ? 3 : n.moved ? 2 : n.parcel.role ? 1 : 0);

function layout(m: Model, view: View, sizes: NumberSizes): NumberLayout {
  const placed = (m.site?.parcels ?? []).flatMap((p) => place(m, view, p, sizes) ?? []);
  const all = placed.filter((n) => typeof n !== 'string');
  all.sort((a, b) => rank(b) - rank(a) || (b.parcel.areaM2 ?? 0) - (a.parcel.areaM2 ?? 0));
  const shown: PlacedNumber[] = [];
  const dropped = placed.filter((n) => typeof n === 'string');
  for (const n of all) {
    if (rank(n) < 2 && shown.some((s) => boxesMeet(s.box, n.box))) {
      if (!view.crop || boxesMeet(n.box, view.crop)) dropped.push(n.parcel.id);
    } else shown.push(n);
  }
  return { shown, dropped };
}

const memo: { key: readonly unknown[]; out: NumberLayout }[] = [];

/** Rozmístění čísel pohledu; pamatuje se pro posledních pár pohledů. */
export function numberLayout(m: Model, view: View, sizes: NumberSizes): NumberLayout {
  const key = [m.site?.parcels, planFrame(m.project.georef, view.sitePlan), view.sitePlan?.numbers, view.crop, view.scale, sizes.normal, sizes.subject]; // prettier-ignore
  const hit = memo.find((x) => x.key.every((v, i) => v === key[i]));
  if (hit) return hit.out;
  const out = layout(m, view, sizes);
  memo.unshift({ key, out });
  memo.length = Math.min(memo.length, 6);
  return out;
}
