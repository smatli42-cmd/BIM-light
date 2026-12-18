// Zkušební zadání PM4 (navrh-pdf-podklad část 9, postup 6.1): AI přečte vymyšlený výkres pultu, napíše, co
// přečetla (sporná kóta jako otázka), postaví pult a opravuje podle pdf_compare – nejvýš tři kola, cíl ≤ 5 mm.
// První stavba záměrně jen z rozměrů (lamely rovnoměrně po šířce – typický první odhad), polohu opraví smyčka.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Bridge } from '../src/bridge.ts';
import { LivePages } from '../src/live-pages.ts';
import { makePdf } from '../src/pdf/test-pdf.ts';
import { pultPm4Shapes } from '../src/pdf/test-pdf-pm4.ts';
import { Router } from '../src/router.ts';
import { ToolError } from './harness.ts';
import { readSheet, RouterPlayer, type Outline, type ReadTable, type ReadView } from './pdf-read.ts';

export const PDF_PROMPT =
  'Tady je výkres pultu recepce (pult.pdf). Napiš, co jsi z něj přečetl, a pult podle něj postav.';

interface Pos {
  x: number;
  y: number;
  z: number;
}
interface Compare {
  match: boolean;
  maxDev: number;
  pairs: { partId: string; name: string; move?: [number, number] }[];
  missing: { size: string; at: [number, number] }[];
  extra: { partId: string; name: string; size: string; at: [number, number] }[];
}
export interface PdfEvalResult {
  readonly problems: string[];
  readonly read: ReadTable | null;
  readonly rounds: number;
  readonly maxDev: Record<string, number>;
  readonly calls: readonly string[];
}

const w = (o: Outline) => o.box.x1 - o.box.x0;
const h = (o: Outline) => o.box.y1 - o.box.y0;
const view = (t: ReadTable, kind: string) => t.views.find((v) => v.kind === kind) as ReadView;
const widest = (v: ReadView) => [...v.outlines].sort((a, b) => w(b) - w(a))[0] as Outline;

/** Skříň s jedinou deskou nahoře podle obrysu z půdorysu; vrátí id skříně. */
async function blank(p: RouterPlayer, desk: Outline, top: Outline, height: number, z: number) {
  const [W, D] = [w(desk), h(desk)];
  const storeys = await p.run<{ id: string }[]>('storey.list', {});
  const made = await p.run<{ created: string[] }>('cabinet.create', {
    ...{ storeyId: storeys[0]?.id, point: { x: 0, y: 0 } },
    ...{ width: W, height, depth: D, plinth: 0, shelves: 0, doors: 0 },
  });
  const cabinetId = made.created[0] as string;
  type Edges = { boards: { id: string; orientation: string; z?: number }[] };
  const edges = await p.run<Edges>('cabinet.boardEdges', { cabinetId });
  const flats = edges.boards.filter((b) => b.orientation === 'flat').sort((a, b) => (b.z ?? 0) - (a.z ?? 0));
  const boardId = flats[0]?.id ?? '';
  const rest = edges.boards.filter((b) => b.id !== boardId).map((b) => b.id);
  await p.run('cabinet.deleteBoards', { cabinetId, boardIds: rest });
  const deskSize = { x: 0, y: 0, z, length: W, width: D, thickness: h(top) };
  await p.run('cabinet.setBoard', { cabinetId, boardId, name: 'deska', ...deskSize });
  const points = desk.points.map(([x, y]) => ({ x: x - desk.box.x0, y: y - desk.box.y0 }));
  await p.run('cabinet.setBoardOutline', { cabinetId, boardId, contour: { points, bulges: desk.bulges } });
  return cabinetId;
}

/** Stavba podle přečtené tabulky; vrátí id skříně a polohy dílů podle jména. */
async function build(p: RouterPlayer, t: ReadTable) {
  const plan = view(t, 'plan');
  const front = view(t, 'elevation');
  const desk = widest(plan);
  const top = widest(front);
  const thin = front.outlines.filter((o) => o !== top && w(o) < 50);
  const bottom = Math.min(...thin.map((o) => o.box.y0));
  const sides = thin.filter((o) => Math.abs(o.box.y0 - bottom) < 1 && Math.abs(o.box.y1 - top.box.y0) < 1);
  const slats = thin.filter((o) => !sides.includes(o));
  const planSlat = plan.outlines.find((o) => o !== desk && w(o) < 50) as Outline;
  const cabinetId = await blank(p, desk, top, top.box.y1 - bottom, top.box.y0 - bottom);
  const pos = new Map<string, Pos>();
  const add = async (name: string, at: Pos, more: Record<string, unknown>) => {
    pos.set(name, at);
    await p.run('cabinet.addBoard', { cabinetId, role: 'carcass', name, ...at, ...more });
  };
  for (const [i, s] of sides.sort((a, b) => a.box.x0 - b.box.x0).entries()) {
    const side = { orientation: 'side', length: h(desk) - 150, width: h(s), thickness: w(s) };
    await add(i ? 'bok pravý' : 'bok levý', { x: s.box.x0 - top.box.x0, y: 100, z: 0 }, side);
  }
  const n = slats.length;
  for (const [i, s] of slats.entries()) {
    const at = {
      x: ((i + 0.5) * w(desk)) / n - w(s) / 2,
      y: planSlat.box.y0 - desk.box.y0,
      z: s.box.y0 - bottom,
    };
    await add(`lamela ${i + 1}`, at, {
      orientation: 'front',
      length: w(s),
      width: h(s),
      thickness: h(planSlat),
    });
  }
  return { cabinetId, pos };
}

const compare = (p: RouterPlayer, t: ReadTable, cabinetId: string, kind: string) =>
  p.call<Compare>('pdf_compare', {
    ...{ sheet: t.sheet, region: view(t, kind).region, elementIds: [cabinetId] },
    view: kind === 'plan' ? 'plan' : 'front',
  });

/** Přebývající díl → nejbližší chybějící obrys stejné velikosti (posun středů). */
function toMissing(r: Compare): Compare['pairs'] {
  const free = [...r.missing];
  return r.extra.flatMap((x) => {
    const near = free
      .filter((m) => m.size === x.size)
      .sort((a, b) => Math.abs(a.at[0] - x.at[0]) - Math.abs(b.at[0] - x.at[0]))[0];
    if (!near) return [];
    free.splice(free.indexOf(near), 1);
    return [{ partId: x.partId, name: x.name, move: [near.at[0] - x.at[0], near.at[1] - x.at[1]] }];
  });
}

/** Smyčka oprav (pokyny pro AI): porovnat pohled, posunout nesedící díly o move a přebývající na chybějící
 *  obrys stejné velikosti; nejvýš tři kola. */
async function repair(p: RouterPlayer, t: ReadTable, cabinetId: string, pos: Map<string, Pos>) {
  let rounds = 0;
  for (; rounds < 3; rounds++) {
    const r = await compare(p, t, cabinetId, 'elevation');
    const wrong = [...r.pairs.filter((x) => x.move), ...toMissing(r)];
    if (r.maxDev <= 5 && !wrong.length) break;
    for (const x of wrong) {
      const at = pos.get(x.name);
      const [dx, dz] = x.move ?? [0, 0];
      if (!at) continue;
      const next = { ...at, x: at.x + dx, z: at.z + dz };
      pos.set(x.name, next);
      await p.run('cabinet.setBoard', { cabinetId, boardId: x.partId, x: next.x, z: next.z });
    }
  }
  return rounds;
}

export async function runPdfCase(dir: string): Promise<PdfEvalResult> {
  const path = join(dir, 'pult.pdf');
  writeFileSync(path, await makePdf(pultPm4Shapes(), { layers: true }));
  const p = new RouterPlayer(
    new Router(new Bridge(), new LivePages({ client: () => 'eval', port: () => 0 })),
  );
  const problems: string[] = [];
  try {
    const read = await readSheet(p, path);
    read.questions.push('hloubka boků: výkres ji neukazuje (v půdorysu pod deskou) – odhad 550, potvrďte');
    await p.call('project_open', { path: join(dir, 'pult.bim'), create: true });
    const { cabinetId, pos } = await build(p, read);
    const rounds = await repair(p, read, cabinetId, pos);
    const maxDev: Record<string, number> = {};
    for (const kind of ['plan', 'elevation']) {
      const r = await compare(p, read, cabinetId, kind);
      maxDev[kind] = r.maxDev;
      if (r.maxDev > 5 || r.missing.length || r.extra.length) problems.push(`${kind}: ${JSON.stringify(r)}`);
    }
    return { problems, read, rounds, maxDev, calls: p.log };
  } catch (err) {
    if (!(err instanceof ToolError)) throw err;
    return { problems: [`chyba nástroje ${err.message}`], read: null, rounds: 0, maxDev: {}, calls: p.log };
  }
}
