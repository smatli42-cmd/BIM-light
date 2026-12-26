// Obrázky panelu skříně podle schválené makety var. A: kreslí se z dílců jádra (žádné ruční obrázky) –
// obdélníky čel, polic a přihrádek, úchytky, kování; a Vlastnosti (info box) při otevřeném editoru skříně.
import { boardBox, buildSample, cabinetHandles, findSample, sequentialIds, type Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { openCabinetEditor } from '../../session/section-windows.ts';
import { Session } from '../../session/session.ts';
import { infoBoxHidden } from '../layout/LeftPanel.tsx';
import { cabinetElevation } from './elevation.ts';
import { fittingsText } from './groups-adv.tsx';

const P = 'navrh-revize-rozhrani R7 / panel skříně var. A (maketa)';

/** Skříňka K1 z makety: pár dvířek se třemi policemi, vedle tři zásuvky, madla, sokl 80. */
function mock() {
  const s = new Session();
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const size = { width: 1000, height: 900, depth: 450, plinth: 80 };
  const r = s.run('cabinet.create', { storeyId, point: { x: 0, y: 0 }, ...size, mark: 'K1' });
  const id = (r.ok ? r.created[0] : '') as Id;
  const run = (name: string, p: Record<string, unknown>) => s.run(name, { cabinetId: id, ...p });
  const handle = { template: 'handleBar' };
  run('cabinet.splitSpace', { path: [], dir: 'cols', count: 2 });
  run('cabinet.setSpace', { path: [0], front: 'doors', shelves: 3, handle });
  run('cabinet.setSpace', { path: [1], front: 'drawers', drawers: 3, handle });
  return { s, id, run, c: () => s.model.cabinets[id]! };
}

describe('obrázky panelu skříně R7', () => {
  it(`${P}: čela v obrázku jsou dílce skříně – stejné rozměry, závěs i úchytka`, () => {
    const { s, c } = mock();
    const e = cabinetElevation(s.model, c());
    expect([e.w, e.h, e.d]).toEqual([1000, 900, 450]);
    expect(e.fronts.map((f) => [f.space, f.hinge ?? '-', f.drawer])).toEqual([
      [0, 'left', false],
      [0, 'right', false],
      [1, '-', true],
      [1, '-', true],
      [1, '-', true],
    ]);
    for (const f of e.fronts) {
      const k = boardBox(c().boards.find((b) => b.id === f.id)!);
      expect([f.x0, f.x1, f.z0, f.z1]).toEqual([k.x, k.x + k.dx, k.z, k.z + k.dz]);
    }
    expect(e.fronts.filter((f) => f.handle?.box).length).toBe(cabinetHandles(c(), s.model).length);
    expect(e.plinth!.z1 - e.plinth!.z0).toBe(80);
  });

  it(`${P}: police, příčka a přihrádky ke kliknutí; otevřená přihrádka nemá čelo`, () => {
    const { s, c, run } = mock();
    const before = cabinetElevation(s.model, c());
    // Příčka a tři police.
    expect(before.inside).toHaveLength(4);
    expect(before.spaces.map((x) => [x.open, x.drawers])).toEqual([
      [false, 0],
      [false, 3],
    ]);
    run('cabinet.setSpace', { path: [0], front: 'none', shelves: 1, rail: true });
    const after = cabinetElevation(s.model, c());
    expect(after.spaces[0]!.open).toBe(true);
    expect(after.spaces[0]!.hit.x0).toBe(after.spaces[0]!.x0);
    expect(after.inside).toHaveLength(2);
    expect(after.rails).toHaveLength(1);
    // Připomínka uživatele 2026-12-25: tyč se dvěma hranami a držáky na koncích, ne jediná čára.
    const heights = after.rails[0]!.parts.map((ps) =>
      Math.round(Math.max(...ps.map((p) => p.y)) - Math.min(...ps.map((p) => p.y))),
    );
    expect(heights).toEqual([30, 46, 46]);
  });

  it(`${P}: souhrn kování sečte panty a výsuvy`, () => {
    const { c } = mock();
    expect(fittingsText(c())).toBe('4 panty, 3 výsuvy');
  });
});

describe('nález koordinátora 2026-12-26: úchytka zepředu skutečným obrysem', () => {
  it('nález 2026-12-26: soustružený knoflík H1 je v pohledu Čelo kruh Ø 32, vestavěné madlo obrys nemá', () => {
    const m = buildSample(findSample('vyklopy-nohy')!, sequentialIds());
    const h1 = Object.values(m.cabinets).find((x) => x.mark === 'H1')!;
    const h = cabinetElevation(m, h1).fronts[0]!.handle!;
    const [x, z] = [(h.box!.x0 + h.box!.x1) / 2, (h.box!.z0 + h.box!.z1) / 2];
    const radii = h.outlines.flatMap((o) => o.outer.map((p) => Math.hypot(p.x - x, p.y - z)));
    expect(radii.length).toBeGreaterThan(11);
    for (const r of radii) expect(Math.abs(r - 16)).toBeLessThan(0.2);
    const { s, c } = mock();
    expect(cabinetElevation(s.model, c()).fronts.every((f) => f.handle?.outlines.length === 0)).toBe(true);
  });
});

describe('Vlastnosti při otevřeném editoru skříně', () => {
  it(`${P}: editor skříně v aktivním okně info box skryje`, () => {
    const { s, id } = mock();
    expect(infoBoxHidden(s)).toBe(false);
    openCabinetEditor(s, id);
    expect(infoBoxHidden(s)).toBe(true);
  });

  it('připomínka 2026-12-26, bod 12: čelně otočený dílec s obloukem má v čele editoru skutečný tvar, ne obdélník', () => {
    const { s, run, c } = mock();
    const size = { orientation: 'front', thickness: 18, x: 100, y: -20, z: 80, length: 400, width: 500 };
    const added = run('cabinet.addBoard', { role: 'carcass', ...size });
    run('cabinet.setBoardOutline', {
      boardId: added.ok ? added.created[0] : '',
      contour: {
        points: [
          { x: 0, y: 0 },
          { x: 400, y: 0 },
          { x: 400, y: 300 },
          { x: 200, y: 500 },
          { x: 0, y: 500 },
        ],
        bulges: [0, 0, 0.4142, 0, 0],
      },
    });
    const drawn = cabinetElevation(s.model, c()).body.filter((b) => b.outline);
    expect(drawn).toHaveLength(1);
    const outer = drawn[0]?.outline?.outer ?? [];
    const has = (x: number, y: number) =>
      outer.some((p) => Math.abs(p.x - x) < 0.01 && Math.abs(p.y - y) < 0.01);
    expect(has(100, 80) && has(500, 380) && has(300, 580)).toBe(true);
    expect(has(500, 580)).toBe(false);
    expect(outer.length).toBeGreaterThan(8);
  });
});
