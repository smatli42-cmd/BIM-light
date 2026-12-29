// Zkušební stavby 4-1 a 4-2: vybouraný úsek má délku, kterou uživatel napíše; text u referenční čáry říká
// stranu, na které stěna opravdu vyroste.
import { type ReferenceLine, type Vec2, wallGeometry } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../../session/session.ts';
import { thicknessSide } from '../../../ui/infobox/WallInfo.tsx';
import type { PointerInfo } from '../../types.ts';
import { DemolishTool } from './demolish-tool.ts';

const at = (x: number, y: number): PointerInfo => ({
  screen: { x: 0, y: 0 },
  world: { x, y },
  button: 0,
  shift: false,
  ctrl: false,
  alt: true,
});

function wall(s: Session, extra: Record<string, unknown> = {}) {
  const path = { kind: 'line', start: { x: 0, y: 0 }, end: { x: 8000, y: 0 } };
  const r = s.run('wall.create', { storeyId: s.storeyId, typeId: s.wallTypeId, path, ...extra });
  return r.ok ? (r.created[0] as string) : '';
}

function press(tool: DemolishTool, text: string) {
  for (const key of [...text, 'Enter']) tool.key({ key, shift: false, ctrl: false, alt: false });
}
const demolished = (s: Session) =>
  Object.values(s.model.elements).flatMap((w) =>
    w.category === 'wall' && w.status === 'demolished'
      ? [[w.path.start.x, w.path.end.x].map(Math.round)]
      : [],
  );

describe('zkušební stavby 4-2: Bourat část na přesnou délku', () => {
  it('napsaná délka platí od začátku směrem k myši, i když myš není na ose stěny', () => {
    for (const [mouse, range] of [
      [5000, [1500, 4500]],
      [1000, [500, 1500]],
    ] as const) {
      const s = new Session();
      wall(s);
      const tool = new DemolishTool(s);
      tool.down(at(1500, 0));
      tool.move(at(mouse, 180));
      expect(tool.tracker()?.[0]).toMatchObject({ label: 'Délka', value: String(Math.abs(mouse - 1500)) });
      press(tool, mouse > 1500 ? '3000' : '1000');
      expect(demolished(s)).toEqual([range]);
    }
  });

  it('délka přes konec stěny nic nevybourá a nástroj zůstane v kroku', () => {
    const s = new Session();
    wall(s);
    const tool = new DemolishTool(s);
    tool.down(at(1500, 0));
    tool.move(at(5000, 0));
    press(tool, '9000');
    expect(demolished(s)).toEqual([]);
    expect(tool.hint()).toContain('konec úseku');
  });
});

describe('zkušební stavby 4-1: strana tloušťky v panelu nástroje Stěna', () => {
  it('text odpovídá straně, na které stěna leží', () => {
    for (const wallRefLine of ['face', 'opp-face'] as ReferenceLine[])
      for (const wallSide of ['left', 'right'] as const) {
        const s = new Session();
        const id = wall(s, { side: wallSide, referenceLine: wallRefLine });
        const w = s.model.elements[id];
        if (w?.category !== 'wall') throw new Error('stěna chybí');
        const g = wallGeometry(s.model, w);
        const ys = g.outlines.flat().map((p: Vec2) => p.y);
        expect(thicknessSide({ wallRefLine, wallSide })).toContain(Math.max(...ys) > 1 ? 'vlevo' : 'vpravo');
      }
  });
});
