// Body na stavbě bez kódu (navrh-teren 3.2): skupina bodů, která stojí o metry výš než zem hned vedle. Přirozený svah
// takhle prudký není; terasa nad opěrnou zdí navazuje pozvolna na zbytek pozemku, a proto se nehlásí.
// Čáry výkresu tu nerozhodují: obrys domu odděluje střechu od země stejně jako zídka dva kusy terénu.
import type { SurveyPoint } from '../survey-types.ts';
import { median } from './coords.ts';
import type { EdgeWalls } from './edge-cross.ts';
import { PlaneHash } from './hash.ts';

/** O kolik (m) smí bod vyčnívat hned vedle nižšího a na každý metr vzdálenosti. */
const [STEP, STEEP] = [1.5, 0.7];
/** Kolik nižších bodů vedle musí být, aby nestačil jeden překlep. */
const LOWER = 3;
/** Větší část zaměření už není stavba, ale vyšší část pozemku. */
const SHARE = 1 / 3;

type Height = (p: SurveyPoint) => number;
const far = (a: SurveyPoint, b: SurveyPoint) => Math.hypot(a.e - b.e, a.n - b.n);

export function raisedPoints(list: readonly SurveyPoint[], h: Height, step: number): Set<SurveyPoint> {
  const r = Math.min(12, Math.max(2, step * 4));
  const hash = new PlaneHash(list, r, (p) => [p.e, p.n]);
  const near = (p: SurveyPoint) => hash.near(p.e, p.n, r).filter((q) => q !== p);
  // `weak` = roh střechy, který má vedle sebe jen jeden bod na zemi: přidá se ke skupině, sám ji nezaloží.
  const [seeds, weak, low] = [new Set<SurveyPoint>(), new Set<SurveyPoint>(), new Set<SurveyPoint>()];
  for (const p of list) {
    const under = near(p).filter((q) => h(p) - h(q) > STEP + STEEP * far(p, q));
    if (under.length) weak.add(p);
    if (under.length < LOWER) continue;
    seeds.add(p);
    for (const q of under) low.add(q);
  }
  const [out, seen] = [new Set<SurveyPoint>(), new Set<SurveyPoint>()];
  for (const seed of seeds) {
    if (seen.has(seed)) continue;
    const part = new Set([seed]);
    for (const p of part)
      for (const q of near(p))
        if (seeds.has(q) ? Math.abs(h(p) - h(q)) < STEP + STEEP * far(p, q) : !low.has(q) && weak.has(q) ? Math.abs(h(p) - h(q)) < STEP + STEEP * Math.min(4, far(p, q)) : !low.has(q) && Math.abs(h(p) - h(q)) <= 0.3 + 0.35 * Math.min(4, far(p, q))) part.add(q); // prettier-ignore
    for (const p of part) seen.add(p);
    if (part.size > list.length * SHARE) continue;
    const above = [...part].filter((p) => {
      const others = near(p).filter((q) => !part.has(q)).sort((a, b) => far(p, a) - far(p, b)).slice(0, 6);
      return others.length > 0 && h(p) - median(others.map(h)) > STEP;
    });
    if (above.length > part.size / 2) for (const p of part) out.add(p);
  }
  return out;
} // prettier-ignore

/** Nejbližší body bez ohledu na čáry; málo bodů = prázdné. */
export function nearest(p: SurveyPoint, hash: PlaneHash<SurveyPoint>, step: number, count: number): SurveyPoint[] {
  for (let r = step; r < step * 40; r *= 2) {
    const list = hash.near(p.e, p.n, r).filter((q) => q !== p);
    if (list.length >= count) return list.sort((a, b) => far(p, a) - far(p, b)).slice(0, count);
  }
  return [];
} // prettier-ignore

/** Osamělý bod (nebo dvojice, třeba hřeben) o metry výš než tři ze čtyř nejbližších sousedů. */
export const standsAlone = (p: SurveyPoint, hash: PlaneHash<SurveyPoint>, h: Height, step: number): boolean =>
  nearest(p, hash, step, LOWER + 1).filter((q) => h(p) - h(q) > 2.5 + 0.25 * far(p, q)).length >= LOWER; // prettier-ignore

/** Dva body vedle sebe s velkým rozdílem: do téhle vzdálenosti a od tohoto rozdílu (m). */
const [PAIR, DROP] = [1, 2];

/** Z dvojice bodů skoro na jednom místě ten, který nesedí s ostatními kolem. */
export function oddOfPairs(list: readonly SurveyPoint[], h: Height, walls: EdgeWalls, step: number): Set<SurveyPoint> {
  const hash = new PlaneHash(list, Math.max(step, PAIR), (p) => [p.e, p.n]);
  const out = new Set<SurveyPoint>();
  for (const p of list)
    for (const q of hash.near(p.e, p.n, PAIR)) {
      if (h(p) - h(q) <= DROP) continue;
      if (!walls.empty && (walls.between([p.e, p.n], [q.e, q.n]) || walls.on([p.e, p.n]).size || walls.on([q.e, q.n]).size)) continue; // prettier-ignore
      const rest = hash.near(p.e, p.n, step * 4).filter((x) => far(x, p) > PAIR && far(x, q) > PAIR);
      const usual = rest.length ? median(rest.map(h)) : h(q);
      out.add(Math.abs(h(q) - usual) > Math.abs(h(p) - usual) ? q : p);
    }
  return out;
} // prettier-ignore
