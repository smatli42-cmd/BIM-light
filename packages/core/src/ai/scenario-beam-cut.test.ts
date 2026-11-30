// AI scénář k pokynu uživatele 2026-11-30 (trám v řezu): trám procházející stropní deskou jen JSON voláními
// nástrojů; obsah řezu (section.elements) ukáže totéž co výkres – kus desky s výřezem po trámu, trám celý
// (ořez krokve pozednicí hlídá section/beam-joins.test.ts).
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Piece {
  u0: number;
  u1: number;
  bottom: number;
  top: number;
  holes?: number;
}
interface Content {
  cut: { elementId: string; category: string; pieces: Piece[] }[];
}

describe('AI scénář: trám v řezu (šrafa desky obtéká trám)', () => {
  it('pokyn uživatele 2026-11-30 / řez: deska s výřezem po trámu, trám v obsahu řezu celý', () => {
    const c = start();
    const rc = must(
      c.ai.call<{ id: string; name: string }[]>('slabType.list').find((t) => t.name === 'ŽB strop 250'),
    );
    const [slab] = c.ai.call<string[]>('slab.create', {
      storeyId: c.storeyId,
      typeId: rc.id,
      rect: { a: { x: 0, y: 0 }, b: { x: 6000, y: 4000 } },
      topOffset: 0,
    });
    const beam = (p: Record<string, unknown>) =>
      must(c.ai.call<string[]>('beam.create', { storeyId: c.storeyId, ...p })[0]);
    const tram = beam({
      role: 'beam',
      start: { x: 0, y: 2000, z: -125 },
      end: { x: 6000, y: 2000, z: -125 },
      vAlign: 'center',
    });
    const [id] = c.ai.call<string[]>('section.create', {
      start: { x: 3000, y: -2000 },
      end: { x: 3000, y: 6000 },
    });
    const { cut } = c.ai.call<Content>('section.elements', { sectionId: id });
    const row = (eid: string | undefined) => must(cut.find((r) => r.elementId === eid));
    expect(row(slab).pieces.some((p) => p.holes === 1)).toBe(true);
    expect(row(tram).pieces).toHaveLength(1);
  });
});
