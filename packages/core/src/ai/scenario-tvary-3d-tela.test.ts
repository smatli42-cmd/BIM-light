// AI scénář – složitější tělesa předmětů (docs/STAV-tvary-3d.md J, P, L): AI jen JSON voláními sloučí díly křesla do
// jednoho tělesa se zaobleným spojem, vede obrys po křivce a přidá šev a kedr; hlášky ji dovedou k opravě.
import { beforeAll, describe, expect, it } from 'vitest';
import type { CustomTemplateDef, PartDef } from '../item-template/custom-types.ts';
import { itemSolids } from '../item/solids.ts';
import { meshVolume } from '../mesh/index.ts';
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
