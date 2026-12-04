// AI scénář – kontrola celistvosti modelu (revize 41-1, kolo 2 oprav 2026-12-03): AI si sama ověří, že po
// jejích příkazech model nemá odkazy do prázdna (model.integrity), a projde cesty, které celistvost dřív
// porušovaly: smazání podlaží, kopie otvoru schodiště, kopie okna, sloučení stěn, smazání materiálu.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Integrity {
  ok: boolean;
  errors: number;
  warnings: number;
  issues: { kind: string; message: string }[];
}
interface HoleRow {
  id: string;
  generatorId: string | null;
}
interface OpeningRow {
  id: string;
  wallId: string;
  fill?: { tag: string };
}
interface DimRow {
  id: string;
  value: number;
  refs?: { wallId?: string }[];
}
interface StoreyRow {
  id: string;
  name: string;
  elements: number;
}

const P = (x: number, y: number) => ({ x, y });

describe('AI scénář: kontrola celistvosti modelu', () => {
  it('revize 41-1: AI staví, kopíruje a maže – model.integrity je po každém kroku čisté', () => {
    const c = start();
    const clean = () =>
      expect(c.ai.call<Integrity>('model.integrity')).toMatchObject({ ok: true, errors: 0 });
    const [second] = c.ai.call<string[]>('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [third] = c.ai.call<string[]>('storey.create', { name: '3.NP', elevation: 6000, height: 3000 });
    const slabType = must(
      c.ai.call<{ id: string; name: string }[]>('slabType.list').find((t) => t.name === 'ŽB strop 250'),
    );
    c.ai.call('slab.create', {
      storeyId: second,
      typeId: slabType.id,
      rect: { a: P(0, 0), b: P(14000, 6000) },
      topOffset: 0,
    });
    const [stair] = c.ai.call<string[]>('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'straight',
      origin: P(900, 900),
      width: 1000,
    });
    clean();

    // 06-1: podlaží jen se zábradlím smazat nejde; seznam podlaží řekne, že na něm něco je.
    c.ai.call('railing.create', {
      storeyId: third,
      segments: [{ kind: 'free', points: [P(1000, 1000), P(5000, 1000)] }],
    });
    const refused = c.ai.raw('storey.delete', { storeyId: third });
    expect(refused.ok).toBe(false);
    expect(refused.error?.message).toMatch(/1 prvků/);
    expect(must(c.ai.call<StoreyRow[]>('storey.list').find((s) => s.id === third)).elements).toBe(1);

    // 07-1: kopie otvoru schodiště je samostatný otvor; kopie schodiště si vyřízne vlastní.
    const hole = must(c.ai.call<HoleRow[]>('slabOpening.list')[0]);
    expect(hole.generatorId).toBe(stair);
    const [copy] = c.ai.call<string[]>('selection.copy', { slabOpeningIds: [hole.id], vector: P(8000, 0) });
    const holes = c.ai.call<HoleRow[]>('slabOpening.list');
    expect(holes).toHaveLength(2);
    expect(must(holes.find((h) => h.id === copy)).generatorId).toBeNull();
    clean();

    // 16-1: kopie stěny s oknem – každé okno má vlastní označení.
    const [wall] = c.ai.call<string[]>('wall.create', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      path: { kind: 'line', start: P(0, -4000), end: P(10000, -4000) },
    });
    c.ai.call('window.place', { wallId: wall, template: 'okno-1k', offset: 1500 });
    c.ai.call('selection.copy', { wallIds: [wall], vector: P(0, -3000) });
    const tags = c.ai.call<OpeningRow[]>('opening.list').map((o) => o.fill?.tag);
    expect(tags.sort()).toEqual(['O01', 'O02']);

    // 09-2: sloučení dvou částí stěny – okno i vypínač zůstanou, stěna je jedna.
    const [piece] = c.ai.call<string[]>('wall.split', { wallId: wall, point: P(6000, -4000) });
    const walls = () => c.ai.call<{ id: string }[]>('wall.list', { storeyId: c.storeyId }).length;
    const before = walls();
    // 09-2 zbytek (kolo 7): kóty druhé části přejdou na sloučenou stěnu, úseky k zaniklému čelu se spojí.
    const dims = () => c.ai.call<DimRow[]>('dimension.list', { storeyId: c.storeyId });
    const windowId = must(c.ai.call<OpeningRow[]>('opening.list', { wallId: wall })[0]).id;
    const [length] = c.ai.call<string[]>('dimension.create', {
      kind: 'length',
      ref: { wallId: piece, face: 'ref' },
      viewId: c.viewId,
    });
    const toNode = [
      { wallId: wall, openingId: windowId, face: 'end' },
      { wallId: wall, face: 'end' },
    ];
    const pieceCaps = ['start', 'end'].map((face) => ({ wallId: piece, face }));
    const chain = c.ai.call<string[]>('dimension.createSet', {
      viewId: c.viewId,
      items: [toNode, pieceCaps].map((refs) => ({ kind: 'linear', refs })),
      point: P(0, -5000),
    });
    const parts = dims().filter((d) => chain.includes(d.id));
    c.ai.call('wall.deleteNode', { wallId: wall, end: 'end' });
    expect(walls()).toBe(before - 1);
    expect(must(dims().find((d) => d.id === length))).toMatchObject({
      value: 10000,
      refs: [{ wallId: wall }],
    });
    const joined = dims().filter((d) => chain.includes(d.id));
    expect(joined).toHaveLength(1);
    expect(joined[0]?.value).toBeCloseTo(must(parts[0]).value + must(parts[1]).value, 1);

    // 13-1: materiál typu trámu jde smazat jen s náhradou.
    const beamType = must(c.ai.call<{ materialId: string }[]>('beamType.list')[0]);
    const noReplacement = c.ai.raw('material.delete', { materialId: beamType.materialId });
    expect(noReplacement.ok).toBe(false);
    expect(noReplacement.error?.message).toMatch(/zvol náhradu/);
    clean();

    // 34-1: AI si ověří, že se po jejích příkazech všechno i nakreslilo (půdorysy, řezy, pohledy).
    const drawn = c.ai.call<{ ok: boolean; checked: number; drawings: unknown[] }>('drawing.skipped');
    expect(drawn).toMatchObject({ ok: true, drawings: [] });
    expect(drawn.checked).toBeGreaterThanOrEqual(3);
    expect(c.ai.call('drawing.skipped', { viewId: c.viewId })).toMatchObject({ ok: true, checked: 1 });
  });
});
