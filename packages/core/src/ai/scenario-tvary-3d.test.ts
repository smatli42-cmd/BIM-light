// AI scénář – 3D tvary předmětů (docs/STAV-tvary-3d.md T2 / 8): AI jen JSON voláními založí umyvadlo na desku
// z rotace profilu a sifon z trubky, umístí je na pracovní desku (otvor odpadu se vyřízne), změní průměr,
// zkontroluje řez; chybný tvar vrátí chybu s cestou; celé založení je jeden krok Zpět.
import { beforeAll, describe, expect, it } from 'vitest';
import { AiSession } from '../ai-session/session.ts';
import { sequentialIds } from '../ids/index.ts';
import { itemSolids } from '../item/solids.ts';
import { edges3d, meshVolume } from '../mesh/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { ROUND_BASIN, TUBE_TRAP } from '../samples/item-template-round.ts';
import { WALL_BASIN } from '../samples/item-template-hollow.ts';
import type { PartShape } from '../item-template/custom-types.ts';
import { SHELL_BASIN } from '../samples/item-template-shell.ts';
import { DRILLED_BASIN } from '../samples/item-template-void.ts';
import { WC_BODY } from '../samples/item-template-loft.ts';
import { loadTestKernel } from '../testing/solid-kernel.ts';
import { must, room, start } from './scenario-helpers.ts';

const T = 'STAV-tvary-3d T2 / 8';

interface ItemRow {
  id: string;
  size: { width: number; depth: number; height: number };
  cutouts?: { host: { worktop?: string }; shape: string; width: number }[];
}
interface CutRow {
  elementId: string;
  u0: number;
  u1: number;
}

/** Skříňka s deskou u levé stěny, na ní umyvadlo a pod ním sifon. */
function washbasin(c: ReturnType<typeof start>) {
  const [left] = room(c);
  const [cab] = c.ai.call<string[]>('cabinet.create', {
    ...{ wallId: left, point: { x: 200, y: 1000 } },
    ...{ width: 800, height: 760, depth: 520, plinth: 100 },
  });
  const [wt] = c.ai.call<string[]>('worktop.create', { cabinetIds: [cab] });
  const place = (definition: object, extra: object) => {
    const [template] = c.ai.call<string[]>('itemTemplate.create', { definition });
    return must(c.ai.call<string[]>('item.place', { template, storeyId: c.storeyId, ...extra })[0]);
  };
  const basin = place(ROUND_BASIN, {
    point: { x: 270, y: 1000 },
    mount: { kind: 'face', host: { worktop: wt } },
  });
  const trap = place(TUBE_TRAP, { point: { x: 270, y: 1000 } });
  c.ai.call('item.update', { itemId: trap, elevation: 450 });
  return { wt, basin, trap };
}

describe(`AI scénář: ${T} – umyvadlo z rotace a trubkový sifon`, () => {
  it(`${T}: AI najde tvary v popisu jazyka, založí umyvadlo s otvorem a sifon, změna průměru se projeví v řezu`, () => {
    const c = start();
    expect(JSON.stringify(c.ai.call('itemTemplate.language', {}))).toMatch(/revolve[\s\S]*tube/);
    expect(c.ai.call('itemTemplate.flex', { definition: ROUND_BASIN })).toMatchObject({ ok: true });
    const { wt, basin, trap } = washbasin(c);
    const row = (id: string) =>
      must(c.ai.call<{ items: ItemRow[] }>('item.list', {}).items.find((r) => r.id === id));
    expect(row(basin).size).toMatchObject({ width: 420, depth: 420, height: 140 });
    expect(row(basin).cutouts?.[0]).toMatchObject({ host: { worktop: wt }, shape: 'circle', width: 45 });
    expect(row(trap).size.height).toBeCloseTo(276, 0);

    // Svislá rovina rovnoběžná se stěnou středem umyvadla.
    const at = c.ai.call<{ items: { id: string; point: { x: number } }[] }>('item.list', {});
    expect(at.items.length).toBe(2);
    const [sectionId] = c.ai.call<string[]>('section.create', {
      ...{ start: { x: 270, y: -500 }, end: { x: 270, y: 3000 } },
      ...{ direction: 'left', kind: 'section' },
    });
    const width = () => {
      const { cut } = c.ai.call<{ cut: CutRow[] }>('section.elements', { sectionId });
      const own = cut.filter((r) => r.elementId === basin);
      return Math.max(...own.map((r) => r.u1)) - Math.min(...own.map((r) => r.u0));
    };
    const before = width();
    expect(before).toBeGreaterThan(300);
    c.ai.call('item.update', { itemId: basin, params: { průměr: 480 } });
    expect(row(basin).size.width).toBe(480);
    expect(width()).toBeGreaterThan(before + 40);
  });

  it(`${T}: chybný profil a ohyb vrátí chybu s cestou, nic se nezapíše`, () => {
    const c = start();
    const across = {
      ...ROUND_BASIN,
      parts: ROUND_BASIN.parts.map((p) =>
        p.shape.kind === 'revolve' ? { ...p, shape: { ...p.shape, offset: -50 } } : p,
      ),
    };
    const bad = c.ai.raw('itemTemplate.create', { definition: across });
    expect(bad.ok).toBe(false);
    expect(bad.error?.message).toMatch(/parts\[0\]\.shape\.profile: .*přes osu/);
    const tight = { ...TUBE_TRAP, params: TUBE_TRAP.params.map((q) => ({ ...q, max: 400 })) };
    const flex = c.ai.call<{ ok: boolean }>('itemTemplate.flex', { definition: tight });
    expect(flex.ok).toBe(false);
  });

  it(`${T}: založení šablony i kusu v dávce = jeden krok Zpět`, () => {
    const newId = sequentialIds();
    const ai = new AiSession(createEmptyProject(newId, 'Dům'), { newId, stepPrefix: 'AI: ' });
    const before = ai.model;
    const storeyId = Object.keys(before.storeys)[0];
    ai.call('ai.batch', { action: 'begin', label: 'Umyvadlo' });
    const made = ai.call('command.run', { name: 'itemTemplate.create', args: { definition: ROUND_BASIN } });
    const template = (made.data as { created: string[] }).created[0];
    const args = { template, storeyId, point: { x: 0, y: 0 }, mount: { kind: 'free' } };
    expect(ai.call('command.run', { name: 'item.place', args }).ok).toBe(true);
    expect(ai.call('ai.batch', { action: 'commit' }).data).toMatchObject({ steps: 1 });
    expect(ai.call('history.undo').data).toMatchObject({ undone: 'AI: Umyvadlo' });
    expect(ai.model).toBe(before);
  });
});

const T3 = 'STAV-tvary-3d T3 / 8';

describe(`AI scénář: ${T3} – tělo WC z přechodu`, () => {
  it(`${T3}: AI najde přechod a obrysové funkce, opraví zaoblení podle hlášky, založí WC a změní vyložení`, () => {
    const c = start();
    expect(JSON.stringify(c.ai.call('itemTemplate.language', {}))).toMatch(/loft[\s\S]*dShape/);
    const [body, seat] = WC_BODY.parts;
    const rounded = (rimFillet: number) => ({
      ...WC_BODY,
      parts: [{ ...body, shape: { ...body!.shape, rimFillet } }, seat],
    });
    const bad = c.ai.call<{ issues: { path: string; message: string }[] }>('itemTemplate.evaluate', {
      definition: rounded(400),
    });
    expect(bad.issues[0]?.path).toBe('parts[0].shape.rimFillet');
    const [template] = c.ai.call<string[]>('itemTemplate.create', { definition: rounded(10) });
    const [id] = c.ai.call<string[]>('item.place', {
      ...{ template, storeyId: c.storeyId, point: { x: 1000, y: 1000 } },
    });
    const depth = () =>
      must(c.ai.call<{ items: ItemRow[] }>('item.list', {}).items.find((r) => r.id === id)).size.depth;
    expect(depth()).toBeCloseTo(530, 3);
    c.ai.call('item.update', { itemId: id, params: { hloubka: 500 } });
    expect(depth()).toBeCloseTo(500, 3);
  });
});

const T4 = 'STAV-tvary-3d T4 / 8';

describe(`AI scénář: ${T4} – závěsné umyvadlo s prohlubní`, () => {
  it(`${T4}: AI najde prohlubeň, zesílí dno podle hlášky, zkusí rozsahy, založí umyvadlo a prohloubí mísu`, () => {
    const c = start();
    expect(JSON.stringify(c.ai.call('itemTemplate.language', {}))).toMatch(/hollow \{ sections/);
    const [part] = WALL_BASIN.parts;
    const shape = part!.shape as Extract<typeof part, object>['shape'] & { hollow: { sections: object[] } };
    const deep = (at: number | string) => ({
      ...WALL_BASIN,
      parts: [
        {
          ...part,
          shape: {
            ...shape,
            hollow: {
              ...shape.hollow,
              sections: [shape.hollow.sections[0], { ...shape.hollow.sections[1], at }],
            },
          },
        },
      ],
    });
    const bad = c.ai.call<{ issues: { path: string; message: string }[] }>('itemTemplate.evaluate', {
      definition: deep(-158),
    });
    expect(bad.issues[0]).toMatchObject({ path: 'parts[0].shape.hollow.sections[1]' });
    expect(bad.issues[0]?.message).toMatch(/dno má tloušťku jen 2 mm, nejméně 3 – posuň ho aspoň na -157/);
    const definition = deep('-mísa');
    expect(c.ai.call('itemTemplate.flex', { definition })).toMatchObject({ ok: true });
    const [template] = c.ai.call<string[]>('itemTemplate.create', { definition });
    const [id] = c.ai.call<string[]>('item.place', {
      ...{ template, storeyId: c.storeyId, point: { x: 1000, y: 1000 } },
    });
    c.ai.call('item.update', { itemId: id, params: { mísa: 130 } });
    const row = must(c.ai.call<{ items: ItemRow[] }>('item.list', {}).items.find((r) => r.id === id));
    expect(row.size).toMatchObject({ width: 600, depth: 450 });
  });
});

const H6 = 'STAV-tvary-3d H / 6';

describe(`AI scénář: ${H6} – hrany ve 3D`, () => {
  it(`${H6}: AI vynutí hranu dna, zase ji vypne a špatnou hodnotu opraví podle hlášky`, () => {
    const c = start();
    expect(JSON.stringify(c.ai.call('itemTemplate.language', {}))).toMatch(/always/);
    const [part] = WALL_BASIN.parts;
    const shape = part!.shape as Extract<typeof part, object>['shape'] & { hollow: { sections: object[] } };
    const [rim, floor] = shape.hollow.sections;
    const withEdge = (edge: unknown) => {
      const hollow = { ...shape.hollow, sections: [rim, { ...floor, edge }] };
      return { ...WALL_BASIN, parts: [{ ...part, shape: { ...shape, hollow } }] };
    };
    const bad = c.ai.call<{ issues: { path: string; message: string }[] }>('itemTemplate.evaluate', {
      definition: withEdge('vždy'),
    });
    expect(bad.issues[0]?.path).toBe('parts[0].shape.hollow.sections[1].edge');
    expect(bad.issues[0]?.message).toContain('"always"');
    const [template] = c.ai.call<string[]>('itemTemplate.create', { definition: withEdge('always') });
    const [id] = c.ai.call<string[]>('item.place', {
      ...{ template, storeyId: c.storeyId, point: { x: 1000, y: 1000 } },
    });
    const drawn = () => {
      const { local } = must(itemSolids(c.ai.model(), must(c.ai.model().items[id!]))[0]?.mesh);
      return edges3d(local, [], []).lines.length;
    };
    const forced = drawn();
    c.ai.call('itemTemplate.update', { id: template, definition: withEdge(false) });
    expect(drawn()).toBeLessThan(forced);
  });
});

const K7 = 'STAV-tvary-3d K / 7, Z / 7';

describe(`AI scénář: ${K7} – duté umyvadlo se sklonem stěn`, () => {
  beforeAll(loadTestKernel);

  it(`${K7}: AI opraví zaoblení podle hlášky, založí duté umyvadlo, změní sklon a tloušťku a skořepinu vypne`, () => {
    const c = start();
    expect(JSON.stringify(c.ai.call('itemTemplate.language', {}))).toMatch(/shell \{ wall, open \}/);
    const [body, drain] = SHELL_BASIN.parts;
    const shape = body!.shape as Extract<PartShape, { kind: 'loft' }>;
    const [rim, floor, low] = shape.hollow!.sections;
    const withBody = (s: object) => ({
      ...SHELL_BASIN,
      parts: [{ ...body, shape: { ...shape, ...s } }, drain],
    });
    const rounded = (fillet: number) =>
      withBody({ hollow: { ...shape.hollow, sections: [rim, { ...floor, fillet }, low] } });
    type Eval = { issues: { path: string; message: string }[] };
    const bad = c.ai.call<Eval>('itemTemplate.evaluate', { definition: rounded(900) });
    expect(bad.issues[0]?.path).toBe('parts[0].shape.hollow.sections[1].fillet');
    const most = Number(/nejvýš (\d+) mm/.exec(bad.issues[0]!.message)?.[1]);
    expect(most).toBeGreaterThan(20);
    const definition = rounded(20);
    expect(c.ai.call('itemTemplate.flex', { definition })).toMatchObject({ ok: true });
    const [template] = c.ai.call<string[]>('itemTemplate.create', { definition });
    const [id] = c.ai.call<string[]>('item.place', {
      ...{ template, storeyId: c.storeyId, point: { x: 1000, y: 1000 } },
    });
    const volume = () =>
      meshVolume(must(itemSolids(c.ai.model(), must(c.ai.model().items[id!]))[0]?.mesh).local);
    const thin = volume();
    c.ai.call('item.update', { itemId: id, params: { stěna: 10, sklon: 80 } });
    expect(volume()).toBeGreaterThan(thin * 1.1);
    c.ai.call('itemTemplate.update', { id: template, definition: withBody({ shell: undefined }) });
    expect(volume()).toBeGreaterThan(thin * 1.5);
  });
});

const O8 = 'STAV-tvary-3d O / 8';

describe(`AI scénář: ${O8} – odečtení otvorů`, () => {
  beforeAll(loadTestKernel);

  it(`${O8}: AI odečte otvory z umyvadla, opraví odkaz na díl, vypne otvor baterie mírou a jeden díl smaže`, () => {
    const c = start();
    expect(JSON.stringify(c.ai.call('itemTemplate.language', {}))).toMatch(/odečíst/);
    type Eval = {
      issues: { path: string; message: string }[];
      parts: { part: string; triangles?: number }[];
    };
    const from = (id: string) => ({
      ...DRILLED_BASIN,
      parts: DRILLED_BASIN.parts.map((p) => (p.id === 'p' ? { ...p, from: [id] } : p)),
    });
    const bad = c.ai.call<Eval>('itemTemplate.evaluate', { definition: from('umyvadlo') });
    expect(bad.issues[0]?.path).toBe('parts[2].from[0]');
    const definition = from('t');
    const good = c.ai.call<Eval>('itemTemplate.evaluate', { definition });
    expect(good.issues).toEqual([]);
    expect(c.ai.call('itemTemplate.flex', { definition })).toMatchObject({ ok: true });
    const [template] = c.ai.call<string[]>('itemTemplate.create', { definition });
    const [id] = c.ai.call<string[]>('item.place', {
      ...{ template, storeyId: c.storeyId, point: { x: 1000, y: 1000 } },
    });
    const volume = () => {
      const item = must(c.ai.model().items[id!]);
      return meshVolume(must(itemSolids(c.ai.model(), item)[0]?.mesh).local);
    };
    const drilled = volume();
    c.ai.call('item.update', { itemId: id, params: { baterie: 0 } });
    const plain = volume();
    expect(plain).toBeGreaterThan(drilled + 10_000);
    c.ai.call('itemTemplate.removePart', { id: template, partId: 'k' });
    expect(volume()).toBeGreaterThan(plain + 100_000);
  });
});
