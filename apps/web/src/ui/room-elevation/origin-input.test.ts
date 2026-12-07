// Krok B připomínek 2026-12-07: počátek spárořezu ve výkresu obkladu – tažení s přichycením a „Posunout
// počátek“ (klik na bod) = jeden příkaz covering.setOrigin, nápověda ve stavovém řádku.
import { buildSample, elevationOrigins, findSample, originSnaps, sequentialIds } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Viewport } from '../../canvas/viewport.ts';
import { Session } from '../../session/session.ts';
import { ElevationInput } from './elevation-input.ts';

function setup() {
  const s = new Session(buildSample(findSample('vykres-obkladu')!, sequentialIds()));
  const id = Object.values(s.model.roomElevations).find((e) => e.face === null)!.id;
  const v = new Viewport();
  v.resize(1600, 1000);
  v.zoomToBox(-2000, -6000, 12000, 3000, 20);
  const input = new ElevationInput(s, id, v);
  const wall = () => elevationOrigins(s.model, id).find((o) => o.panel.openings.some((x) => x.v0 > 1000))!;
  return { s, id, v, input, wall };
}

describe('připomínky výkres obkladu 2026-12-07 / B: počátek spárořezu v okně', () => {
  it('B6: „Posunout počátek“ + klik u hrany okna a hrany soklu = křížení spár (křížek) přesně tam, jeden krok Zpět', () => {
    const { s, id, v, input, wall } = setup();
    const o = wall();
    const room = s.model.rooms[o.roomId]!;
    // Hrana okna (osa okna tu leží skoro ve středu stěny, vyhrál by bližší z obou).
    const axis = originSnaps(room, o.panel).u.find((x) => x.label === 'hrana otvoru')!.value;
    s.elevationEdit.pickOrigin = true;
    const target = v.toScreen({ x: o.panel.dx + axis, y: o.panel.dy + 100 });
    const near = { x: target.x + 4, y: target.y - 3 };
    expect(input.status(near)).toMatch(/Klikni na bod stěny/);
    input.move(near, false);
    expect(input.origins.shown?.snapped.u?.label).toBe('hrana otvoru');
    const before = s.model;
    input.down(near, 0);
    input.up();
    expect(s.model).not.toBe(before);
    expect(s.elevationEdit.pickOrigin).toBeUndefined();
    // Posun dostala část nad soklem, do které padl klik (rozhodnutí uživatele 2026-12-07 / 2).
    const parts = () => elevationOrigins(s.model, id).filter((x) => x.panel.key === o.panel.key);
    const moved = parts().find((x) => Math.abs(x.cross.x - axis) < 0.01)!;
    expect(moved.cross.y).toBeCloseTo(100);
    s.undo();
    expect(parts().some((x) => Math.abs(x.cross.x - axis) < 0.01)).toBe(false);
  });

  it('B7: nad úchytem nápověda k počátku, mimo něj obecná nápověda okna; Alt = bez přichycení', () => {
    const { input, v, wall } = setup();
    const at = v.toScreen(wall().at);
    expect(input.status(at)).toMatch(/Počátek spárořezu: táhni úchyt/);
    expect(input.status({ x: 5, y: 5 })).toMatch(/Výkres obkladu/);
    expect(input.cursor(at)).toBe('move');
    input.down(at, 0);
    input.move({ x: at.x + 13, y: at.y }, true);
    expect(input.origins.shown?.snapped.u).toBeNull();
    input.up();
  });
});
