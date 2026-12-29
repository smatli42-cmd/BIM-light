// Zkouška tahu myší: náhodný tah (stěna, její konec, otvor, výběr s deskami, výška podlaží) po krocích jako při
// držení tlačítka, potom puštění a někdy Zpět a Znovu. Po každém kroku se model, který program ukazuje, i všechno, co
// se z něj počítá, porovná do písmene s výpočtem od začátku nad kopií, kterou žádná mezipaměť nezná.
import { Editor } from '../../commands/editor.ts';
import { createCoreRegistry } from '../../commands/all.ts';
import { sequentialIds, type Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { allRooms, roomInfo } from '../../room/queries.ts';
import { roomFloorShape } from '../../room/floor.ts';
import { scheduleTable } from '../../schedule/table.ts';
import { drawSection } from '../../section/draw.ts';
import { rng, type Rng } from '../../standards/fuzz.ts';
import { allSlabs } from '../../slab/queries.ts';
import { drawView } from '../../view/draw-view.ts';
import { wallHeight } from '../../wall-height/resolve.ts';
import { allWallGeometry } from '../../wall/geometry.ts';
import { allWalls } from '../../wall/queries.ts';

const REGISTRY = createCoreRegistry();
/** Kopie bez společných objektů; −0 a chybějící hodnoty zůstanou, jak jsou. */
const copy = <T>(x: T): T => {
  if (Array.isArray(x)) return x.map(copy) as T;
  if (typeof x !== 'object' || x === null) return x;
  return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, copy(v)])) as T;
};

const text = (run: () => unknown): string => {
  try {
    return JSON.stringify(run());
  } catch (e) {
    return `chyba: ${e instanceof Error ? e.message : String(e)}`;
  }
};

/** Co se z modelu počítá: stěny, místnosti, podlahy, půdorysy; `all` = i řezy a výkazy. */
function results(m: Model, all: boolean): Map<string, string> {
  const out = new Map<string, string>();
  for (const w of allWalls(m))
    out.set(
      `výška stěny ${w.id}`,
      text(() => wallHeight(m, w)),
    );
  out.set(
    'geometrie stěn',
    text(() => [...allWallGeometry(m)]),
  );
  for (const r of allRooms(m)) {
    out.set(
      `místnost ${r.id}`,
      text(() => roomInfo(m, r)),
    );
    out.set(
      `podlaha ${r.id}`,
      text(() => roomFloorShape(m, r, roomInfo(m, r))),
    );
  }
  for (const id of Object.keys(m.views))
    out.set(
      `půdorys ${id}`,
      text(() => drawView(m, id)),
    );
  if (!all) return out;
  for (const id of Object.keys(m.sections))
    out.set(
      `řez ${id}`,
      text(() => drawSection(m, id)),
    );
  for (const id of Object.keys(m.schedules))
    out.set(
      `výkaz ${id}`,
      text(() => scheduleTable(m, id)),
    );
  return out;
}

interface Drag {
  readonly name: string;
  /** Parametry příkazu, když je myš o `v` od začátku tahu. */
  readonly at: (v: { x: number; y: number }) => object;
}

const pick = <T>(r: Rng, list: readonly T[]): T | undefined => list[Math.floor(r() * list.length)];

function newDrag(m: Model, r: Rng): Drag | null {
  const wall = pick(r, allWalls(m));
  if (!wall) return null;
  const roll = r();
  if (roll < 0.3) return { name: 'wall.move', at: (vector) => ({ wallIds: [wall.id], vector }) };
  if (roll < 0.5) {
    const end = r() < 0.5 ? 'start' : 'end';
    const p = wall.path[end];
    const at = (v: { x: number; y: number }) => ({
      ...{ wallId: wall.id, end, point: { x: p.x + v.x, y: p.y + v.y } },
    });
    return { name: 'wall.moveEndpoint', at };
  }
  const opening = pick(r, Object.values(m.openings));
  if (roll < 0.75 && opening)
    return { name: 'opening.move', at: (v) => ({ openingIds: [opening.id], distance: v.x + v.y }) };
  const some = (list: readonly { id: Id }[], odds: number) =>
    r() < odds ? [pick(r, list)?.id].filter((id) => !!id) : [];
  if (roll < 0.92) {
    const ids = {
      wallIds: [wall.id, ...some(allWalls(m), 0.5)].filter((id, i, all) => all.indexOf(id) === i),
      openingIds: some(Object.values(m.openings), 0.3),
      slabIds: some(allSlabs(m), 0.3),
      stairIds: some(Object.values(m.stairs), 0.3),
      roofIds: some(
        Object.values(m.elements).filter((e) => e.category === 'roof'),
        0.2,
      ),
    };
    return { name: 'selection.move', at: (vector) => ({ ...ids, vector }) };
  }
  const storey = pick(r, Object.values(m.storeys));
  return {
    name: 'storey.update',
    at: (v) => ({ storeyId: storey?.id, height: Math.round((storey?.height ?? 3000) + v.x / 4) }),
  };
}

class DragRun {
  readonly problems: string[] = [];
  steps = 0;
  private ids = sequentialIds(1);
  private readonly editor: Editor;
  private readonly r: Rng;

  constructor(
    base: Model,
    seed: number,
    private readonly all: boolean,
  ) {
    this.r = rng(seed);
    this.editor = new Editor(base, { registry: REGISTRY, newId: () => this.ids() });
  }

  /** Model `m` se spočítá s pamětí i od začátku; `want` = týž krok provedený od začátku. */
  private check(what: string, m: Model, want: Model | null) {
    this.steps++;
    if (want && JSON.stringify(m) !== JSON.stringify(want)) this.problems.push(`${what}: jiný model`);
    const exact = results(copy(m), this.all);
    for (const [key, value] of results(m, this.all))
      if (value !== exact.get(key)) this.problems.push(`${what}: ${key} se liší od výpočtu od začátku`);
  }

  /** Náhled a týž náhled od začátku; nová id se vydávají od stejného čísla. */
  private preview(name: string, params: object, step: number): [Model | null, Model | null] {
    const from = 1000 * step;
    this.ids = sequentialIds(from);
    const now = this.editor.preview(name, params);
    const fresh = new Editor(copy(this.editor.model), { registry: REGISTRY, newId: sequentialIds(from) });
    return [now, fresh.preview(name, copy(params))];
  }

  drag(n: number, moves: number) {
    const d = newDrag(this.editor.model, this.r);
    if (!d) return;
    const dir = pick(this.r, [
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: -1, y: 0 },
      { x: 0.6, y: -0.8 },
    ]);
    const size = 10 + Math.round(this.r() * 400);
    const v = (k: number) => ({ x: (dir?.x ?? 1) * size * k, y: (dir?.y ?? 0) * size * k });
    for (let k = 1; k <= moves; k++) {
      const what = `tah ${n} ${d.name} krok ${k}`;
      const [now, want] = this.preview(d.name, d.at(v(k)), n * 10 + k);
      if (!now !== !want) this.problems.push(`${what}: jednou odmítnuto, jednou ne`);
      if (now) this.check(what, now, want);
    }
    if (!this.editor.execute(d.name, d.at(v(moves))).ok) return;
    this.check(`tah ${n} ${d.name} puštění`, this.editor.model, null);
    if (this.r() < 0.5) {
      this.editor.undo();
      this.check(`tah ${n} Zpět`, this.editor.model, null);
      if (this.r() < 0.5) this.editor.redo();
    }
  }
}

/** Provede `drags` tahů po `moves` krocích; vrátí rozdíly a počet porovnaných modelů. */
export function dragRun(base: Model, seed: number, o: { drags: number; moves: number; all?: boolean }) {
  const run = new DragRun(base, seed, o.all ?? false);
  for (let n = 1; n <= o.drags; n++) run.drag(n, o.moves);
  return { problems: run.problems, steps: run.steps };
}
