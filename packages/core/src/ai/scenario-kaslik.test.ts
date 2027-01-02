// AI scénář kaslíku na trám (navrh-rovny-podhled.md, příklad 9): kaslík pod rovným podhledem jen JSON voláními nástrojů,
// jedním příkazem se stejným výsledkem jako myší; Zpět je vždy jeden krok.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Row {
  id: string;
  width: number;
  bottom: number;
  left: string[];
  right: string[];
  issues: string[];
}

describe('AI scénář: kaslík na trám', () => {
  it('navrh-rovny-podhled 9: jeden příkaz obloží trám s ocelovými profily, kaslík jde s trámem, výkaz ho má', () => {
    const { ai, storeyId } = start();
    const typeId = must(ai.call<{ id: string }[]>('wallType.list')[0]).id;
    ai.call('wall.rectangle', { storeyId, typeId, a: { x: 0, y: 0 }, b: { x: 5000, y: 4000 } });
    const [roomId] = ai.call<string[]>('room.create', { storeyId, point: { x: 2500, y: 1000 } });
    ai.call('ceiling.create', { roomId, clearHeight: 2600 });
    const beam = (name: string, width: number, y: number) => {
      const [t] = ai.call<string[]>('beamType.create', { name, width, height: 200 });
      const at = { storeyId, role: 'beam', typeId: t, vAlign: 'bottom' };
      const [id] = ai.call<string[]>('beam.create', {
        ...{ ...at, start: { x: 0, y, z: 2450 }, end: { x: 5000, y, z: 2450 } },
      });
      return must(id);
    };
    const beamIds = [beam('Trám', 150, 2000), beam('U levý', 55, 1897.5), beam('U pravý', 55, 2102.5)];
    const [beamBoxId] = ai.call<string[]>('beamBox.create', {
      beamIds,
      boards: { count: 1, thickness: 12.5 },
    });
    const box = () => must(ai.call<Row[]>('beamBox.list', { beamBoxId })[0]);
    // Trám 150 a dva profily 55 = 260, mezera 10 a deska 12,5 na každé straně.
    expect(box()).toMatchObject({ width: 305, bottom: 2427.5, issues: [] });
    expect(box().left).toEqual(['rovný podhled, čelo']);
    expect(box().right).toEqual(['rovný podhled, čelo']);

    const clear = ai.call<{ clearHeight: number }>('room.clearHeight', { roomId });
    expect(clear.clearHeight).toBeCloseTo(box().bottom, 0);
    const rows = ai.call<{ kind: string; text: string }[]>('ceiling.quantities', {});
    expect(rows.filter((r) => r.kind === 'box').map((r) => r.text)).toEqual(['Kaslík na trám, šířka 305']);

    ai.call('beam.move', { beamIds, vector: { x: 0, y: 0, z: -20 } });
    expect(box().bottom).toBeCloseTo(2407.5, 1);
    ai.call('beamBox.update', { beamBoxIds: [beamBoxId], bottom: 2400 });
    ai.call('beam.move', { beamIds, vector: { x: 0, y: 0, z: 10 } });
    expect(box().bottom).toBe(2400);
    ai.call('beamBox.update', { beamBoxIds: [beamBoxId], bottom: 'auto' });
    expect(box().bottom).toBeCloseTo(2417.5, 1);
  });

  it('navrh-podkrovi-detaily 2: ocel jen na části trámu = dvě šířky, zadané číslo udělá jednu a auto je vrátí', () => {
    const { ai, storeyId } = start();
    const typeId = must(ai.call<{ id: string }[]>('wallType.list')[0]).id;
    ai.call('wall.rectangle', { storeyId, typeId, a: { x: 0, y: 0 }, b: { x: 8000, y: 4000 } });
    const [roomId] = ai.call<string[]>('room.create', { storeyId, point: { x: 2500, y: 1000 } });
    ai.call('ceiling.create', { roomId, clearHeight: 2600 });
    const beam = (width: number, height: number, y: number, x: number) => {
      const [t] = ai.call<string[]>('beamType.create', { name: `T ${y}`, width, height });
      const at = { storeyId, role: 'beam', typeId: t, vAlign: 'bottom' };
      return must(
        ai.call<string[]>('beam.create', {
          ...at,
          start: { x, y, z: 2460 },
          end: { x: 6000, y, z: 2460 },
        })[0],
      );
    };
    const steel = [beam(80, 200, 1880, 4000), beam(80, 200, 2120, 4000)];
    const [beamBoxId] = ai.call<string[]>('beamBox.create', {
      ...{ beamIds: [beam(160, 240, 2000, 1000), ...steel], boards: { count: 1, thickness: 12.5 } },
    });
    const box = () => must(ai.call<(Row & { widths: number[] })[]>('beamBox.list', { beamBoxId })[0]);
    expect(box()).toMatchObject({ width: 365, widths: [205, 365], bottom: 2437.5, issues: [] });
    ai.call('beamBox.update', { beamBoxIds: [beamBoxId], width: 365 });
    expect(box().widths).toEqual([365]);
    ai.call('beamBox.update', { beamBoxIds: [beamBoxId], width: 'auto' });
    expect(box().widths).toEqual([205, 365]);
    ai.call('selection.delete', { beamIds: steel });
    expect(box().widths).toEqual([205]);
  });

  it('STAV-kaslik / dvě ruční šířky 8: šířka zvlášť u trámu a u oceli jedním příkazem, auto je vrátí', () => {
    const { ai, storeyId } = start();
    const typeId = must(ai.call<{ id: string }[]>('wallType.list')[0]).id;
    ai.call('wall.rectangle', { storeyId, typeId, a: { x: 0, y: 0 }, b: { x: 8000, y: 4000 } });
    const [roomId] = ai.call<string[]>('room.create', { storeyId, point: { x: 2500, y: 1000 } });
    ai.call('ceiling.create', { roomId, clearHeight: 2600 });
    const beam = (type: Record<string, unknown>, y: number, x0: number, x1: number) => {
      const [t] = ai.call<string[]>('beamType.create', { name: `T ${y}`, ...type });
      const at = { storeyId, role: 'beam', typeId: t, vAlign: 'bottom' };
      const [id] = ai.call<string[]>('beam.create', {
        ...{ ...at, start: { x: x0, y, z: 2460 }, end: { x: x1, y, z: 2460 } },
      });
      return must(id);
    };
    const tube = { width: 80, height: 200, profile: { kind: 'rhs', t: 6 } };
    const beamIds = [
      beam({ width: 160, height: 240 }, 2000, 1000, 7000),
      beam(tube, 1880, 3000, 5000),
      beam(tube, 2120, 3000, 5000),
    ];
    const [beamBoxId] = ai.call<string[]>('beamBox.create', { beamIds });
    interface Part {
      name: string;
      beamIds: string[];
      width: number;
      widthFrom: string;
    }
    const box = () => must(ai.call<(Row & { widths: number[]; parts: Part[] })[]>('beamBox.list', {})[0]);
    const auto = box().widths;
    expect(box().parts.map((p) => [p.name, p.widthFrom])).toEqual([
      ['u trámu', 'trám'],
      ['u oceli', 'trám'],
    ]);
    const wanted = { 'u trámu': 256, 'u oceli': 437 } as Record<string, number>;
    ai.call('beamBox.update', {
      beamBoxIds: [beamBoxId],
      partWidths: box().parts.map((p) => ({ beamIds: p.beamIds, width: wanted[p.name] })),
    });
    expect(box()).toMatchObject({ widths: [256, 437], width: 437, widthFrom: 'ručně', issues: [] });
    const rows = ai.call<{ kind: string; text: string }[]>('ceiling.quantities', {});
    expect(rows.filter((r) => r.kind === 'box').map((r) => r.text)).toEqual([
      'Kaslík na trám, šířka 256 / 437',
    ]);
    ai.call('beamBox.update', {
      beamBoxIds: [beamBoxId],
      partWidths: box().parts.map((p) => ({ beamIds: p.beamIds, width: 'auto' })),
    });
    expect(box().widths).toEqual(auto);
  });

  it('zkouška podkroví 31. 12.: k čelu v šikmině dojde šikmina místo rovného stropu, jedním příkazem a zpět', () => {
    const { ai, storeyId } = start();
    const typeId = must(ai.call<{ id: string }[]>('wallType.list')[0]).id;
    ai.call('wall.rectangle', { storeyId, typeId, a: { x: 0, y: 0 }, b: { x: 8000, y: 6000 } });
    ai.call('roof.create', {
      ...{ storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 30, refOffset: 2000 },
      rect: { a: { x: 0, y: 0 }, b: { x: 8000, y: 6000 } },
    });
    const [roomId] = ai.call<string[]>('room.create', { storeyId, point: { x: 4000, y: 3000 } });
    ai.call('ceiling.create', { roomId, clearHeight: 2800, attic: 'collar' });
    const [t] = ai.call<string[]>('beamType.create', { name: 'V šikmině', width: 100, height: 160 });
    const [beam] = ai.call<string[]>('beam.create', {
      ...{ storeyId, role: 'beam', typeId: t, vAlign: 'bottom' },
      ...{ start: { x: 0, y: 800, z: 2100 }, end: { x: 8000, y: 800, z: 2100 } },
    });
    const [beamBoxId] = ai.call<string[]>('beamBox.create', { beamIds: [beam] });
    const box = () => must(ai.call<(Row & { upTo: unknown })[]>('beamBox.list', { beamBoxId })[0]);
    expect(box()).toMatchObject({
      left: ['rovný podhled, čelo'],
      upTo: { left: 'ceiling', right: 'ceiling' },
    });
    ai.call('beamBox.update', { beamBoxIds: [beamBoxId], upToLeft: 'slope' });
    expect(box()).toMatchObject({ left: ['šikmina, čelo'], upTo: { left: 'slope', right: 'ceiling' } });
    ai.call('beamBox.update', { beamBoxIds: [beamBoxId], upToLeft: 'ceiling' });
    expect(box().left).toEqual(['rovný podhled, čelo']);
  });
});
