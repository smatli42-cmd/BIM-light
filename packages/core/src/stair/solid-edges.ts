// Hrany schodiště a zábradlí pro 3D (hlášení uživatele 2026-12-09, katalog-schodiste 27): těleso je složené z kusů
// (stupně, klíny, desky podest), ale kreslí se jako jedno – hrana jen tam, kde se povrch sjednocení skutečně
// láme (Archicad / Revit: obrysové hrany tělesa). Spára dvou kusů stejného materiálu ve stejné rovině, hrana
// uvnitř tělesa a jemný lom (dílky oblouku točitého ramene) se nekreslí.
// Postup: každá hrana stěny se rozdělí ve vrcholech, které na ní leží (T-styky); u středu každého úseku se
// v rovině kolmé na hranu obejde kružnice malého poloměru a zjistí, kde je materiál skupiny (stěny jsou konvexní,
// test „uvnitř“ = pod všemi rovinami stěn). Plný nebo prázdný kruh = hrana uvnitř / mimo; materiál v půlkruhu
// = rovná plocha; jinak hrana s úhlem lomu. Nekonvexní kus (výjimka) se kreslí obvody svých stěn. Hrana schovaná uvnitř jiného materiálu (`cover`) se vynechá.
import { Recent } from '../memo/recent.ts';
import { bodyOf, creases, endsOf, type EdgeSolid, type Part, type V } from './edge-creases.ts';

export { DOWN, SMOOTH_DEG, type EdgeSolid } from './edge-creases.ts';

/** Rameno, ke kterému kus schodiště patří (klíč `run:1:…`); jiný kus společný podhled nemá. */
export const soffitOf = (key: string): string | undefined => /^run:\d+/.exec(key)?.[0];

/** Kusy schodiště s ramenem jako společným podhledem – pro hrany ve 3D. */
export const withSoffit = (list: readonly { key: string; faces: EdgeSolid['faces'] }[]): EdgeSolid[] =>
  list.map(({ key, faces }) => {
    const soffit = soffitOf(key);
    return soffit ? { faces, soffit } : { faces };
  });

const perimeters = (s: EdgeSolid): number[] =>
  s.faces.flatMap((f) =>
    f.flatMap((p, i) => {
      const q = f[(i + 1) % f.length] as V;
      return [p.x, p.y, p.z, q.x, q.y, q.z];
    }),
  );

const flat = (p: V, q: V) => [p.x, p.y, p.z, q.x, q.y, q.z];

function edgesOf(group: readonly EdgeSolid[], cover: readonly EdgeSolid[]) {
  const bodies = group.map(bodyOf);
  return {
    whole: group.flatMap((_, i) => (bodies[i]?.convex ? [] : [i])),
    parts: creases(group, bodies, cover),
  };
}

/** Které hrany se kreslí, zapsané pořadím těles a vrcholů – platí pro každý stejný kus. */
interface Pattern {
  readonly whole: readonly number[];
  readonly parts: readonly (readonly [number, number, number, number])[];
}

const patterns = new Recent<string, Pattern>(300);

/**
 * Tvar skupiny bez ohledu na místo: souřadnice od prvního vrcholu na 0,1 µm. Zbytek polohy pod 0,1 mm je v klíči
 * taky – podle zaokrouhlení na 0,1 mm se poznají shodné hrany (`key`).
 */
function shapeKey(group: readonly EdgeSolid[], verts: readonly V[]): string {
  const o = verts[0] ?? { x: 0, y: 0, z: 0 };
  const rest = (v: number) => Math.round((v * 10 - Math.floor(v * 10)) * 1e5) % 1e5;
  const n: (number | string)[] = [rest(o.x), rest(o.y), rest(o.z)];
  for (const s of group) n.push(s.soffit ?? '', ...s.faces.map((f) => f.length), ';');
  for (const p of verts)
    n.push(Math.round((p.x - o.x) * 1e4), Math.round((p.y - o.y) * 1e4), Math.round((p.z - o.z) * 1e4));
  return n.join();
}

function patternOf(group: readonly EdgeSolid[], verts: readonly V[]): Pattern {
  const index = new Map<V, number>();
  verts.forEach((v, i) => index.has(v) || index.set(v, i));
  const at = (v: V | null) => (v ? (index.get(v) ?? -1) : -1);
  const { whole, parts } = edgesOf(group, []);
  return { whole, parts: parts.map(([a, b, from, to]) => [at(a), at(b), at(from), at(to)] as const) };
}

/**
 * Obrysové hrany skupiny těles (jeden materiál) jako plochý seznam [x0, y0, z0, x1, y1, z1, …] (mm).
 * `cover` = tělesa ostatních materiálů téhož prvku: hrana zcela uvnitř sjednocení se nekreslí. Stejné kusy (skříňky
 * bytů nad sebou) se řeší jednou.
 */
export function solidEdges(group: readonly EdgeSolid[], cover: readonly EdgeSolid[] = []): number[] {
  const draw = (whole: readonly number[], parts: readonly Part[]) => [
    ...whole.flatMap((i) => perimeters(group[i] as EdgeSolid)),
    ...parts.flatMap((x) => flat(...endsOf(x))),
  ];
  if (cover.length) {
    const { whole, parts } = edgesOf(group, cover);
    return draw(whole, parts);
  }
  const verts = group.flatMap((s) => s.faces.flat());
  const { whole, parts } = patterns.take(shapeKey(group, verts), () => patternOf(group, verts));
  const v = (i: number) => verts[i] ?? null;
  return draw(
    whole,
    parts.map(([a, b, from, to]) => [v(a) as V, v(b) as V, v(from), v(to)]),
  );
}
