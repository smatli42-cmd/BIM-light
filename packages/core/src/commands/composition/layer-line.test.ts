// Čára vrstvy příkazy (docs/editor-typu-skladby.md 27, 32): zapnout, vypnout, rozdělit, kopie, převzetí do projektu.
import { describe, expect, it } from 'vitest';
import type { Model } from '../../model/types.ts';
import { serializeProject } from '../../persistence/index.ts';
import { fixture } from '../../testing/fixture.ts';

const P = 'editor-typu-skladby / čára vrstvy';
const roofType = (m: Model) => Object.values(m.roofTypes)[0]!;
const edges = (m: Model, id: string) => m.compositions[id]!.layers.map((l) => l.line ?? '-');

describe(`${P}: příkazy`, () => {
  it(`${P}: zapne a vypne se u střechy, desky i stěny; none pole smaže`, () => {
    const f = fixture();
    const roof = roofType(f.model);
    f.run('roofType.updateLayer', { typeId: roof.id, layerIndex: 1, line: 'inner' });
    expect(edges(f.model, roof.compositionId)[1]).toBe('inner');
    f.run('roofType.updateLayer', { typeId: roof.id, layerIndex: 1, line: 'none' });
    expect(f.model.compositions[roof.compositionId]!.layers.some((l) => 'line' in l)).toBe(false);
    const slab = Object.values(f.model.slabTypes)[0]!;
    f.run('slabType.updateLayer', { typeId: slab.id, layerIndex: 0, line: 'outer' });
    expect(edges(f.model, slab.compositionId)[0]).toBe('outer');
    const typeId = f.type('Obvodová zateplená 465');
    f.run('wallType.updateLayer', { typeId, layerIndex: 1, line: 'outer' });
    const band = f.model.wallTypes[typeId]!.bands[0]!;
    expect(band.layers[1]!.line).toBe('outer');
    expect(edges(f.model, band.compositionId!)[1]).toBe('outer');
  });

  it(`${P}: jiná změna vrstvy čáru nechá; rozdělení a kopie ji nechají jen na původní hraně`, () => {
    const f = fixture();
    const typeId = f.type('Obvodová zateplená 465');
    const compositionId = f.model.wallTypes[typeId]!.bands[0]!.compositionId!;
    f.run('wallType.updateLayer', { typeId, layerIndex: 2, line: 'outer' });
    const before = f.model.compositions[compositionId]!.layers[2]!;
    f.run('wallType.updateLayer', { typeId, layerIndex: 2, thickness: before.thickness + 20 });
    expect(edges(f.model, compositionId)[2]).toBe('outer');
    f.run('composition.splitLayer', { compositionId, layerIndex: 2 });
    expect(edges(f.model, compositionId).slice(2, 4)).toEqual(['-', 'outer']);
    f.run('wallType.updateLayer', { typeId, layerIndex: 3, line: 'inner' });
    f.run('composition.copyLayer', { compositionId, layerIndex: 3 });
    expect(edges(f.model, compositionId).slice(3, 5)).toEqual(['inner', '-']);
  });

  it(`${P}: kopie typu a převzetí nastavení do jiného projektu čáru drží`, () => {
    const a = fixture();
    const wall = a.type('Obvodová zateplená 465');
    a.run('wallType.updateLayer', { typeId: wall, layerIndex: 1, line: 'inner' });
    a.run('roofType.updateLayer', { typeId: roofType(a.model).id, layerIndex: 1, line: 'outer' });
    const [copy] = a.run('roofType.duplicate', {
      typeId: roofType(a.model).id,
      name: 'S čárou',
      ownComposition: true,
    });
    expect(edges(a.model, a.model.roofTypes[copy!]!.compositionId)[1]).toBe('outer');
    const b = fixture();
    b.run('project.applyStandards', {
      source: JSON.parse(serializeProject(a.model)),
      parts: { wallTypes: true, roofTypes: true },
      modes: { wallTypes: 'overwrite', roofTypes: 'overwrite' },
    });
    const got = b.model.wallTypes[b.type('Obvodová zateplená 465')]!.bands[0]!;
    expect(got.layers[1]!.line).toBe('inner');
    const taken = Object.values(b.model.roofTypes).find((t) => t.name === 'S čárou')!;
    expect(edges(b.model, taken.compositionId)[1]).toBe('outer');
  });
});
