// Předmět ve společných službách (kontrola rozdílu P1 krok 1): zrcadlení a otočení výběrem, kopie,
// celistvost modelu, materiály typu (smazání jen s náhradou), skupina s předmětem, celé počty kusů.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { materialUsage } from '../material/usage.ts';
import type { Model } from '../model/types.ts';
import { fixture } from '../testing/fixture.ts';
import { itemOutline } from './frame.ts';

const N = 'STAV-predmety P1 7';

function scene(template = 'sofa', extra: Record<string, unknown> = {}) {
  const f = fixture();
  const [id] = f.run('item.place', { template, storeyId: f.storeyId, point: vec(1000, 1000), ...extra });
  return { f, id: id as string, it: () => f.model.items[id as string]! };
}

const round = (pts: { x: number; y: number }[]) =>
  pts.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).sort();

describe(N, () => {
  it(`${N}: zrcadlení výběrem podle svislé osy – obrys zrcadlově, příznak mirrored, čelo míří stejně`, () => {
    const { f, id, it } = scene();
    const before = itemOutline(f.model, it());
    f.run('selection.transform', { itemIds: [id], mirror: { a: vec(0, 0), b: vec(0, 1000) } });
    expect(it().mirrored).toBe(true);
    expect(round(itemOutline(f.model, it()))).toEqual(round(before.map((p) => ({ x: -p.x, y: p.y }))));
    // Čelo dál k −y: vkládací bod (zadní hrana) má největší y.
    expect(it().point.x).toBeCloseTo(-1000);
    expect(it().point.y).toBeCloseTo(1000);
    expect(Math.max(...itemOutline(f.model, it()).map((p) => p.y))).toBeCloseTo(1000);
  });

  it(`${N}: otočení výběrem o 90° a kopie výběrem`, () => {
    const { f, id, it } = scene('chair');
    f.run('selection.transform', { itemIds: [id], rotate: { center: vec(1000, 1000), angleDeg: 90 } });
    expect(it().rotation).toBe(90);
    // Čelo k +x po otočení o 90° proti směru hodin (−y → +x).
    expect(Math.max(...itemOutline(f.model, it()).map((p) => p.x))).toBeCloseTo(1520);
    const [copy] = f.run('selection.copy', { itemIds: [id], vectors: [{ x: 2000, y: 0 }] });
    expect(f.model.items[copy!]).toMatchObject({
      typeId: it().typeId,
      rotation: 90,
      point: { x: 3000, y: 1000 },
    });
  });

  it(`${N}: celistvost – chybějící typ, podlaží a materiál typu se ohlásí`, () => {
    const { f, it } = scene();
    expect(checkIntegrity(f.model, { errorsOnly: true })).toEqual([]);
    const t = f.model.itemTypes[it().typeId]!;
    const broken: Model = {
      ...f.model,
      items: { [it().id]: { ...it(), typeId: 'nic', storeyId: 'nikde' } },
      itemTypes: { [t.id]: { ...t, materials: { ...t.materials, legs: 'zadny' } } },
    };
    const text = JSON.stringify(checkIntegrity(broken, { errorsOnly: true }));
    expect(text).toContain('typeId');
    expect(text).toContain('storeyId');
    expect(text).toContain('materials.legs');
  });

  it(`${N}: celistvost – typ s neznámou šablonou se ohlásí (kresba a výběr ho přeskočí)`, () => {
    const { f, it } = scene();
    const t = f.model.itemTypes[it().typeId]!;
    const broken = {
      ...f.model,
      itemTypes: { [t.id]: { ...t, source: { template: 'raketa' } } },
    } as unknown as Model;
    expect(JSON.stringify(checkIntegrity(broken, { errorsOnly: true }))).toContain('source.template');
    expect(itemOutline(broken, it())).toEqual([]);
  });

  it(`${N}: materiál role typu – počítá se použití, smazat jde jen s náhradou`, () => {
    const { f, it } = scene('table');
    const t = () => f.model.itemTypes[it().typeId]!;
    const wood = t().materials['top']!;
    expect(materialUsage(f.model, wood).elements).toBe(1);
    expect(f.editor.execute('material.delete', { materialId: wood }).ok).toBe(false);
    const other = Object.values(f.model.materials).find((m) => m.id !== wood)!.id;
    f.run('material.delete', { materialId: wood, replacementId: other });
    expect(t().materials['top']).toBe(other);
  });

  it(`${N}: skupina s předmětem – smazání skupiny smaže i předmět`, () => {
    const { f, id } = scene();
    const [g] = f.run('group.create', { memberIds: [id], name: 'Sedačka' });
    f.run('group.delete', { groupIds: [g] });
    expect(f.model.items[id]).toBeUndefined();
  });

  it(`${N}: počet kusů musí být celé číslo`, () => {
    const { f, id } = scene();
    const r = f.editor.execute('item.update', { itemId: id, params: { seats: 2.5 } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.message).toMatch(/celý počet/);
  });
});
