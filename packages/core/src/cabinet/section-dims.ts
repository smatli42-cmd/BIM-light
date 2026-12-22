// Automatické kóty skříně v pohledu a řezu (návrh nábytku N2): jen hlavní kóty – celková šířka (v řezu
// hloubka) a výška; řetězy po dílcích, spáry a úchytky si uživatel okótuje sám řetězovou kótou (rozhodnutí
// uživatele 2026-12-11 – 5). Celé mm. Položka kresby „Kóty skříně“ (cabinet.viewDims), generované (základ 4);
// smazaná kóta se pamatuje klíčem ve skříni (hiddenDims, ruční úprava se zámkem – základ 16).
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { drawSectionDim } from '../section-dim/draw.ts';
import type { SectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { viewDimensionSettings, type DimensionSettings } from '../style/dimension-settings.ts';
import type { ResolvedEffect } from '../style/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { annotationFacts } from '../section/facts.ts';
import { at, onSheet, sectionCabinets } from './section.ts';
import { cabinetLegs } from './leg-clear.ts';
import { legRange } from './legs.ts';
import { cabinetFrame, toPlan } from './frame.ts';
import { chainDims } from './section-chains.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

/** Odstup řad kót od skříně (mm na papíře): 1 dílce, 2 čela, 3 celkové. */
export const CABINET_DIM_ROW_MM = 9;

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
  // Jen skříň rovnoběžná nebo kolmá k rovině (šikmo natočená by měla kóty z obálek dílců – Rozhodl Code).
  const cf = cabinetFrame(model, c);
  const du = Math.abs(at(f, toPlan(cf, 1000, 0)).u - at(f, toPlan(cf, 0, 0)).u);
  if (du > 1 && Math.abs(du - 1000) > 1) return [];
  const side = du > 1 ? 'čelo' : 'bok';
  const hidden = new Set(c.hiddenDims ?? []);
  return dimsOf(model, c, f, scale, chains)
    .map((d) => ({ ...d, key: `${side}:${d.key}` }))
    .filter((d) => !hidden.has(d.key));
}

function dimsOf(model: Model, c: Cabinet, f: SectionFrame, scale: number, chains: boolean): CabinetAutoDim[] {
  const all = cabinetSolids(model, c).map((x) => ({ id: x.boardId, r: onSheet(f, x) }));
  const seen = all.filter(({ r }) => r.far >= -0.5 && r.near <= f.depth);
  // Kování a zaklopení nejsou dílce (obálka skříně z dílců); dolištování ne – kóta = rozměr korpusu,
  // který jde přepsat (připomínka uživatele 2026-12-11 / 6).
  const fillers = new Set(c.boards.filter((b) => b.role === 'filler').map((b) => b.id));
  const boards = seen.filter((x) => !x.id.includes(':') && x.id !== 'cover' && !fillers.has(x.id));
  if (!boards.length) return [];
  const rs = boards.map((x) => x.r);
  const [u0, u1] = [Math.min(...rs.map((r) => r.u0)), Math.max(...rs.map((r) => r.u1))];
  const [z0, z1] = [Math.min(...rs.map((r) => r.z0)), Math.max(...rs.map((r) => r.z1))];
  const row = (n: number) => n * CABINET_DIM_ROW_MM * scale;
  // Volba pohledu: i řetězy po dílcích a čelech (výkres atypu, section-chains.ts).
  const role = new Map(c.boards.map((b) => [b.id, b.role]));
  const parts = boards.flatMap((x) => {
    const r = role.get(x.id);
    return r ? [{ role: r, r: x.r }] : [];
  });
  return [
    ...(chains ? chainDims(parts, { u0, u1, z0, z1 }, row) : []),
    ...chain('celková-š', false, z0 - row(3), stops(u0, u1, [])),
    ...chain('celková-v', true, u0 - row(3), stops(z0, z1, [])),
  ];
}

/** Automatické kóty skříní v řezu a pohledu (položka kresby cabinet.viewDims). */
export function drawCabinetSectionDims(model: Model, s: Section, f: SectionFrame): Primitive[] {
  const set = viewDimensionSettings(model.display, s);
  return sectionCabinets(model, s).flatMap(({ c, g }) => {
    const eff = resolveGraphics(model.display, s, annotationFacts(`cabinet:${c.id}`, 'dimension')).effect;
    if (!eff.visible) return [];
    const range = g.item('cabinet.viewLegRange') ? legRangeDims(model, c, f, s.scale) : [];
    const own = range.flatMap((d) => drawAutoDim(c.id, d, set, s.scale, eff));
    // Zaškrtnuté „Kóty skříní po dílcích“ je výslovná volba pohledu – kóty i tam, kde je podrobnost stylu
    // skrývá (chyba 2026-12-12: ve střední podrobnosti nevznikla žádná kóta).
    if (!g.item('cabinet.viewDims') && !s.cabinetChains) return own;
    // Pero, barva a čára jako u všech kót (pokyn uživatele 2026-12-12: „nastavit si je jak chci“): grafika
    // kategorie kót a nastavení kót stylu, žádná zvláštní nábytková.
    const auto = cabinetAutoDims(model, c, f, s.scale, s.cabinetChains ?? false).flatMap((d) =>
      drawAutoDim(c.id, d, set, s.scale, eff),
    );
    return [...own, ...auto];
  });
}

/**
 * Kóta rozsahu nastavení nožky v řezu z boku (navrh-nozky 3.3, akceptační list 4): výška nožky s textem
 * „90–120“ mezi přední a zadní nožkou – jen u skříně, kterou řez protne.
 */
function legRangeDims(model: Model, c: Cabinet, f: SectionFrame, scale: number): CabinetAutoDim[] {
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
