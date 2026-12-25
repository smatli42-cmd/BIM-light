// Obrázky panelu skříně podle schválené makety var. A: kreslí se z dílců jádra (žádné ruční obrázky) –
// obdélníky čel, polic a přihrádek, úchytky, kování; a Vlastnosti (info box) při otevřeném editoru skříně.
import { cabinetHandles, boardBox, type Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { openCabinetEditor } from '../../session/section-windows.ts';
import { Session } from '../../session/session.ts';
import { infoBoxHidden } from '../layout/LeftPanel.tsx';
import { cabinetElevation } from './elevation.ts';
import { detailValue, fittingsText } from './groups-adv.tsx';
import { styleItems, styleValue } from './groups-look.tsx';
import { leavesOf } from './summary.ts';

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

  it(`${P}: Vzhled čel – šest stylů z knihovny, vybraný je styl přihrádky, bez stylu Hladké`, () => {
    const { s, c, run } = mock();
    const value = () => styleValue(s.model, leavesOf(c())[0]!.panel);
    expect(styleItems(s.model)).toHaveLength(6);
    expect(value()).toBe(styleItems(s.model)[0]!.v);
    run('cabinet.setFrontStyle', { path: [0], template: 'ramove-dub' });
    const items = styleItems(s.model);
    expect(items).toHaveLength(6);
    expect(items.find((t) => t.v === value())!.name).toBe('Rámová – dub');
  });

  it(`${P}: Podrobnosti ukazují dnešní hodnoty (poloha, označení, čela, kování)`, () => {
    const { s, c } = mock();
    expect(fittingsText(c())).toBe('4 panty, 3 výsuvy');
    const values = (['slope', 'place', 'mark', 'fronts', 'profiles', 'bent'] as const).map((k) =>
      detailValue(s.model, c(), k),
    );
    expect(values).toEqual(['žádná', '0 mm', 'K1', 'vypnuto', 'žádné', 'žádné']);
  });
});

describe('Vlastnosti při otevřeném editoru skříně', () => {
  it(`${P}: editor skříně v aktivním okně info box skryje`, () => {
    const { s, id } = mock();
    expect(infoBoxHidden(s)).toBe(false);
    openCabinetEditor(s, id);
    expect(infoBoxHidden(s)).toBe(true);
  });
});
