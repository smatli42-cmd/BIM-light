// AI scénář podhledu popsaného slovy (návrh podhledů P11): věta z makety jako jedno volání ceiling.compose v sezení se
// sadou podhledů, tedy stejnou cestou, jakou jde stránka Popsat slovy i připojená AI.
import { describe, expect, it } from 'vitest';
import { AiSession, CEILING_TOOLSET, replayWrites } from '../ai-session/index.ts';
import { ceilingDesign } from '../ceiling/describe.ts';
import { solvedCeiling } from '../ceiling/solve.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { CEILING_WORDS } from '../samples/scenes-podhledy-slovy.ts';
import { buildSample } from '../samples/build.ts';

interface Box {
  center: { x: number; y: number };
  width: number;
  depth: number;
}
interface Context {
  room: { id: string };
  structureHeight: number;
  walls: { wallId: string; facing: string; openings: { kind: string; head: number }[] }[];
  furniture: (Box & { kind: string; name: string; top?: number })[];
  ceiling: { ceilingId: string; levels: Record<string, unknown>[]; design: unknown[] } | null;
}
interface Made {
  ceilingId: string;
  created: string[];
  design: { name: string; note: string; value: string }[];
  issues: string[];
  levels: { id: string; name: string }[];
}
const T = 'navrh-podhledy P11';

const living = (m: Model) => Object.values(m.rooms).find((r) => r.name.startsWith('Obývací'))?.id ?? '';

function session() {
  const model = buildSample(CEILING_WORDS, sequentialIds());
  const ai = new AiSession(model, { toolset: CEILING_TOOLSET });
  const call = <R>(name: string, args: Record<string, unknown>): R => {
    const r = ai.call(name, args);
    if (!r.ok) throw new Error(r.error?.message);
    return r.data as R;
  };
  const context = () => call<Context>('ceiling.context', { roomId: living(ai.model) });
  return { ai, call, context, model };
}

/** Co AI z věty a z okolí sestaví (návod CEILING_GUIDE). */
function fromSentence(c: Context) {
  const table = c.furniture.find((f) => f.kind === 'table');
  const kitchen = c.furniture.find((f) => f.kind === 'assembly');
  if (!table || !kitchen) throw new Error('Chybí stůl nebo linka');
  const wall = kitchen.center.y + kitchen.depth / 2;
  return {
    roomId: c.room.id,
    clearHeight: c.structureHeight - 150,
    levels: [
      { kind: 'band', width: 500, clearHeight: 2500, edge: 'led' },
      {
        ...{ kind: 'drop', name: 'Sníženina nad linkou', clearHeight: 2400 },
        ...{ center: { x: kitchen.center.x, y: wall - 750 }, width: kitchen.width, depth: 1500 },
      },
      {
        ...{ kind: 'island', name: 'Ostrůvek nad stolem', clearHeight: 2400 },
        ...{ center: table.center, width: table.width, depth: table.depth },
      },
    ],
    windows: 'curtain',
  };
}

describe('AI scénář: podhled popsaný slovy', () => {
  it(`${T}: okolí dá výšku stropu, stěnu s okny, stůl a linku s mírami`, () => {
    const c = session().context();
    expect(c.structureHeight).toBe(2800);
    expect(c.walls.filter((w) => w.openings.some((o) => o.kind === 'window')).map((w) => w.facing)).toEqual([
      'jižní',
    ]);
    expect(c.furniture.find((f) => f.kind === 'table')).toMatchObject({
      ...{ center: { x: 1900, y: 2300 }, width: 1800, depth: 900 },
    });
    expect(c.furniture.find((f) => f.kind === 'assembly')).toMatchObject({ width: 3600 });
  });

  it(`${T}: věta z makety dá čtyři výšky, LED a záclonový kaslík v jednom kroku Zpět`, () => {
    const { ai, call, context, model } = session();
    const made = call<Made>('ceiling.compose', fromSentence(context()));
    expect(made.design).toEqual([
      { name: 'Základní výška', note: '', value: '2 650 mm' },
      { name: 'Pás po obvodu', note: '500 mm, LED kaslík', value: '2 500 mm' },
      { name: 'Sníženina nad linkou', note: '3 600 × 1 500', value: '2 400 mm' },
      { name: 'Ostrůvek nad stolem', note: '1 800 × 900', value: '2 400 mm' },
      { name: 'Záclonový kaslík', note: 'u oken', value: '200 mm' },
    ]);
    expect(made.issues).toEqual([]);
    expect(call<unknown[]>('ceiling.check', {})).toEqual([]);
    expect(ai.writes).toHaveLength(1);
    const editor = new Editor(model, { registry: createCoreRegistry(), newId: sequentialIds() });
    expect(replayWrites(editor, ai.writes, 'Podhled slovy')).toMatchObject({ ok: true, steps: 1 });
    expect(editor.model.ceilings).toEqual(ai.model.ceilings);
    editor.undo();
    expect(editor.model).toBe(model);
  });

  it(`${T}: hotový podhled jde z okolí poslat zpátky beze změny a úroveň přidat`, () => {
    const { ai, call, context } = session();
    const { ceilingId } = call<Made>('ceiling.compose', fromSentence(context()));
    const design = () => {
      const s = solvedCeiling(ai.model, ceilingId);
      return s && ceilingDesign(ai.model, s);
    };
    const was = design();
    const levels = context().ceiling?.levels ?? [];
    const data = ai.model.ceilings[ceilingId];
    call('ceiling.compose', { ceilingId, levels });
    expect(design()).toEqual(was);
    expect(ai.model.ceilings[ceilingId]).toEqual(data);
    const more = {
      kind: 'island',
      name: 'Nad sedačkou',
      center: { x: 5400, y: 2500 },
      width: 1400,
      depth: 900,
    };
    const r = call<Made>('ceiling.compose', {
      ceilingId,
      levels: [...levels, { ...more, edge: 'floating' }],
    });
    expect(r.levels.map((l) => l.name)).toContain('Nad sedačkou');
    expect(r.design.find((d) => d.name === 'Nad sedačkou')?.note).toBe('1 400 × 900, plovoucí hrana');
  });

  it(`${T}: chyba v popisu řekne, které úrovně se týká, a nic nezmění`, () => {
    const { ai, model, context } = session();
    const roomId = context().room.id;
    const r = ai.call('ceiling.compose', { roomId, levels: [{ kind: 'drop', name: 'Nad barem' }] });
    expect(r.error?.message).toMatch(/Nad barem: Zadej points/);
    expect(ai.model).toBe(model);
  });
});
