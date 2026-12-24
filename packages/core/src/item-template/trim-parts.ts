// Lem a šev na hotových dílech (STAV-tvary-3d L): počítají se až po sloučení a odečtení, takže leží na povrchu, který
// je vidět. Šev přidá čáru dílu, po kterém vede; lem je vlastní těleso, které neplní rozměry předmětu.
import type { Vec3 } from '../covering/frame.ts';
import { meshProblem, pointsBox, solidKernel, subtractMeshes, type TriMesh } from '../mesh/index.ts';
import { closestOn } from '../mesh/closest.ts';
import { edgeLine } from '../mesh/edge-line.ts';
import { dist } from '../mesh/vec.ts';
import { withSeams } from '../mesh/seams.ts';
import {
  distanceTo,
  drapeLine,
  lengthOf,
  partOfLoop,
  planeLoops,
  type Axis3,
  type SurfaceLine,
} from '../mesh/surface-path.ts';
import { curveLine } from './centre-line.ts';
import type { PartDef } from './custom-types.ts';
import type { FormulaIssue } from './formula/ast.ts';
import { shownRoot } from './join-parts.ts';
import { partMeshes } from './part-mesh.ts';
import type { PartSolid } from './parts.ts';
import { cordMesh } from './trim-cord.ts';
import type { TrimJob } from './trim-job.ts';

/** Nejdál od povrchu smí bod čáry ležet (mm). */
export const TRIM_REACH = 30;
export const NO_TRIM = 'lem a švy se doplní, až se načte slučování těles';

/** Body blíž k sobě (mm) jsou jedno místo. */
const SAME = 0.01;

const round = (x: number) => Math.round(x * 10) / 10;

type Found = SurfaceLine | FormulaIssue;
const isLine = (x: Found): x is SurfaceLine => 'points' in x;

/** Povrch dílu jako jedna síť. */
function surfaceOf(s: PartSolid): TriMesh | null {
  const own = partMeshes(s);
  if (own.length === 1) return own[0] ?? null;
  const kernel = solidKernel();
  return kernel ? subtractMeshes(kernel, own, []).mesh : null;
}

const EDGE_ERRORS = {
  none: 'nemá vyznačenou hranu – přidej ji obrysu (edge: true), nebo veď čáru body či rovinou (plane)',
  far: '',
  gap: 'mezi tímto a dalším bodem hrana nevede – vynech follow, nebo přidej body',
  fork: 'hrana se tu větví – přidej do path další body, kudy má čára vést',
} as const;

function alongEdge(j: TrimJob, m: TriMesh): Found {
  const line = edgeLine(m, j.points, !!j.shape.closed, TRIM_REACH);
  if (!('error' in line)) return line;
  const path = `${j.path}.shape.${line.error === 'none' ? 'follow' : `path[${line.at}]`}`;
  const far = `bod leží ${round(line.d ?? 0)} mm od nejbližší hrany dílu ${j.shape.on} – nejvýš ${TRIM_REACH} mm`;
  const none = line.error === 'none' ? `díl ${j.shape.on} ` : '';
  return { path, message: line.error === 'far' ? far : `${none}${EDGE_ERRORS[line.error]}` };
}

function acrossPlane(j: TrimJob, m: TriMesh, axis: Axis3): Found[] {
  const loops = planeLoops(m, axis, j.at);
  const [first] = j.points;
  if (!loops.length) {
    const b = pointsBox(m.points);
    const [lo, size] = [b[axis], b[`d${axis}`]];
    return [
      {
        path: `${j.path}.shape.plane.at`,
        message:
          `rovina ${axis} = ${round(j.at)} díl ${j.shape.on} neprotíná – díl sahá od ${round(lo)} ` +
          `do ${round(lo + size)}`,
      },
    ];
  }
  if (!first) return loops;
  const near = loops.reduce((a, b) => (distanceTo(b, first) < distanceTo(a, first) ? b : a));
  const bad = j.points.findIndex((p) => distanceTo(near, p) > TRIM_REACH);
  if (bad >= 0) return [farIssue(j, bad, distanceTo(near, j.points[bad] as Vec3), 'průsečíku s dílem')];
  return [j.points.length < 2 || j.shape.closed ? near : partOfLoop(near, j.points)];
}

const farIssue = (j: TrimJob, i: number, d: number, what: string): FormulaIssue => ({
  path: `${j.path}.shape.path[${i}]`,
  message: `bod leží ${round(d)} mm od ${what} ${j.shape.on} – nejvýš ${TRIM_REACH} mm, posuň ho k povrchu`,
});

/** Body bez opakovaných (u uzavřené čáry i poslední shodný s prvním) – křivka by v nich neměla směr. */
const apart = ({ points, shape }: TrimJob): Vec3[] =>
  points.filter((p, i) => {
    const before = i ? points[i - 1] : shape.closed && points.length > 1 ? points.at(-1) : undefined;
    return !before || dist(before, p) > SAME;
  });

function overSurface(j: TrimJob, m: TriMesh): Found {
  const on = closestOn(m);
  const bad = j.points.findIndex((p) => (on(p)?.d ?? Infinity) > TRIM_REACH);
  if (bad >= 0) return farIssue(j, bad, on(j.points[bad] as Vec3)?.d ?? 0, 'povrchu dílu');
  const pts = apart(j);
  if (!j.shape.curve || pts.length < 3) return drapeLine(m, pts, !!j.shape.closed);
  if (!j.shape.closed)
    return drapeLine(
      m,
      curveLine(pts).map((q) => q.p),
      false,
    );
  // Uzavřená křivka: body navíc před začátkem a za koncem, aby se v něm nelomila.
  const lead = [pts.at(-2), pts.at(-1)] as Vec3[];
  const line = curveLine([...lead, ...pts, ...pts.slice(0, 2)]);
  const [from, to] = [2, 2 + pts.length].map((k) => line.findIndex((q) => q.knot === k));
  return drapeLine(
    m,
    line.slice(from, to).map((q) => q.p),
    true,
  );
}

/** Čáry jednoho lemu na povrchu m. */
function linesOn(j: TrimJob, m: TriMesh): Found[] {
  if (j.shape.plane) return acrossPlane(j, m, j.shape.plane.axis);
  const line = j.shape.follow ? alongEdge(j, m) : overSurface(j, m);
  if (!isLine(line) || lengthOf(line) > SAME) return [line];
  const message = 'body leží na jednom místě – přidej bod, kudy má čára vést';
  return [{ path: `${j.path}.shape.path`, message }];
}

/** Čáry na té kopii dílu, na které leží; rovina bez bodů platí pro všechny. */
function placed(j: TrimJob, hosts: readonly { host: number; mesh: TriMesh }[]) {
  const all = hosts.map(({ host, mesh }) => ({ host, found: linesOn(j, mesh) }));
  const good = all.filter((x) => x.found.every(isLine));
  if (!good.length) return all.slice(0, 1);
  if (!j.points.length) return good;
  const off = ({ host }: { host: number }) => {
    const on = closestOn(hosts.find((h) => h.host === host)?.mesh as TriMesh);
    return Math.max(...j.points.map((p) => on(p)?.d ?? Infinity));
  };
  return [good.reduce((a, b) => (off(b) < off(a) ? b : a))];
}

interface Cord {
  readonly host: number;
  readonly solid: PartSolid;
  readonly axis: SurfaceLine;
}

function cordOf(j: TrimJob, line: SurfaceLine, host: number): Cord | FormulaIssue {
  const made = cordMesh(line, j.d);
  const problem = made ? meshProblem(made.mesh) : 'čára je kratší než průměr šňůry';
  if (!made || problem) return { path: `${j.path}.shape`, message: `lem nejde vytvořit: ${problem}` };
  const { part } = j;
  const solid: PartSolid = {
    ...{ part: part.id, name: part.name, role: part.role, kind: 'trim', r: 0, cut: false },
    ...pointsBox(made.mesh.points),
    mesh: made.mesh,
  };
  return { host, solid, axis: made.axis };
}

/** Proč lem není: díl je skrytý, nebo se jeho povrch bez knihovny ještě nesloučil z hranolů. */
const noHost = (j: TrimJob, waits: boolean): string =>
  waits && !solidKernel() ? NO_TRIM : `díl ${j.part.id} se nekreslí – díl ${j.shape.on} se nezobrazuje`;

/** Díl s povrchem jako jednou sítí a se švy na ní. */
function sewn(s: PartSolid, mesh: TriMesh, seams: readonly (readonly Vec3[])[]): PartSolid {
  const { pieces: _p, outline: _o, ...rest } = s;
  return { ...rest, r: 0, ...pointsBox(mesh.points), mesh: withSeams(mesh, seams) };
}

/** Osa šňůry jako lomená čára (uzavřená končí začátkem). */
const polyline = ({ points, closed }: SurfaceLine): readonly Vec3[] =>
  closed ? [...points, points[0] as Vec3] : points;

/** Díly s doplněnými švy a šňůrami lemu; `shown` = díly zobrazené před sloučením. */
export function applyTrims(
  parts: readonly PartDef[],
  jobs: readonly TrimJob[],
  solids: readonly PartSolid[],
  shown: ReadonlySet<string>,
): { solids: readonly PartSolid[]; issues: readonly FormulaIssue[]; notes: readonly string[] } {
  const issues: FormulaIssue[] = [];
  const notes = new Set<string>();
  const cords: Cord[] = [];
  const seams = new Map<number, (readonly Vec3[])[]>();
  const surfaces = new Map<number, TriMesh | null>();
  const surface = (k: number) => {
    if (!surfaces.has(k)) surfaces.set(k, surfaceOf(solids[k] as PartSolid));
    return surfaces.get(k) ?? null;
  };
  for (const j of jobs) {
    if (j.shape.d !== undefined && j.d < 1e-6) continue;
    const id = shownRoot(parts, j.shape.on, shown);
    const hosts = solids.flatMap((s, host) => {
      const mesh = s.part === id && !s.cut && !s.inside ? surface(host) : null;
      return mesh ? [{ host, mesh }] : [];
    });
    if (!hosts.length)
      notes.add(
        noHost(
          j,
          solids.some((s) => s.part === id),
        ),
      );
    for (const { host, found } of placed(j, hosts))
      for (const x of found) {
        if (!isLine(x)) issues.push(x);
        else if (!j.d) seams.set(host, [...(seams.get(host) ?? []), polyline(x)]);
        else {
          const cord = cordOf(j, x, host);
          if ('path' in cord) issues.push(cord);
          else cords.push(cord);
        }
      }
  }
  const out = solids.map((s, k): PartSolid => {
    const mesh = seams.has(k) || cords.some((c) => c.host === k) ? surface(k) : null;
    return mesh ? sewn(s, mesh, seams.get(k) ?? []) : s;
  });
  const laces = cords.map(({ host, solid, axis }): PartSolid => ({
    ...solid,
    cord: { line: polyline(axis), on: out[host]?.mesh as TriMesh },
  }));
  return { solids: [...out, ...laces], issues, notes: [...notes] };
}
