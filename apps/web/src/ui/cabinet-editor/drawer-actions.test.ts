// Zásuvky po jedné (připomínka uživatele 2026-12-11 / 9): jako u polic – klik přidá jednu zásuvku,
// Shift + klik jednu ubere; poslední ubraná = přihrádka bez čela.
import type { Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { pickSpaces } from '../../session/cabinet-board.ts';
import { Session } from '../../session/session.ts';
import { drawers } from './editor-actions.ts';

const P = 'připomínka uživatele (skříně 2026-12-11 / 9)';

describe('zásuvky po jedné', () => {
  it(`${P}: klik přidá jednu (1, 2), Shift + klik ubere (1, 0 = bez čela)`, () => {
    const s = new Session();
    const storeyId = Object.keys(s.model.storeys)[0] as Id;
    const r = s.run('cabinet.create', {
      storeyId,
      point: { x: 0, y: 0 },
      width: 600,
      height: 800,
      depth: 560,
    });
    const id = (r.ok ? r.created[0] : '') as Id;
    const c = () => s.model.cabinets[id]!;
    const n = () => c().boards.filter((b) => b.role === 'drawerFront').length;
    pickSpaces(s, id, [[]]);
    drawers(s, c());
    expect(n()).toBe(1);
    drawers(s, c());
    expect(n()).toBe(2);
    drawers(s, c(), true);
    expect(n()).toBe(1);
    drawers(s, c(), true);
    expect([n(), (c().spaces as { front?: string } | undefined)?.front]).toEqual([0, 'none']);
  });
});
