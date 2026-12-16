// Standard ručního kreslení 2.18 (pokyn uživatele 2026-12-16): plovoucí volba u bodu kreslení uhýbá kurzoru.
import { describe, expect, it } from 'vitest';
import { covers, dodgeCursor, holdRadius } from './dodge.ts';

const size = { x: 120, y: 44 };
const room = { x: 1200, y: 800 };
const anchor = { x: 600, y: 400 };

describe('standard-rucni-kresleni 2.18: volba u bodu uhýbá kurzoru', () => {
  it('standard-rucni-kresleni 2.18: kreslím nahoru, doprava, dolů, doleva – volba je na opačné straně a kurzor ani směr nezakryje', () => {
    for (const dir of [
      { x: 0, y: -1 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: -1, y: 0 },
      { x: Math.SQRT1_2, y: -Math.SQRT1_2 },
    ]) {
      const prev = { x: anchor.x - 30, y: anchor.y };
      for (const r of [holdRadius(size) + 1, 300]) {
        const cursor = { x: anchor.x + dir.x * r, y: anchor.y + dir.y * r };
        const at = dodgeCursor({ anchor, cursor, size, room, last: prev });
        const center = { x: at.x + size.x / 2 - anchor.x, y: at.y + size.y / 2 - anchor.y };
        expect(center.x * dir.x + center.y * dir.y, JSON.stringify(dir)).toBeLessThan(0);
        // Celá cesta od kotvy ke kurzoru je volná.
        for (let t = 0.05; t <= 1; t += 0.05)
          expect(covers(at, size, { x: anchor.x + dir.x * r * t, y: anchor.y + dir.y * r * t })).toBe(false);
      }
    }
  });

  it('standard-rucni-kresleni 2.18: kurzor u kotvy – volba stojí, dá se na ni kliknout', () => {
    const last = { x: 500, y: 330 };
    const cursor = { x: 560, y: 352 };
    expect(dodgeCursor({ anchor, cursor, size, room, last })).toEqual(last);
    // Kurzor nad volbou samotnou (mimo plátno) – volba neuskočí.
    expect(dodgeCursor({ anchor, cursor: null, size, room, last })).toEqual(last);
  });

  it('standard-rucni-kresleni 2.18: u okraje plochy volba zůstane uvnitř', () => {
    const at = dodgeCursor({ anchor: { x: 5, y: 5 }, cursor: { x: 400, y: 400 }, size, room, last: null });
    expect(at.x).toBeGreaterThanOrEqual(0);
    expect(at.y).toBeGreaterThanOrEqual(0);
  });
});
