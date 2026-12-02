// AI scénář – zábradlí S3 (katalog-schodiste 42–44, 2026-12-02): jen JSON voláními schodiště do L se
// zábradlím po nakreslení, výška podle ČSN 74 3305 z volné hloubky (railing.list), typ s lanky (railingType.*),
// kontrola lezitelnosti, balkon a zábradlí jednou trasou přes schodiště a hranu desky, ověření pravidel
// (railingRules.update), smazání se schodištěm.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Check {
  key: string;
  ok: boolean;
  text: string;
}
interface RailRow {
  id: string;
  segments: { kind: string }[];
  heightUsed: number;
  requiredHeight: number;
  freeDepth: number;
  length: number;
  posts: number;
  checks: Check[];
  ok: boolean;
}

const P = 'katalog-schodiste 44';
const check = (r: RailRow | undefined, key: string) => must(must(r).checks.find((c) => c.key === key));

describe(`AI scénář: ${P} / zábradlí`, () => {
  it(`${P} / schodiště do L se zábradlím, lanka, balkon jednou trasou, pravidla ČSN 74 3305`, () => {
    const c = start();
    const [upper] = c.ai.call<string[]>('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [stairId, railId] = c.ai.call<string[]>('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'L-landing',
      origin: { x: 0, y: 0 },
      direction: 90,
      turn: 'right',
      width: 1000,
      railings: 'right',
    });
    let [r] = c.ai.call<RailRow[]>('railing.list', { stairId });
    expect(r?.id).toBe(railId);
    // Volná hloubka do 3 m → snížená výška 900 (ČSN 74 3305, hodnoty k ověření).
    expect([r?.freeDepth, r?.heightUsed]).toEqual([3000, 900]);
    expect(r?.ok).toBe(true);
    expect(r?.posts).toBeGreaterThanOrEqual(4);

    // Typ s vodorovnými lanky (cílový vzor) → výstraha lezitelnosti.
    const [cables] = c.ai.call<string[]>('railingType.create', {
      from: 'ocel-lanka',
      name: 'Lanka ploché madlo',
    });
    c.ai.call('railing.update', { railingId: railId, typeId: cables });
    [r] = c.ai.call<RailRow[]>('railing.list', { railingId: railId });
    expect(check(r, 'climb').ok).toBe(false);

    // Balkon 2.NP a hrana balkonu jako další úsek stejné trasy.
    const slabType = must(
      c.ai.call<{ id: string; name: string }[]>('slabType.list').find((t) => t.name === 'ŽB strop 250'),
    );
    const [slabId] = c.ai.call<string[]>('slab.create', {
      storeyId: upper,
      typeId: slabType.id,
      rect: { a: { x: 3000, y: 2000 }, b: { x: 6000, y: 4000 } },
      topOffset: 0,
    });
    c.ai.call('railing.update', {
      railingId: railId,
      segments: [
        { kind: 'stair', stairId, side: 'right' },
        { kind: 'slab-edge', slabId, from: 0, to: 2 },
      ],
    });
    [r] = c.ai.call<RailRow[]>('railing.list', { railingId: railId });
    expect(r?.segments.map((s) => s.kind)).toEqual(['stair', 'slab-edge']);
    const before = must(r).length;

    // Uživatel ověří pravidla: lanka povolena (kde se nepohybují děti).
    const [rules] = c.ai.call<{ id: string; verified: boolean }[]>('railingRules.list');
    expect(rules?.verified).toBe(false);
    c.ai.call('railingRules.update', { rulesId: must(rules).id, nonClimbable: false, verified: true });
    [r] = c.ai.call<RailRow[]>('railing.list', { railingId: railId });
    expect(r?.checks.some((x) => x.key === 'climb')).toBe(false);

    // Ruční výška pod normou → výstraha, ne odmítnutí (rozhodnutí 7).
    c.ai.call('railing.update', { railingId: railId, height: 800 });
    [r] = c.ai.call<RailRow[]>('railing.list', { railingId: railId });
    expect(check(r, 'height').ok).toBe(false);
    expect(r?.length).toBe(before);

    // Smazání schodiště: úsek na schodišti zmizí, zábradlí balkonu zůstane.
    c.ai.call('stair.delete', { stairIds: [stairId] });
    [r] = c.ai.call<RailRow[]>('railing.list', { railingId: railId });
    expect(r?.segments.map((s) => s.kind)).toEqual(['slab-edge']);
  });

  it(`${P} / volné zábradlí bez podlaží se odmítne s vysvětlením`, () => {
    const c = start();
    const res = c.ai.raw('railing.create', {
      segments: [
        {
          kind: 'free',
          points: [
            { x: 0, y: 0 },
            { x: 1000, y: 0 },
          ],
        },
      ],
    });
    expect(res.error?.message).toMatch(/podlaží/);
  });
});
