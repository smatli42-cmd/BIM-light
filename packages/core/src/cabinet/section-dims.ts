// Automatické kóty skříně v pohledu a řezu (návrh nábytku N2): jen hlavní kóty – celková šířka (v řezu
// hloubka) a výška; řetězy po dílcích, spáry a úchytky si uživatel okótuje sám řetězovou kótou (rozhodnutí
// uživatele 2026-12-11 – 5). Celé mm. Položka kresby „Kóty skříně“ (cabinet.viewDims), generované (základ 4);
// smazaná kóta se pamatuje klíčem ve skříni (hiddenDims, ruční úprava se zámkem – základ 16).
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { drawSectionDim } from '../section-dim/draw.ts';
import { spreadNumbers } from '../section-dim/spread.ts';
import type { SectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { dimensionLookIn, type DimensionLook } from '../dimension/look.ts';
import { annotationFacts } from '../section/facts.ts';
import { sectionCabinets } from './section.ts';
import { at } from './section-place.ts';
import { boardRects, CABINET_DIM_ROW_MM, cabinetFacing } from './section-rects.ts';
import { assemblyAutoDims, assemblyRowCount } from './assembly-dims.ts';
import { cabinetLegs } from './leg-clear.ts';
import { legRange } from './legs.ts';
import { cabinetFrame, toPlan } from './frame.ts';
import { chainDims, type ChainSide } from './section-chains.ts';
import type { Cabinet } from './types.ts';

/** Jedna automatická kóta: klíč `čelo|bok:celková-š|v/0`, konce na kótovací čáře (u, z). */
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

/** Řetěz kót: úseky mezi hodnotami (svisle v ose x = at, vodorovně v y = at). */
function chain(key: string, vertical: boolean, at: number, vs: number[]): CabinetAutoDim[] {
  return vs.slice(1).flatMap((b, i) => {
    const a = vs[i] as number;
    const [pa, pb] = vertical
      ? [
          { x: at, y: a },
          { x: at, y: b },
        ]
      : [
          { x: a, y: at },
          { x: b, y: at },
        ];
    return [{ key: `${key}/${i}`, a: pa, b: pb, vertical, text: null }];
  });
}

/**
 * Automatické kóty skříně v řezu / pohledu (souřadnice výkresu u, z; `scale` = měřítko pro odstup řad), bez
 * kót smazaných uživatelem (hiddenDims).
 */
export function cabinetAutoDims(
  model: Model,
  c: Cabinet,
  f: SectionFrame,
  scale: number,
  chains = false,
): CabinetAutoDim[] {
  const side = cabinetFacing(model, c, f)?.side;
  if (!side) return [];
  const hidden = new Set(c.hiddenDims ?? []);
  return dimsOf(model, c, f, scale, chains ? side : null)
    .map((d) => ({ ...d, key: `${side}:${d.key}` }))
    .filter((d) => !hidden.has(d.key));
}

/** Kóty bez předpony pohledu; `chains` = směr pohledu pro řetězy po dílcích, null = jen hlavní kóty. */
function dimsOf(
  model: Model,
  c: Cabinet,
  f: SectionFrame,
  scale: number,
  chains: ChainSide | null,
): CabinetAutoDim[] {
  const seen = boardRects(model, c, f);
  if (!seen) return [];
  const { u0, u1, z0, z1 } = seen.box;
  const row = (n: number) => n * CABINET_DIM_ROW_MM * scale;
  // Volba pohledu: i řetězy po dílcích a čelech (výkres kusu, section-chains.ts).
  const parts = seen.boards.flatMap(({ board, r }) => (board ? [{ role: board.role, r }] : []));
  return [
    ...(chains ? chainDims(parts, { u0, u1, z0, z1 }, row, chains) : []),
    ...chain('celková-š', false, z0 - row(3), stops(u0, u1, [])),
    ...chain('celková-v', true, u0 - row(3), stops(z0, z1, [])),
  ];
}

/** Kóta pohledu a skříň, které patří (pod jejím id se maže – `cabinet.hideAutoDims`). */
export interface ViewAutoDim extends CabinetAutoDim {
  readonly cabinetId: Id;
}

/** Skříně pohledu, jejichž kóty nejsou skryté. */
function withLook(model: Model, s: Section) {
  return sectionCabinets(model, s).flatMap(({ c, g }) => {
    const look = dimensionLookIn(model.display, s, annotationFacts(`cabinet:${c.id}`, 'dimension'));
    return look.visible ? [{ c, g, look }] : [];
  });
}

/** Výkres kusu, ve kterém je víc skříní: kóty mají společné řady. */
const isAssemblyView = (s: Section, shown: readonly unknown[]) => !!s.piece && shown.length > 1;

/**
 * Kreslí se hlavní kóty? Zaškrtnuté „Kóty skříní po dílcích“ je výslovná volba pohledu – kóty i tam, kde je podrobnost
 * stylu skrývá (chyba 2026-12-12: ve střední podrobnosti nevznikla žádná kóta).
 */
const mainDims = (s: Section, { g }: { readonly g: ElementGraphics }) =>
  !!g.item('cabinet.viewDims') || !!s.cabinetChains;

/** Kóty, které si navzájem uhýbají čísly, a jejich vzhled. */
interface DimGroup {
  readonly dims: readonly ViewAutoDim[];
  readonly look: DimensionLook;
}

/**
 * Automatické kóty skříní, které řez nebo pohled ukazuje, bez smazaných: každá skříň má vlastní, výkres sestavy
 * z více skříní společné řady vně celku (assembly-dims.ts).
 */
function dimGroups(model: Model, s: Section, f: SectionFrame): DimGroup[] {
  const shown = withLook(model, s);
  const first = shown[0];
  if (first && isAssemblyView(s, shown)) {
    if (!mainDims(s, first)) return [];
    const cabinets = shown.map((x) => x.c);
    const hidden = new Map(cabinets.map((c) => [c.id, c.hiddenDims ?? []]));
    const dims = assemblyAutoDims(model, s, f, cabinets);
    return [{ dims: dims.filter((d) => !hidden.get(d.cabinetId)?.includes(d.key)), look: first.look }];
  }
  return shown.flatMap(({ c, g, look }) => {
    const of = (dims: readonly CabinetAutoDim[]) => ({
      look,
      dims: dims.map((d) => ({ ...d, cabinetId: c.id })),
    });
    const range = of(g.item('cabinet.viewLegRange') ? legRangeDims(model, c, f, s.scale) : []);
    if (!mainDims(s, { g })) return [range];
    // Pero, barva a čára jako u všech kót (pokyn uživatele 2026-12-12: „nastavit si je jak chci“): položky
    // kresby kót, žádná zvláštní nábytková.
    return [range, of(cabinetAutoDims(model, c, f, s.scale, s.cabinetChains ?? false))];
  });
}

/** Automatické kóty skříní, které řez nebo pohled právě ukazuje. */
export const viewAutoDims = (model: Model, s: Section, f: SectionFrame): ViewAutoDim[] =>
  dimGroups(model, s, f).flatMap((x) => x.dims);

/** Kolik společných řad kót leží na které straně výkresu sestavy; null = výkres jedné skříně nebo běžný řez. */
export function assemblyRowsShown(model: Model, s: Section, f: SectionFrame) {
  const shown = withLook(model, s);
  const first = shown[0];
  if (!first || !isAssemblyView(s, shown)) return null;
  const none = { bottom: 0, top: 0, left: 0, right: 0 };
  return mainDims(s, first)
    ? assemblyRowCount(
        model,
        s,
        f,
        shown.map((x) => x.c),
      )
    : none;
}

/** Automatické kóty skříní v řezu a pohledu (položka kresby cabinet.viewDims). */
export function drawCabinetSectionDims(model: Model, s: Section, f: SectionFrame): Primitive[] {
  return dimGroups(model, s, f).flatMap(({ dims, look }) => drawAutoDims(dims, look, s.scale));
}

/**
 * Kóta rozsahu nastavení nožky v řezu z boku (navrh-nozky 3.3, akceptační list 4): výška nožky s textem
 * „90–120“ mezi přední a zadní nožkou – jen u skříně, kterou řez protne.
 */
function legRangeDims(model: Model, c: Cabinet, f: SectionFrame, scale: number): CabinetAutoDim[] {
  if (f.turn !== undefined) return [];
  const l = cabinetLegs(model, c);
  const front = l?.points[0];
  if (!l || !front || (c.hiddenDims ?? []).includes('bok:nožka/0')) return [];
  const cf = cabinetFrame(model, c);
  const p = (x: number, y: number) => at(f, toPlan(cf, x, y));
  const [a, b, right] = [p(0, 0), p(0, 1000), p(c.corpus?.width ?? 0, 0)];
  // Řez napříč skříní (z boku), rovina prochází skříní.
  if (Math.abs(Math.abs(b.u - a.u) - 1000) > 1 || a.d * right.d > 0) return [];
  const u = p(front.x, front.y).u + Math.sign(b.u - a.u) * (l.diameter / 2 + 4 * scale);
  const ends = { a: { x: u, y: cf.z0 }, b: { x: u, y: cf.z0 + l.height } };
  return [{ key: 'bok:nožka/0', ...ends, vertical: true, text: legRange(l) }];
}

/**
 * Kresba automatických kót (id kóty `cabinet:<skříň>/<klíč>` – editor podle něj kótu vybírá); čísla krátkých úseků se
 * rozestoupí, aby se nekryla (VK2612-1).
 */
function drawAutoDims(dims: readonly ViewAutoDim[], look: DimensionLook, scale: number) {
  const lines = dims.map(({ cabinetId, key, a, b, vertical, text }) => ({
    d: {
      id: `cabinet:${cabinetId}/${key}`,
      orientation: vertical ? ('vertical' as const) : ('horizontal' as const),
      ...(text !== null && { text }),
    },
    pts: [a, b] as [Vec2, Vec2],
  }));
  const placed = spreadNumbers(lines, look.set, scale);
  return lines.flatMap(({ d, pts }) => drawSectionDim(placed.get(d.id) ?? d, pts, look, scale));
}
