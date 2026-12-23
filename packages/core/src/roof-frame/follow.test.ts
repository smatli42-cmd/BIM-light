import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';
import { PROJECT_MIGRATIONS } from '../persistence/project-file.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import { createEmptyProject } from '../model/create.ts';

interface Beam {
  id: string;
  role: string;
  start: { x: number; y: number; z: number };
  end: { x: number; y: number; z: number };
  locked: boolean;
}
interface Frame {
  id: string;
  beams: number;
  lockedBeamIds: string[];
  removed: number;
}

function setup() {
  const c = start();
  const typeId = must(c.ai.call<{ id: string }[]>('roofType.list')[0]).id;
  const [roofId] = c.ai.call<string[]>('roof.create', {
    storeyId: c.storeyId,
    typeId,
    rect: { a: { x: 0, y: 0 }, b: { x: 8000, y: 6000 } },
    shape: 'gable',
    slope: 40,
    overhang: 400,
  });
  const id = must(roofId);
  c.ai.call('roofFrame.create', { roofId: id, collars: false });
  const beams = (role?: string) => c.ai.call<Beam[]>('beam.list', role ? { role } : {});
  const frame = () => must(c.ai.call<Frame[]>('roofFrame.list', { roofId: id })[0]);
  return { ...c, roofId: id, beams, frame };
}

describe('rozhodnutí 11 / krovy + základ 16: přepočet a zámek ruční úpravy', () => {
  it('základ 16: změna sklonu střechy přepočítá krokve, id zůstanou', () => {
    const c = setup();
    const before = c.beams('rafter');
    c.ai.call('roof.update', { roofIds: [c.roofId], slope: 30 });
    const after = c.beams('rafter');
    expect(after.map((b) => b.id).sort()).toEqual(before.map((b) => b.id).sort());
    const top = (bs: Beam[]) => Math.max(...bs.map((b) => b.end.z));
    expect(top(after)).toBeLessThan(top(before));
  });

  it('základ 16: posunutá krokev se zamkne a přepočet ji nepřepíše; Vrátit generátoru ji vrátí', () => {
    const c = setup();
    const r = must(c.beams('rafter')[3]);
    c.ai.call('beam.move', { beamIds: [r.id], vector: { x: 200, y: 0 } });
    expect(c.frame().lockedBeamIds).toEqual([r.id]);
    c.ai.call('roof.update', { roofIds: [c.roofId], slope: 30 });
    const kept = must(c.beams().find((b) => b.id === r.id));
    expect([kept.locked, kept.start.x, kept.end.z]).toEqual([true, r.start.x + 200, r.end.z]);
    c.ai.call('beam.restoreGenerator', { beamIds: [r.id] });
    const back = must(c.beams().find((b) => b.id === r.id));
    expect([back.locked, back.start.x]).toEqual([false, r.start.x]);
    expect(back.end.z).toBeLessThan(r.end.z);
  });

  it('základ 16 (revize RS-10): posun celého domu krov nezamkne, další změna střechy ho přepočítá', () => {
    const c = setup();
    const before = c.beams();
    const vector = { x: 3000, y: 0 };
    c.ai.call('selection.move', { roofIds: [c.roofId], beamIds: before.map((b) => b.id), vector });
    expect(c.frame().lockedBeamIds).toEqual([]);
    expect(c.beams().map((b) => Math.round(b.start.x))).toEqual(
      before.map((b) => Math.round(b.start.x + 3000)),
    );
    // Trám posunutý bez střechy zůstává ruční úpravou.
    const one = must(c.beams('rafter')[2]).id;
    c.ai.call('selection.move', { beamIds: [one], vector: { x: 50, y: 0 } });
    expect(c.frame().lockedBeamIds).toEqual([one]);
  });

  it('základ 16 (revize RS-29): přidaný a smazaný štít hned změní konec pozednice', () => {
    const { ai, storeyId, beams } = setup();
    const left = () => Math.min(...beams('wallplate').flatMap((b) => [b.start.x, b.end.x]));
    expect(left()).toBe(0);
    const typeId = must(ai.call<{ id: string }[]>('wallType.list')[0]).id;
    const [wall] = ai.call<string[]>('wall.create', {
      ...{ storeyId, typeId, path: { kind: 'line', start: { x: 0, y: 6000 }, end: { x: 0, y: 0 } } },
      height: { baseStoreyId: storeyId, baseOffset: 0, top: { kind: 'height', value: 4500 } },
    });
    expect(left()).toBeGreaterThan(50);
    ai.call('selection.delete', { wallIds: [must(wall)] });
    expect(left()).toBe(0);
  });

  it('základ 16 (revize RS-29): příčka daleko od pozednic krov nepřepočítá', () => {
    const { ai, storeyId } = setup();
    const typeId = must(ai.call<{ id: string }[]>('wallType.list')[0]).id;
    const wall = (y: number) => {
      const path = { kind: 'line', start: { x: 3000, y }, end: { x: 5000, y } };
      const height = { baseStoreyId: storeyId, baseOffset: 0, top: { kind: 'height', value: 2600 } };
      const before = workCounts();
      ai.call('wall.create', { storeyId, typeId, path, height });
      return workSince(before);
    };
    expect(wall(3000).roofFrame).toBe(0);
  });

  it('základ 16: smazaný trám generátor znovu nevytvoří; „vrátit vše“ ho obnoví', () => {
    const c = setup();
    const n = c.frame().beams;
    const r = must(c.beams('rafter')[0]);
    c.ai.call('selection.delete', { beamIds: [r.id] });
    c.ai.call('roof.update', { roofIds: [c.roofId], slope: 35 });
    expect([c.frame().beams, c.frame().removed]).toEqual([n - 1, 1]);
    c.ai.call('roofFrame.update', { roofId: c.roofId, restoreAll: true });
    expect([c.frame().beams, c.frame().removed]).toEqual([n, 0]);
  });

  it('rozhodnutí 11 / krovy: smazání střechy smaže krov; roofFrame.delete ponechá zamčené jako ruční', () => {
    const c = setup();
    const r = must(c.beams('rafter')[0]);
    c.ai.call('beam.update', { beamIds: [r.id], rotation: 5 });
    c.ai.call('roofFrame.delete', { roofIds: [c.roofId], keepLocked: true });
    expect(c.beams().map((b) => [b.id, b.locked])).toEqual([[r.id, false]]);
    expect(c.ai.call<Frame[]>('roofFrame.list')).toEqual([]);
    c.ai.call('roofFrame.create', { roofId: c.roofId });
    c.ai.call('selection.delete', { roofIds: [c.roofId] });
    expect(c.beams()).toHaveLength(1);
  });

  it('rozhodnutí 11 / krovy: dvakrát krov na jedné střeše nejde, Undo vrátí celý krov jedním krokem', () => {
    const newId = sequentialIds();
    const ed = new Editor(createEmptyProject(newId), { registry: createCoreRegistry(), newId });
    const storeyId = must(Object.keys(ed.model.storeys)[0]);
    const typeId = must(Object.keys(ed.model.roofTypes)[0]);
    const rect = { a: { x: 0, y: 0 }, b: { x: 8000, y: 6000 } };
    const r = ed.execute('roof.create', { storeyId, typeId, rect, shape: 'gable' });
    const roofId = must(r.ok ? r.created[0] : undefined);
    expect(ed.execute('roofFrame.create', { roofId }).ok).toBe(true);
    const count = () => Object.values(ed.model.elements).filter((e) => e.category === 'beam').length;
    const first = count();
    const again = ed.execute('roofFrame.create', { roofId });
    expect(!again.ok && again.error.code).toBe('invalid');
    ed.execute('roofFrame.update', { roofId, spacing: 600 });
    expect(count()).toBeGreaterThan(first);
    ed.undo();
    expect(count()).toBe(first);
    ed.undo();
    expect([count(), Object.keys(ed.model.roofFrames).length]).toEqual([0, 0]);
  });

  it('základ 9: migrace 47 → 48 doplní prázdné generátory krovu', () => {
    const out = must(PROJECT_MIGRATIONS[47])({ schemaVersion: 47 });
    expect(out['roofFrames']).toEqual({});
  });
});
