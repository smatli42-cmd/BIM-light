// Testovací scéna kaslíku s ocelí jen na části trámu: místnost 8 × 7 m s podhledem 2 600, trám 5 m volně v ní (od y = 1 000),
// spodek všech trámů 2 460,5. Míry jsou vymyšlené.
import { solvedBox } from '../beam-box/solve.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture, type Fixture } from './fixture.ts';

export interface Bar {
  readonly size: readonly [number, number];
  readonly x: number;
  readonly from?: number;
  readonly to?: number;
}
export const WOOD: Bar = { size: [160, 240], x: 4000 };
export const steelBar = (side: 1 | -1, from = 3000, to = 5000): Bar => ({
  ...{ size: [80, 200], x: 4000 + side * 120, from, to },
});

export function putBar(f: Fixture, { size: [width, height], x, from = 0, to = 5000 }: Bar): Id {
  const [typeId = ''] = f.run('beamType.create', { name: `T ${width} ${x} ${from}`, width, height });
  return f.run('beam.create', {
    ...{ storeyId: f.storeyId, role: 'beam', typeId, vAlign: 'bottom' },
    ...{ start: { x, y: 1000 + from, z: 2460.5 }, end: { x, y: 1000 + to, z: 2460.5 } },
  })[0] as Id;
}

export function steppedBox(bars: readonly Bar[], extra: Record<string, unknown> = {}) {
  const f = fixture();
  f.run('wall.rectangle', {
    ...{ storeyId: f.storeyId, typeId: f.type('Zdivo 300'), a: vec(0, 0), b: vec(8000, 7000) },
  });
  const [roomId = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(1500, 2000) });
  f.run('ceiling.create', { roomId, clearHeight: 2600 });
  const beamIds = bars.map((b) => putBar(f, b));
  const boards = { count: 1, thickness: 12.5 };
  const [id = ''] = f.run('beamBox.create', { beamIds, boards, vapour: false, ...extra });
  return { f, id, beamIds };
}

export const solvedIn = (f: Fixture, id: Id) => {
  const s = solvedBox(f.model, id);
  if (!s) throw new Error('kaslík nejde spočítat');
  return s;
};

/** Úseky: šířka × délka. */
export const boxSizes = (f: Fixture, id: Id) =>
  solvedIn(f, id).spans.map((p) => [p.right.x - p.left.x, p.s1 - p.s0].map((v) => Math.round(v * 10) / 10));
