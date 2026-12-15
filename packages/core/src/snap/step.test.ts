// Krok kurzoru podle přiblížení (standard-rucni-kresleni 2.10, pokyn uživatele 2026-12-15).
import { describe, expect, it } from 'vitest';
import { cursorStep } from './step.ts';

describe('standard-rucni-kresleni 2.10: krok kurzoru bez F9 je pod hranicí viditelnosti', () => {
  it('standard-rucni-kresleni 2.10: půdorys při běžném zoomu (0,1 px/mm) dál po 10 mm', () => {
    expect(cursorStep(10, 0.1)).toBe(10);
    expect(cursorStep(10, 0.05)).toBe(10);
  });

  it('standard-rucni-kresleni 2.10: přiblížený detail jde jemněji (nejvýš 2 px)', () => {
    expect(cursorStep(10, 1)).toBe(2);
    expect(cursorStep(10, 10)).toBe(0.2);
  });

  it('standard-rucni-kresleni 2.10: papír 0,5 mm při 3 px/mm, symbol v Editoru 2D při 200 px/mm po 0,01 mm', () => {
    expect(cursorStep(0.5, 3)).toBe(0.5);
    expect(cursorStep(0.5, 200)).toBe(0.01);
  });
});
