// Vnější tvar střechy při úpravě vrstev pod nosnou (nález z praxe 2026-12-30).
import { describe, expect, it } from 'vitest';
import { roofTopside, zAt } from '../../wall-roof/underside.ts';
import type { Roof } from '../../roof/types.ts';
import { fixture } from '../../testing/fixture.ts';

const P = 'základ 10 / nález z praxe 2026-12-30 spodní vrstva střechy';
const AT = { x: 3000, y: 800 };

/** Střecha 25° se skladbou odspodu: podhled 13, vata 60, krokve 180 (nosná), latě 40, krytina 30. */
function setup(core = 2) {
  const f = fixture();
  const typeId = Object.values(f.model.roofTypes).find((t) => t.mark === 'R1')!.id;
  const compositionId = f.model.roofTypes[typeId]!.compositionId;
  const materialId = f.model.compositions[compositionId]!.layers[0]!.materialId;
  [13, 60, 180, 40, 30].forEach((thickness, i) =>
    f.run('roofType.addLayer', {
      ...{ typeId, index: i },
      layer: { materialId, thickness, function: i === core ? 'core' : 'finish' },
    }),
  );
  while (f.model.compositions[compositionId]!.layers.length > 5)
    f.run('roofType.removeLayer', { typeId, layerIndex: 5 });
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId, shape: 'gable', slope: 25, refOffset: 3000 },
    rect: { a: { x: 0, y: 0 }, b: { x: 6000, y: 4000 } },
  });
  const roof = () => f.model.elements[roofId] as Roof;
  const top = () => Math.min(...roofTopside(f.model, roof()).map((p) => zAt(p, AT)));
  const run = (name: string, p: object) => {
    const r = f.editor.execute(name, { typeId, ...p });
    if (!r.ok) throw new Error(r.error.message);
    return (r.notes ?? []).join(' ');
  };
  return { f, roof, top, run };
}

describe(P, () => {
  it(`${P}: smazání vrstvy pod nosnou krytinu nepohne`, () => {
    const { roof, top, run } = setup();
    const was = top();
    expect(run('roofType.removeLayer', { layerIndex: 1 })).toBe('');
    expect(top()).toBeCloseTo(was, 3);
    expect(roof().refOffset).toBe(3000);
  });

  it(`${P}: smazání spodní nosné vrstvy – krytina zůstane, čára se posune a program to řekne; Zpět vrátí`, () => {
    const { f, roof, top, run } = setup(1);
    run('roofType.updateLayer', { layerIndex: 2, function: 'core' });
    const was = top();
    expect(run('roofType.removeLayer', { layerIndex: 1 })).toMatch(/krytina zůstala na místě/);
    expect(top()).toBeCloseTo(was, 3);
    expect(roof().refOffset).toBeCloseTo(3000 + 60 / Math.cos((25 * Math.PI) / 180), 3);
    f.editor.undo();
    expect(roof().refOffset).toBe(3000);
    expect(top()).toBeCloseTo(was, 3);
  });

  it(`${P}: sloučení přes funkci nosná a přesun vrstvy krytinu nepohne`, () => {
    const { top, run } = setup();
    const was = top();
    run('roofType.updateLayer', { layerIndex: 1, function: 'core' });
    expect(top()).toBeCloseTo(was, 3);
    run('roofType.moveLayer', { from: 0, to: 2 });
    expect(top()).toBeCloseTo(was, 3);
  });

  it(`${P}: sloučení zesílením nosné vrstvy krytinu zvedne a program řekne o kolik snížit čáru`, () => {
    const { top, run, roof, f } = setup();
    const was = top();
    run('roofType.removeLayer', { layerIndex: 1 });
    const note = run('roofType.updateLayer', { layerIndex: 1, thickness: 240 });
    expect(note).toMatch(/zvedla o 60 mm .*sniž výšku referenční čáry o 66 mm/);
    f.run('roof.update', { roofIds: [roof().id], refOffset: 3000 - 60 / Math.cos((25 * Math.PI) / 180) });
    expect(top()).toBeCloseTo(was, 3);
  });

  it(`${P}: silnější krytina roste nahoru jako dosud`, () => {
    const { top, run } = setup();
    const was = top();
    expect(run('roofType.updateLayer', { layerIndex: 4, thickness: 50 })).toBe('');
    expect(top()).toBeCloseTo(was + 20 / Math.cos((25 * Math.PI) / 180), 3);
  });
});
