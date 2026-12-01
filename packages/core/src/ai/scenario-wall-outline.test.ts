// AI scénář stěny z obrysu (STAV-steny-tvar): jen JSON voláními nástrojů – stejný výsledek jako metody Obrys
// a Kouzelná hůlka nástroje Stěna a „Převést na stěnu“ u vybrané 2D čáry.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Row {
  id: string;
  outline?: { points: { x: number; y: number }[]; bulges: number[] };
}
interface WallGet {
  layers: { area: number }[];
}
interface Info {
  wallTypes: { id: string; name: string }[];
}

describe('AI scénář: stěna z obrysu', () => {
  it('obrys, převod 2D čáry a kouzelná hůlka; dotaz vrací obrys, plocha odpovídá', () => {
    const c = start();
    const rc = must(c.ai.call<Info>('project.info').wallTypes.find((t) => t.name === 'ŽB stěna 200')).id;
    const box = {
      points: [
        { x: 0, y: 0 },
        { x: 2000, y: 0 },
        { x: 2000, y: 600 },
        { x: 0, y: 600 },
      ],
      bulges: [0, 0, 0, 0],
    };
    const a = must(
      c.ai.call<string[]>('wall.fromOutline', { storeyId: c.storeyId, typeId: rc, outline: box })[0],
    );
    const row = () => must(c.ai.call<Row[]>('wall.list').find((r) => r.id === a));
    expect(row().outline?.points).toHaveLength(4);
    const area = (id: string) => c.ai.call<WallGet>('wall.get', { wallId: id }).layers[0]?.area ?? 0;
    expect(area(a)).toBeCloseTo(1_200_000, 0);
    // Změna obrysu: trojúhelník.
    c.ai.call('wall.setOutline', {
      wallId: a,
      outline: {
        points: [
          { x: 0, y: 0 },
          { x: 2000, y: 0 },
          { x: 0, y: 600 },
        ],
        bulges: [0, 0, 0],
      },
    });
    expect(area(a)).toBeCloseTo(600_000, 0);
    // Převod uzavřené 2D čáry.
    const d = must(
      c.ai.call<string[]>('draft.create', {
        storeyId: c.storeyId,
        shape: { kind: 'circle', center: { x: 5000, y: 0 }, radius: 300 },
      })[0],
    );
    const k = must(c.ai.call<string[]>('wall.fromDraft', { draftId: d, typeId: rc })[0]);
    expect(area(k)).toBeCloseTo(Math.PI * 300 * 300, -3);
    // Kouzelná hůlka v obdélníku ze čtyř 2D čar.
    for (const [p, q] of [
      [
        { x: 0, y: 3000 },
        { x: 1000, y: 3000 },
      ],
      [
        { x: 1000, y: 3000 },
        { x: 1000, y: 4000 },
      ],
      [
        { x: 1000, y: 4000 },
        { x: 0, y: 4000 },
      ],
      [
        { x: 0, y: 4000 },
        { x: 0, y: 3000 },
      ],
    ])
      c.ai.call('draft.create', { storeyId: c.storeyId, shape: { kind: 'line', a: p, b: q } });
    const w = must(
      c.ai.call<string[]>('wall.fromRegion', {
        storeyId: c.storeyId,
        typeId: rc,
        point: { x: 500, y: 3500 },
      })[0],
    );
    expect(area(w)).toBeCloseTo(1_000_000, 0);
  });
});
