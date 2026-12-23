// Nástroj Dělicí čára spádu: Alt vypne přichycení a Shift drží pravé úhly jako u ostatních kreslicích nástrojů.
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import type { PointerInfo } from '../types.ts';

const at = (x: number, y: number, o: Partial<PointerInfo> = {}): PointerInfo => ({
  screen: { x: 0, y: 0 },
  world: { x, y },
  button: 0,
  shift: false,
  ctrl: false,
  alt: false,
  ...o,
});

function roof() {
  const s = new Session();
  const outline = [
    [0, 0],
    [10000, 0],
    [10000, 8000],
    [0, 8000],
  ].map(([x, y]) => ({ x, y }));
  const typeId = Object.keys(s.model.slabTypes)[0];
  const r = s.run('slab.create', { storeyId: s.storeyId, typeId, outline, slabFunction: 'roof' });
  if (!r.ok) throw new Error(r.error.message);
  s.setTool('drainageLine');
  return s;
}
const end = (s: Session) => s.tool.overlay().lines?.[0]?.[1];

describe('standard-rucni-kresleni / přichytávání: dělicí čára spádu (RR-4)', () => {
  it('Alt = bez přichycení, Shift = pravý úhel od prvního bodu', () => {
    const s = roof();
    s.tool.down(at(5000, 4000, { alt: true }));
    s.tool.move(at(9990, 7990));
    expect(end(s)).toEqual({ x: 10000, y: 8000 });
    s.tool.move(at(9990, 7990, { alt: true }));
    expect(end(s)).toEqual({ x: 9990, y: 7990 });
    s.tool.move(at(8000, 4300, { shift: true }));
    expect(end(s)?.y).toBeCloseTo(4000, 6);
  });
});
