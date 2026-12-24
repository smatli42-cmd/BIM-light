// Čtení exportu zpět pro testy: knihovna web-ifc (skutečný čtecí program), odkazy a obálky těles v mm.
import type { Vec3 } from '@bim-light/core';
import * as WebIFC from 'web-ifc';

export type Box = readonly [number, number, number, number, number, number];
type Line = Record<string, { value: unknown }> & { expressID: number };

const EMPTY: Box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
const grow = (b: Box, p: readonly number[]): Box =>
  [
    ...[0, 1, 2].map((i) => Math.min(b[i] as number, p[i] as number)),
    ...[0, 1, 2].map((i) => Math.max(b[i + 3] as number, p[i] as number)),
  ] as unknown as Box;

export const boxOf = (solids: readonly { readonly faces: readonly (readonly Vec3[])[] }[]): Box =>
  solids.reduce((b, s) => s.faces.flat().reduce((q, p) => grow(q, [p.x, p.y, p.z]), b), EMPTY);

type Tri = readonly [readonly number[], readonly number[], readonly number[]];
/** Objem (mm³) z trojúhelníků s normálami ven; obrácené nebo děravé těleso vyjde jinak. */
const volumeOf = (tris: readonly Tri[]): number => {
  const o = tris[0]?.[0] ?? [0, 0, 0];
  return tris.reduce((sum, t) => {
    const [a, b, c] = t.map((p) => p.map((v, i) => v - (o[i] as number))) as unknown as [Box, Box, Box];
    const cross = [b[1] * c[2] - b[2] * c[1], b[2] * c[0] - b[0] * c[2], b[0] * c[1] - b[1] * c[0]] as const;
    return sum + (a[0] * cross[0] + a[1] * cross[1] + a[2] * cross[2]) / 6;
  }, 0);
};
export const volumeOfSolids = (solids: readonly { readonly faces: readonly (readonly Vec3[])[] }[]): number =>
  solids.reduce(
    (sum, s) =>
      sum +
      volumeOf(
        s.faces.flatMap((f) => {
          const [a, ...rest] = f.map((p) => [p.x, p.y, p.z]);
          return rest.slice(1).map((q, i) => [a, rest[i], q] as unknown as Tri);
        }),
      ),
    0,
  );

/** Hrany trojúhelníků bez protější hrany (body na 0,01 mm); uzavřené těleso nemá žádnou. */
const openEdges = (tris: readonly Tri[]): number => {
  const key = (p: readonly number[]) => p.map((v) => Math.round(v * 100) + 0).join();
  const n = new Map<string, number>();
  for (const t of tris) {
    const k = t.map(key);
    k.forEach((a, i) => {
      const b = k[(i + 1) % 3] as string;
      if (a === b) return;
      const [id, by] = a < b ? [`${a}|${b}`, 1] : [`${b}|${a}`, -1];
      n.set(id, (n.get(id) ?? 0) + by);
    });
  }
  return [...n.values()].filter((v) => v !== 0).length;
};

export async function ifcReader() {
  const api = new WebIFC.IfcAPI();
  await api.Init();
  return (text: string) => {
    const id = api.OpenModel(Uint8Array.from(text, (ch) => ch.charCodeAt(0)));
    const lines = (type: number): Line[] => {
      const v = api.GetLineIDsWithType(id, type);
      return Array.from({ length: v.size() }, (_, i) => api.GetLine(id, v.get(i)) as Line);
    };
    /** Obálka prvku v mm, osy modelu (web-ifc dává metry a osu y nahoru), barvy, trojúhelníky a volné hrany jeho těles. */
    const body = (expressID: number) => {
      const mesh = api.GetFlatMesh(id, expressID);
      let box = EMPTY;
      const colors: string[] = [];
      let volume = 0;
      let open = 0;
      const triangles: Tri[] = [];
      for (let i = 0; i < mesh.geometries.size(); i++) {
        const g = mesh.geometries.get(i);
        const t = g.flatTransformation;
        const geo = api.GetGeometry(id, g.geometryExpressID);
        const v = api.GetVertexArray(geo.GetVertexData(), geo.GetVertexDataSize());
        const pts: number[][] = [];
        for (let k = 0; k + 5 < v.length; k += 6) {
          const at = (r: number) =>
            (t[r] as number) * (v[k] as number) +
            (t[r + 4] as number) * (v[k + 1] as number) +
            (t[r + 8] as number) * (v[k + 2] as number) +
            (t[r + 12] as number);
          const p = [at(0) * 1000, -at(2) * 1000, at(1) * 1000];
          pts.push(p);
          box = grow(box, p);
        }
        const ix = [...api.GetIndexArray(geo.GetIndexData(), geo.GetIndexDataSize())];
        const tris = ix.flatMap((_, i) =>
          i % 3
            ? []
            : [[pts[ix[i] as number], pts[ix[i + 1] as number], pts[ix[i + 2] as number]] as unknown as Tri],
        );
        volume += volumeOf(tris);
        open += openEdges(tris);
        for (const t of tris) triangles.push(t);
        colors.push([g.color.x, g.color.y, g.color.z, g.color.w].map((n) => n.toFixed(2)).join());
      }
      return { box, volume, open, triangles, colors: [...new Set(colors)] };
    };
    const byGlobalId = (type: number) => new Map(lines(type).map((l) => [String(l.GlobalId?.value), l]));
    return { lines, body, byGlobalId, close: () => api.CloseModel(id) };
  };
}

const IFC4 = new Map(
  Object.entries(WebIFC.IFC4).map(([name, cls]) => [name.toUpperCase(), (cls as { length: number }).length]),
);
/** Entity s odvozenými atributy (*), které konstruktor knihovny nemá. */
const DERIVED: Record<string, number> = { IFCSIUNIT: 4, IFCGEOMETRICREPRESENTATIONSUBCONTEXT: 10 };

/** Počet atributů na nejvyšší úrovni zápisu (texty už jsou prázdné). */
function attributes(args: string): number {
  let [depth, n] = [0, 1];
  for (const ch of args) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    else if (ch === ',' && !depth) n++;
  }
  return n;
}

/** Entity, které IFC4 nezná nebo mají jiný počet atributů, než předepisuje schéma. */
function schemaProblems(data: string): string[] {
  const out = new Set<string>();
  for (const [, name = '', args = ''] of data.matchAll(/^#\d+=(\w+)\((.*)\);$/gm)) {
    const [want, have] = [DERIVED[name] ?? IFC4.get(name), attributes(args)];
    if (want !== have) out.add(`${name} má ${have} atributů, IFC4 ${want ?? 'ji nezná'}`);
  }
  return [...out];
}

/** Chyby zápisu STEP: atributy podle IFC4, odkaz na neexistující entitu, opakované GlobalId, nečíslo. Prázdné = v pořádku. */
export function stepProblems(text: string): string[] {
  const known = new Set([...text.matchAll(/^#(\d+)=/gm)].map((m) => m[1]));
  const data = text.replace(/'(?:[^']|'')*'/g, "''");
  const out = schemaProblems(data);
  for (const [, ref] of data.matchAll(/#(\d+)(?!\d*=)/g)) if (!known.has(ref)) out.push(`odkaz #${ref}`);
  const ids = [...text.matchAll(/^#\d+=IFC\w+\('([0-9A-Za-z_$]{22})',/gm)].map((m) => m[1] as string);
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) out.push(`GlobalId ${id} dvakrát`);
    seen.add(id);
  }
  if (/NaN|Infinity|undefined/.test(data)) out.push('nečíslo');
  return out;
}
