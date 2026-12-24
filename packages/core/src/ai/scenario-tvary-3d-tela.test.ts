// AI scénář – složitější tělesa předmětů (docs/STAV-tvary-3d.md J, P, L): AI jen JSON voláními sloučí díly křesla do
// jednoho tělesa se zaobleným spojem, vede obrys po křivce a přidá šev a kedr; hlášky ji dovedou k opravě.
import { beforeAll, describe, expect, it } from 'vitest';
import type { CustomTemplateDef, PartDef } from '../item-template/custom-types.ts';
import { itemSolids } from '../item/solids.ts';
import { meshVolume } from '../mesh/index.ts';
import { drawSection } from '../section/draw.ts';
import { loadTestKernel } from '../testing/solid-kernel.ts';
import { must, start } from './scenario-helpers.ts';

beforeAll(loadTestKernel);

const LATKA = [{ key: 'latka', label: 'Látka' }];
const box = (id: string, name: string, at: Pick<PartDef, 'x' | 'y' | 'z' | 'dx' | 'dy' | 'dz'>): PartDef => ({
  ...{ id, name, role: 'latka', shape: { kind: 'box' } },
  ...at,
});

/** Sedák s opěrákem a područkou; spoje mají poloměr podle míry. */
const armchair = (radius: number): CustomTemplateDef => ({
  ...{ name: 'Křeslo hranaté', markPrefix: 'KH', roles: LATKA },
  params: [
    { key: 'šířka', label: 'Šířka', unit: 'mm', default: 700, min: 600, max: 900 },
    { key: 'spoj', label: 'Zaoblení spojů', unit: 'mm', default: radius, min: 0, max: radius },
  ],
  parts: [
    box('sedak', 'Sedák', { x: 0, y: 0, z: 0, dx: 'šířka', dy: 700, dz: 400 }),
    {
      ...box('operak', 'Opěrák', { x: 0, y: 0, z: 390, dx: 'šířka', dy: 120, dz: 400 }),
      join: { to: 'sedak', radius: 'spoj' },
    },
    {
      ...box('podrucka', 'Područka', { x: 0, y: 0, z: 390, dx: 100, dy: 700, dz: 200 }),
      ...{ mirror: 'x', join: { to: 'sedak', radius: 'spoj' } },
    },
  ],
});

describe('AI scénář: STAV-tvary-3d J 8 – sloučené díly se zaobleným spojem', () => {
  it('STAV-tvary-3d J 8: AI sloučí díly, poloměr změní mírou a spoj zruší', () => {
    const c = start();
    expect(JSON.stringify(c.ai.call('itemTemplate.language', {}))).toContain('join { to: id dílu, radius }');
    const definition = armchair(60);
    expect(c.ai.call('itemTemplate.flex', { definition })).toMatchObject({ ok: true });
    const [template] = c.ai.call<string[]>('itemTemplate.create', { definition });
    const [id] = c.ai.call<string[]>('item.place', { template, storeyId: c.storeyId, point: { x: 0, y: 0 } });
    const solids = () => itemSolids(c.ai.model(), must(c.ai.model().items[must(id)])).filter((s) => s.mesh);
    const volume = () => solids().reduce((v, s) => v + meshVolume(must(s.mesh).local), 0);
    expect(solids()).toHaveLength(1);
    const wide = volume();
    c.ai.call('item.update', { itemId: id, params: { spoj: 20 } });
    expect(volume()).toBeLessThan(wide - 1e5);
    const plain = { ...definition, parts: definition.parts.map(({ join: _, ...p }) => p) };
    c.ai.call('itemTemplate.update', { id: template, definition: plain });
    expect(solids()).toHaveLength(0);
  });

  it('STAV-tvary-3d J 8: poloměr, který se nevejde, opraví AI podle hlášky', () => {
    const c = start();
    const narrow = (radius: number): CustomTemplateDef => ({
      ...{ name: 'Žlab', markPrefix: 'ZL', params: [], roles: LATKA },
      parts: [
        box('dno', 'Dno', { x: 0, y: 0, z: 0, dx: 400, dy: 300, dz: 50 }),
        {
          ...box('bok', 'Boky', { x: 100, y: 50, z: 40, dx: 200, dy: 200, dz: 200 }),
          shape: {
            ...{ kind: 'extrusion', axis: 'z', fit: 'exact' },
            contour: { points: [[0, 0], [200, 0], [200, 200], [150, 200], [150, 50], [50, 50], [50, 200], [0, 200]] }, // prettier-ignore
          },
          join: { to: 'dno', radius },
        },
      ],
    });
    const bad = c.ai.raw('itemTemplate.create', { definition: narrow(80) });
    expect(bad.ok).toBe(false);
    const most = Number(/parts\[1\]\.join\.radius: .*nejvýš asi (\d+) mm/.exec(must(bad.error).message)?.[1]);
    expect(most).toBeGreaterThan(30);
    c.ai.call('itemTemplate.create', { definition: narrow(most) });
  });
});

/** Madlo vedené po lomené dráze s ohybem; tloušťka obrysu je míra. */
const rest = (thick: number): CustomTemplateDef => ({
  ...{ name: 'Opěrka ohnutá', markPrefix: 'OO', roles: LATKA },
  params: [{ key: 'tl', label: 'Tloušťka', unit: 'mm', default: thick, min: 20, max: thick }],
  parts: [
    {
      ...{ id: 'opera', name: 'Opěrka', role: 'latka', x: 100, y: 0, z: 100 },
      shape: {
        ...{ kind: 'sweep', bend: 60, startFillet: 5, endFillet: 5, smooth: true },
        path: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 400, z: 0 }, { x: 300, y: 400, z: 0 }], // prettier-ignore
        sections: [
          { at: 0, contour: { roundRect: ['tl', 40, 10] } },
          { at: 2, contour: { ellipse: ['tl', 30] } },
        ],
      },
    },
  ],
});

describe('AI scénář: STAV-tvary-3d P 8 – obrysy po dráze', () => {
  it('STAV-tvary-3d P 8: AI vede opěrku po dráze, obrys zmenší podle hlášky a změní míru', () => {
    const c = start();
    const help = JSON.stringify(c.ai.call('itemTemplate.language', {}));
    expect(help).toMatch(/sweep.*path.*sections.*startFillet/);
    const bad = c.ai.raw('itemTemplate.create', { definition: rest(160) });
    expect(bad.ok).toBe(false);
    const hit = /parts\[0\]\.shape\.path\[1\]: .*sahá (\d+) mm, vejde se nejvýš (\d+) mm/.exec(
      must(bad.error).message,
    );
    const [reach, most] = [Number(hit?.[1]), Number(hit?.[2])];
    expect(reach).toBeGreaterThan(most);
    const definition = rest(2 * most - 10);
    expect(c.ai.call('itemTemplate.flex', { definition })).toMatchObject({ ok: true });
    const [template] = c.ai.call<string[]>('itemTemplate.create', { definition });
    const [id] = c.ai.call<string[]>('item.place', { template, storeyId: c.storeyId, point: { x: 0, y: 0 } });
    const size = () =>
      must(c.ai.call<{ items: { size: { depth: number } }[] }>('item.list', {}).items[0]).size;
    const before = size().depth;
    c.ai.call('item.update', { itemId: id, params: { tl: 40 } });
    expect(size().depth).toBeCloseTo(before - most + 25, 0);
  });
});

/** Taburet; čára po obvodu ve výšce `at`, s průměrem je to kedr. */
const stool = (at: number, d?: number): CustomTemplateDef => ({
  ...{ name: 'Taburet s lemem', markPrefix: 'TL', params: [] },
  roles: [...LATKA, { key: 'kedr', label: 'Kedr' }],
  parts: [
    box('sedak', 'Sedák', { x: 0, y: 0, z: 0, dx: 500, dy: 500, dz: 400 }),
    {
      ...{ id: 'lem', name: 'Lem', role: 'kedr', x: 0, y: 0, z: 0 },
      shape: { kind: 'trim', on: 'sedak', plane: { axis: 'z', at }, ...(d !== undefined && { d }) },
    },
  ],
});

describe('AI scénář: STAV-tvary-3d L 8 – šev a kedr', () => {
  it('STAV-tvary-3d L 8: AI vyšije šev, opraví rovinu podle hlášky, změní ho na kedr; pohled ho kreslí podle podrobnosti', () => {
    const c = start();
    expect(JSON.stringify(c.ai.call('itemTemplate.language', {}))).toMatch(/trim.*follow.*plane/);
    const bad = c.ai.raw('itemTemplate.create', { definition: stool(450) });
    const top = Number(/plane\.at: .*díl sahá od 0 do (\d+)/.exec(must(bad.error).message)?.[1]);
    expect(top).toBe(400);
    const [template] = c.ai.call<string[]>('itemTemplate.create', { definition: stool(top - 50) });
    c.ai.call<string[]>('item.place', { template, storeyId: c.storeyId, point: { x: 0, y: 0 } });
    const line = { start: { x: -2000, y: -2000 }, end: { x: 3000, y: -2000 } };
    const [view] = c.ai.call<string[]>('section.create', { ...line, direction: 'left', kind: 'elevation' });
    /** Výšky vodorovných čar předmětu v pohledu (bez obrysu taburetu 0 a 400). */
    const levels = (detail: 'coarse' | 'medium' | 'fine') => {
      const m = c.ai.model();
      const sec = must(m.sections[must(view)]);
      const set = {
        ...m,
        sections: { ...m.sections, [sec.id]: { ...sec, local: { ...sec.local, detail } } },
      };
      const own = drawSection(set, sec.id).primitives.filter((p) => p.kind === 'line');
      const flat = own.flatMap((p) => {
        const z = p.points.map((q) => Math.round(q.y));
        return new Set(z).size === 1 && z[0] !== 0 && z[0] !== 400 ? [must(z[0])] : [];
      });
      return [...new Set(flat)].sort((a, b) => a - b);
    };
    expect([levels('coarse'), levels('medium'), levels('fine')]).toEqual([[], [350], [350]]);
    c.ai.call('itemTemplate.update', { id: template, definition: stool(top - 50, 8) });
    expect(levels('coarse')).toEqual([]);
    expect(levels('medium')).toEqual([350]);
    expect(levels('fine')).toEqual([346, 354]);
  });
});
