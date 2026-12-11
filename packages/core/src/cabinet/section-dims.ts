// Automatické kóty skříně v pohledu a řezu (návrh nábytku N2, vzor kap. 3a; pokyn koordinátora E3): řetěz
// světlostí (bez tlouštěk desek – připomínka uživatele, tloušťky si okótuje sám), řetěz čel se spárami,
// celkové rozměry a poloha úchytek od hrany čela; stejná čela vedle sebe mají místo čísla „1/2“ („1/3“ …).
// Celé mm. Položka kresby „Kóty skříně“ (cabinet.viewDims), generované (základ 4); smazaná kóta se pamatuje
// klíčem ve skříni (hiddenDims, ruční úprava se zámkem – základ 16). Kresba = kóta v řezu (section-dim/draw.ts).
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { drawSectionDim } from '../section-dim/draw.ts';
import type { SectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { viewDimensionSettings, type DimensionSettings } from '../style/dimension-settings.ts';
import type { ResolvedEffect } from '../style/types.ts';
import { isFront } from './roles.ts';
import { at, onSheet, sectionCabinets } from './section.ts';
import { cabinetFrame, toPlan } from './frame.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

/** Odstup řad kót od skříně (mm na papíře): 1 dílce, 2 čela, 3 celkové. */
export const CABINET_DIM_ROW_MM = 9;
/** Dílec je „tenký“ ve směru kóty, když je jeho průmět nejvýš tak široký (tloušťka desky). */
const THIN = 40;

type Sheet = ReturnType<typeof onSheet>;

/** Jedna automatická kóta: klíč `čelo|bok:řetěz/levý~pravý` (dílce na koncích – stálý při přestavbě), konce na kótovací čáře (u, z). */
export interface CabinetAutoDim {
  readonly key: string;
  readonly a: Vec2;
  readonly b: Vec2;
  readonly vertical: boolean;
  /** Text místo čísla („1/2“); null = délka v celých mm. */
  readonly text: string | null;
}

/** Seřazené různé hodnoty v mezích v celých mm (krajní vždy; připomínka uživatele: kóty bez desetin). */
function stops(a: number, b: number, inner: readonly number[]): number[] {
  const all = [a, ...inner.filter((x) => x > a + 0.5 && x < b - 0.5), b]
    .map((x) => Math.round(x))
    .sort((x, y) => x - y);
  return all.filter((x, i) => i === 0 || x > (all[i - 1] as number));
}

/** Řetěz kót: úseky mezi hodnotami (svisle v ose x = at, vodorovně v y = at); `skip` vynechá úsek. */
function chain(
  key: string,
  vertical: boolean,
  at: number,
  vs: number[],
  texts: (string | null)[] = [],
  skip: (a: number, b: number) => boolean = () => false,
  name: (a: number, b: number) => string = () => '',
): CabinetAutoDim[] {
  return vs.slice(1).flatMap((b, i) => {
    const a = vs[i] as number;
    if (skip(a, b)) return [];
    const [pa, pb] = vertical
      ? [
          { x: at, y: a },
          { x: at, y: b },
        ]
      : [
          { x: a, y: at },
          { x: b, y: at },
        ];
    return [{ key: `${key}/${name(a, b) || i}`, a: pa, b: pb, vertical, text: texts[i] ?? null }];
  });
}

type Seen = { readonly id: string; readonly r: Sheet };

/**
 * Jméno úseku podle dílců na jeho koncích (kontrola: klíč smazané kóty musí přežít přidání police nebo
 * příčky – pořadí úseku by se posunulo): `levý~pravý` podle `gen` dílce (generovaný) nebo id, okraj = „kraj“.
 */
function namer(c: Cabinet, list: readonly Seen[], vertical: boolean) {
  const ends = (r: Sheet) => (vertical ? [r.z0, r.z1] : [r.u0, r.u1]).map(Math.round) as [number, number];
  const tag = (id: string) => {
    const b = c.boards.find((x) => x.id === id);
    return b?.gen ?? id;
  };
  return (a: number, b: number) => {
    const A = list.find((x) => Math.abs(ends(x.r)[1] - a) <= 1);
    const B = list.find((x) => Math.abs(ends(x.r)[0] - b) <= 1);
    return `${A ? tag(A.id) : 'kraj'}~${B ? tag(B.id) : 'kraj'}`;
  };
}

/** Stejné klíče (dva dílce se stejnou hranou) rozliší pořadím výskytu. */
function unique(ds: CabinetAutoDim[]): CabinetAutoDim[] {
  const n = new Map<string, number>();
  return ds.map((d) => {
    const k = n.get(d.key) ?? 0;
    n.set(d.key, k + 1);
    return k ? { ...d, key: `${d.key}#${k}` } : d;
  });
}

/** Úsek je tloušťka desky (obě hrany sedí na jedné tenké desce) – řetěz světlostí ho vynechá. */
const plate = (thin: readonly [number, number][]) => (a: number, b: number) =>
  thin.some(([t0, t1]) => Math.abs(t0 - a) <= 1 && Math.abs(t1 - b) <= 1);

/** „1/n“ u úseků stejně širokých čel vedle sebe (spáry mezi nimi jsou úseky navíc). */
function fractions(vs: number[], fronts: readonly [number, number][]): (string | null)[] {
  const seg = vs.slice(1).map((b, i) => [vs[i] as number, b] as const);
  const isFrontSeg = seg.map(([a, b]) =>
    fronts.some(([f0, f1]) => Math.abs(f0 - a) < 1 && Math.abs(f1 - b) < 1),
  );
  const out: (string | null)[] = seg.map(() => null);
  let i = 0;
  while (i < seg.length) {
    if (!isFrontSeg[i]) {
      i++;
      continue;
    }
    const [a0, b0] = seg[i] as readonly [number, number];
    const w = b0 - a0;
    const run = [i];
    let j = i + 1;
    while (j + 1 < seg.length && !isFrontSeg[j] && isFrontSeg[j + 1]) {
      const [a, b] = seg[j + 1] as readonly [number, number];
      if (Math.abs(b - a - w) > 1) break;
      run.push(j + 1);
      j += 2;
    }
    if (run.length > 1) for (const k of run) out[k] = `1/${run.length}`;
    i = (run[run.length - 1] as number) + 1;
  }
  return out;
}

/**
 * Automatické kóty skříně v řezu / pohledu (souřadnice výkresu u, z; `scale` = měřítko pro odstup řad), bez
 * kót smazaných uživatelem (hiddenDims).
 */
export function cabinetAutoDims(model: Model, c: Cabinet, f: SectionFrame, scale: number): CabinetAutoDim[] {
  // Jen skříň rovnoběžná nebo kolmá k rovině (šikmo natočená by měla kóty z obálek dílců – Rozhodl Code).
  const cf = cabinetFrame(model, c);
  const du = Math.abs(at(f, toPlan(cf, 1000, 0)).u - at(f, toPlan(cf, 0, 0)).u);
  if (du > 1 && Math.abs(du - 1000) > 1) return [];
  const side = du > 1 ? 'čelo' : 'bok';
  const hidden = new Set(c.hiddenDims ?? []);
  return unique(dimsOf(model, c, f, scale))
    .map((d) => ({ ...d, key: `${side}:${d.key}` }))
    .filter((d) => !hidden.has(d.key));
}

function dimsOf(model: Model, c: Cabinet, f: SectionFrame, scale: number): CabinetAutoDim[] {
  const all = cabinetSolids(model, c).map((x) => ({ id: x.boardId, r: onSheet(f, x) }));
  const seen = all.filter(({ r }) => r.far >= -0.5 && r.near <= f.depth);
  // Kování a zaklopení nejsou dílce; korpusy zásuvek kótuje čelo (zvyklost výkresů, Rozhodl Code).
  const role = (id: string) => c.boards.find((b) => b.id === id)?.role;
  const boards = seen.filter((x) => !x.id.includes(':') && x.id !== 'cover' && role(x.id) !== 'drawerBox');
  if (!boards.length) return [];
  const rs = boards.map((x) => x.r);
  const [u0, u1] = [Math.min(...rs.map((r) => r.u0)), Math.max(...rs.map((r) => r.u1))];
  const [z0, z1] = [Math.min(...rs.map((r) => r.z0)), Math.max(...rs.map((r) => r.z1))];
  const row = (n: number) => n * CABINET_DIM_ROW_MM * scale;
  const R = Math.round;
  const thinU = rs.filter((r) => r.u1 - r.u0 <= THIN).map((r) => [R(r.u0), R(r.u1)] as [number, number]);
  const thinZ = rs.filter((r) => r.z1 - r.z0 <= THIN).map((r) => [R(r.z0), R(r.z1)] as [number, number]);
  const [U, Z] = [stops(u0, u1, []), stops(z0, z1, [])];
  const out = [
    ...chain(
      'dílce-š',
      false,
      z0 - row(1),
      stops(u0, u1, thinU.flat()),
      [],
      plate(thinU),
      namer(c, boards, false),
    ),
    ...chain(
      'dílce-v',
      true,
      u0 - row(1),
      stops(z0, z1, thinZ.flat()),
      [],
      plate(thinZ),
      namer(c, boards, true),
    ),
    ...chain('celková-š', false, z0 - row(3), U),
    ...chain('celková-v', true, u0 - row(3), Z),
  ];
  // Čela k pozorovateli (široká v pohledu): řetěz se spárami a poloha úchytek.
  const fronts = boards.filter((x) => {
    const b = c.boards.find((y) => y.id === x.id);
    return !!b && isFront(b) && x.r.u1 - x.r.u0 > THIN && x.r.z1 - x.r.z0 > THIN;
  });
  if (!fronts.length) return out;
  const fu = fronts.map((x) => [x.r.u0, x.r.u1] as [number, number]);
  const fz = fronts.map((x) => [x.r.z0, x.r.z1] as [number, number]);
  const su = stops(u0, u1, fu.flat());
  const sz = stops(z0, z1, fz.flat());
  out.push(...chain('čela-š', false, z0 - row(2), su, fractions(su, fu), undefined, namer(c, fronts, false)));
  out.push(...chain('čela-v', true, u0 - row(2), sz, fractions(sz, fz), undefined, namer(c, fronts, true)));
  out.push(...handleDims(seen, fronts, scale));
  return out;
}

/** Úchytka: svislá kóta od bližší vodorovné hrany čela ke středu úchytky, vedle úchytky. */
function handleDims(
  seen: readonly { id: string; r: Sheet }[],
  fronts: readonly { id: string; r: Sheet }[],
  scale: number,
) {
  return seen.flatMap(({ id, r }) => {
    if (!id.startsWith('handle:')) return [];
    const fr = fronts.find((x) => x.id === id.slice(7))?.r;
    if (!fr) return [];
    const zc = (r.z0 + r.z1) / 2;
    const edge = fr.z1 - zc <= zc - fr.z0 ? fr.z1 : fr.z0;
    if (Math.abs(edge - zc) < 1) return [];
    const x = r.u1 + 3 * scale;
    return chain(`úchytka-${id.slice(7)}`, true, x, stops(Math.min(edge, zc), Math.max(edge, zc), []));
  });
}

/** Automatické kóty skříní v řezu a pohledu (položka kresby cabinet.viewDims). */
export function drawCabinetSectionDims(model: Model, s: Section, f: SectionFrame): Primitive[] {
  const set = viewDimensionSettings(model.display, s);
  return sectionCabinets(model, s).flatMap(({ c, g }) => {
    const st = g.item('cabinet.viewDims')?.stroke;
    if (!st) return [];
    const eff: ResolvedEffect = { ...g.effect, projectionPen: st.pen, lineColor: st.color };
    return cabinetAutoDims(model, c, f, s.scale).flatMap((d) => drawAutoDim(c.id, d, set, s.scale, eff));
  });
}

/** Kresba jedné automatické kóty (id kóty `cabinet:<skříň>/<klíč>` – editor podle něj kótu vybírá). */
function drawAutoDim(
  id: string,
  d: CabinetAutoDim,
  set: DimensionSettings,
  scale: number,
  g: ResolvedEffect,
) {
  const dim = { id: `cabinet:${id}/${d.key}`, orientation: d.vertical ? 'vertical' : 'horizontal' } as const;
  const out = drawSectionDim(dim, [d.a, d.b], set, scale, g);
  const t = d.text;
  return t
    ? out.map((p) => (p.kind === 'text' && p.source.role === 'číslo kóty' ? { ...p, text: t } : p))
    : out;
}
