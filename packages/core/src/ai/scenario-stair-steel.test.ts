// AI scénář – venkovní ocelové schodiště S5a (katalog-schodiste 9b, 2026-12-04): jen JSON voláními typ
// s bočními schodnicemi, schodiště do L s patkou pod nástupem, sloupek pod vnějším rohem podesty
// (stair.addSupport), profil z ocelových typů trámů, posun úchopem (stair.updateSupport), spočítaná délka
// a patky ve stair.list › supportParts / startFootingAt, sloupek mimo schodiště v kontrole, smazání.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const P = 'katalog-schodiste 9b';

interface Part {
  index: number;
  profile: string;
  bottom: number;
  top: number | null;
  length: number | null;
  footing: { bottom: number; top: number } | null;
}
interface Row {
  id: string;
  supportParts: Part[];
  startFootingAt: { bottom: number; top: number } | null;
  landings: { z: number }[];
  checks: { key: string; ok: boolean }[];
}

describe(`AI scénář: ${P} / ocelové schodiště S5a`, () => {
  it(`${P} / L z terénu do 2.NP: sloupek pod podestou s patkou, IPE místo jeklu, posun, mimo schodiště, smazání`, () => {
    const c = start();
    c.ai.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [typeId] = c.ai.call<string[]>('stairType.create', { from: 'bocni-schodnice' });
    const [id] = c.ai.call<string[]>('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'L-landing',
      origin: { x: 0, y: 0 },
      direction: 90,
      turn: 'right',
      typeId,
      width: 900,
      baseOffset: 150,
      startFooting: { length: 1100, width: 500, height: 150 },
    });
    c.ai.call('stair.addSupport', { stairId: id, bottomOffset: 150, footing: true });
    const row = () => must(c.ai.call<Row[]>('stair.list', { stairId: id })[0]);
    const landingZ = must(row().landings[0]).z;
    const [p] = row().supportParts;
    expect(p).toMatchObject({ index: 0, profile: 'Jekl 100/100/5', bottom: 0, top: landingZ - 40 - 150 });
    expect(p?.length).toBeCloseTo(landingZ - 190, 1);
    expect(p?.footing).toMatchObject({ top: 0, bottom: -800 });
    expect(row().startFootingAt).toMatchObject({ top: 150, bottom: 0 });

    const ipe = must(
      c.ai.call<{ id: string; name: string }[]>('beamType.list').find((t) => t.name === 'IPE 160'),
    );
    c.ai.call('stair.updateSupport', { stairId: id, index: 0, beamTypeId: ipe.id });
    expect(row().supportParts[0]?.profile).toBe('IPE 160');

    c.ai.call('stair.updateSupport', { stairId: id, index: 0, point: { x: 9000, y: 9000 } });
    expect(row().supportParts[0]?.top).toBeNull();
    expect(row().checks.find((x) => x.key === 'support')?.ok).toBe(false);

    c.ai.call('stair.deleteSupport', { stairId: id, index: 0 });
    expect(row().supportParts).toEqual([]);
    c.ai.call('stair.update', { stairId: id, startFooting: null });
    expect(row().startFootingAt).toBeNull();
  });
});
