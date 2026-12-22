// Osazení předmětů do nábytku (rozhodnutí uživatele 2026-12-22, základ 19; akceptační list docs/STAV-predmet.md):
// na desku, zapuštěné, pod desku – otvor z tvaru předmětu, výška, půdorys, kolize se skříňkou.
import { describe, expect, it } from 'vitest';
import { fixture, type Fixture } from '../../testing/fixture.ts';
import { worktopGeometry } from '../../worktop/geometry.ts';
import { itemShape } from '../frame.ts';
import { faceOf } from '../mount-types.ts';
import { itemPlanShapes } from '../symbol.ts';
import { TEMPLATES, fullParams } from '../templates/index.ts';
import { seatedShape } from './shape.ts';
import { seatingClashes } from './clash.ts';

const N = 'základ 19 osazení';
const BASE = { width: 900, height: 870, depth: 600, plinth: 100 };

/** Skříňka 900 mm (čelo y = 0, záda y = 600) s pracovní deskou 38 mm. */
function cabinet(f: Fixture, x = 0, extra: Record<string, unknown> = {}) {
  const [cab] = f.run('cabinet.create', { storeyId: f.storeyId, point: { x, y: 0 }, ...BASE, ...extra });
  const [wt] = f.run('worktop.create', { cabinetIds: [cab] });
  return { cab: cab!, wt: wt! };
}

const place = (f: Fixture, template: string, extra: Record<string, unknown> = {}) =>
  f.run('item.place', { template, storeyId: f.storeyId, point: { x: 450, y: 550 }, ...extra })[0]!;
const error = (f: Fixture, name: string, p: unknown) => {
  const r = f.editor.execute(name, p);
  return r.ok ? '' : r.error.message;
};
const itemIn = (f: Fixture, id: string) => f.model.items[id]!;
const cutOf = (f: Fixture, wt: string, id: string) =>
  f.model.worktops[wt]!.cutouts?.filter((c) => c.source === id) ?? [];
const deskOf = (f: Fixture, wt: string) => worktopGeometry(f.model, f.model.worktops[wt]!)!;

describe(`${N}: umyvadlová mísa`, () => {
  it(`${N} 1: na desku (výchozí) stojí celá nahoře, v desce jen otvor odpadu`, () => {
    const f = fixture();
    const { wt } = cabinet(f);
    const id = place(f, 'washbasinTop');
    expect(itemIn(f, id).elevation).toBeCloseTo(deskOf(f, wt).z1, 6);
    expect(cutOf(f, wt, id)).toMatchObject([{ shape: 'circle', width: 45 }]);
  });

  it(`${N} 2: zapuštěná – nad deskou zůstane 20 mm, otvor podle obrysu mísy v rovině desky`, () => {
    const f = fixture();
    const { wt } = cabinet(f);
    const id = place(f, 'washbasinTop', { seating: { kind: 'recessed' } });
    const it0 = itemIn(f, id);
    expect(it0.elevation + 140).toBeCloseTo(deskOf(f, wt).z1 + 20, 3);
    const [cut] = cutOf(f, wt, id);
    expect(cutOf(f, wt, id)).toHaveLength(1);
    // Mísa 500 × 380 se dolů zužuje – otvor je menší než okraj a větší než pata.
    expect(cut!.width).toBeGreaterThan(470);
    expect(cut!.width).toBeLessThan(500);
    expect(cut!.depth).toBeGreaterThan(350);
    expect(cut!.depth).toBeLessThan(380);
    expect(cut).toMatchObject({ shape: 'rect' });
    expect(cut!.radius).toBeGreaterThan(80);
  });

  it(`${N} 3: do roviny (above 0) – okraj v líci desky, otvor přes celý okraj`, () => {
    const f = fixture();
    const { wt } = cabinet(f);
    const id = place(f, 'washbasinTop', { seating: { kind: 'recessed', above: 0 } });
    expect(itemIn(f, id).elevation + 140).toBeCloseTo(deskOf(f, wt).z1, 3);
    expect(cutOf(f, wt, id)[0]!.width).toBeCloseTo(500, 0);
    expect(cutOf(f, wt, id)[0]!.depth).toBeCloseTo(380, 0);
  });

  it(`${N} 4: pod desku – okraj na spodním líci desky, otvor odpovídá vnitřku mísy`, () => {
    const f = fixture();
    const { wt } = cabinet(f);
    const id = place(f, 'washbasinTop', { seating: { kind: 'under' } });
    expect(itemIn(f, id).elevation + 140).toBeCloseTo(deskOf(f, wt).z0, 3);
    const [cut] = cutOf(f, wt, id);
    // Stěna 12 mm: vnitřek 476 × 356 těsně pod zaobleným okrajem.
    expect(Math.abs(cut!.width - 474)).toBeLessThan(6);
    expect(Math.abs(cut!.depth - 354)).toBeLessThan(6);
  });

  it(`${N} 5: změna osazení typu přepočte všechny kusy i otvory, jedno Zpět vrátí obojí`, () => {
    const f = fixture();
    const { wt } = cabinet(f);
    const id = place(f, 'washbasinTop');
    const before = itemIn(f, id).elevation;
    f.run('itemType.update', { typeId: itemIn(f, id).typeId, seating: { kind: 'recessed', above: 50 } });
    expect(itemIn(f, id).elevation).toBeCloseTo(before - 90, 3);
    expect(cutOf(f, wt, id)[0]!.width).toBeGreaterThan(300);
    f.editor.undo();
    expect(itemIn(f, id).elevation).toBeCloseTo(before, 6);
    expect(cutOf(f, wt, id)[0]!.width).toBe(45);
    f.run('itemType.update', { typeId: itemIn(f, id).typeId, seating: { kind: 'under' } });
    f.run('itemType.update', { typeId: itemIn(f, id).typeId, seating: null });
    expect(f.model.itemTypes[itemIn(f, id).typeId]!.seating).toBeUndefined();
    expect(cutOf(f, wt, id)[0]!.width).toBe(45);
  });

  it(`${N} 6: vložení s osazením najde typ se stejným osazením, jinak založí kopii s dalším označením`, () => {
    const f = fixture();
    cabinet(f);
    cabinet(f, 1000);
    cabinet(f, 2000);
    const a = place(f, 'washbasinTop');
    const b = place(f, 'washbasinTop', { point: { x: 1450, y: 550 }, seating: { kind: 'under' } });
    const c = place(f, 'washbasinTop', { point: { x: 2450, y: 550 }, seating: { kind: 'under' } });
    const [ta, tb] = [a, b].map((id) => f.model.itemTypes[itemIn(f, id).typeId]!);
    expect(ta!.id).not.toBe(tb!.id);
    expect(tb).toMatchObject({
      name: 'Umyvadlová mísa – pod desku',
      mark: 'UD2',
      seating: { kind: 'under' },
    });
    expect(itemIn(f, c).typeId).toBe(tb!.id);
  });

  it(`${N} 6b: první vložení šablony s osazením založí jediný typ, žádný bez kusů`, () => {
    const f = fixture();
    cabinet(f);
    place(f, 'washbasinTop', { seating: { kind: 'under' } });
    const types = Object.values(f.model.itemTypes);
    expect(types.map((t) => [t.name, t.mark, t.seating?.kind])).toEqual([
      ['Umyvadlová mísa – pod desku', 'UD1', 'under'],
    ]);
  });

  it(`${N} 6c: typ jiného výrobku se stejnými mírami se za osazenou kopii nevydá`, () => {
    const f = fixture();
    cabinet(f);
    cabinet(f, 1000);
    const a = place(f, 'hob');
    const typeId = itemIn(f, a).typeId;
    const [other] = f.run('itemType.duplicate', { typeId });
    f.run('itemType.update', { typeId: other, seating: { kind: 'recessed', above: 0 } });
    f.run('appliance.setType', { typeId: other, code: 'VD-002' });
    const [b] = f.run('item.place', {
      ...{ typeId, storeyId: f.storeyId, point: { x: 1450, y: 550 } },
      seating: { kind: 'recessed', above: 0 },
    });
    expect(itemIn(f, b!).typeId).not.toBe(other);
    expect(itemIn(f, b!).typeId).not.toBe(typeId);
  });

  it(`${N} 7: nesmyslné zadání je chyba s vysvětlením`, () => {
    const f = fixture();
    cabinet(f);
    const s = (template: string, seating: unknown) => error(f, 'itemType.create', { template, seating });
    expect(s('chair', { kind: 'top' })).toMatch(/osazení nemá/);
    expect(s('sink', { kind: 'top' })).toMatch(/nejde osadit „Na desku“/);
    expect(s('washbasinTop', { kind: 'under', above: 5 })).toMatch(/jen u zapuštěného/);
    expect(s('sink', { kind: 'recessed', above: 30 })).toMatch(/mimo rozsah 0 – 10/);
  });

  it(`${N} 8: zrcadlení, natočení a posun otvor drží u kusu, otvor přes hranu desky je chyba`, () => {
    const f = fixture();
    const { cab, wt } = cabinet(f);
    const id = place(f, 'washbasinTop', { seating: { kind: 'recessed' }, mirrored: true });
    f.run('selection.move', { cabinetIds: [cab], vector: { x: 300, y: 0, z: 0 } });
    expect(cutOf(f, wt, id)[0]!.x).toBeCloseTo(750, 1);
    expect(itemIn(f, id).point.x).toBeCloseTo(750, 1);
    f.run('worktop.update', { worktopId: wt, thickness: 60 });
    expect(itemIn(f, id).elevation + 140).toBeCloseTo(deskOf(f, wt).z1 + 20, 3);
    f.run('item.update', { itemId: id, params: { width: 400 } });
    expect(cutOf(f, wt, id)[0]!.width).toBeLessThan(400);
    const g = fixture();
    cabinet(g);
    const edge = place(g, 'washbasinTop', { point: { x: 230, y: 550 } });
    expect(
      error(g, 'itemType.update', { typeId: itemIn(g, edge).typeId, seating: { kind: 'recessed' } }),
    ).toMatch(/přes hranu/);
  });

  it(`${N} 9: pod desku se spodek řídí tloušťkou desky; smazaná deska kus uvolní bez otvoru`, () => {
    const f = fixture();
    const { wt } = cabinet(f);
    const id = place(f, 'washbasinTop', { seating: { kind: 'under' } });
    f.run('worktop.update', { worktopId: wt, thickness: 60 });
    expect(itemIn(f, id).elevation + 140).toBeCloseTo(deskOf(f, wt).z0, 3);
    f.run('worktop.delete', { worktopIds: [wt] });
    expect(faceOf(itemIn(f, id))).toBeUndefined();
  });

  it(`${N} 10: skříňka bez pracovní desky – otvor je ve stropu skříňky`, () => {
    const f = fixture();
    const [cab] = f.run('cabinet.create', { storeyId: f.storeyId, point: { x: 0, y: 0 }, ...BASE });
    const id = place(f, 'washbasinTop', { seating: { kind: 'under' } });
    const board = f.model.cabinets[cab!]!.boards.find((b) => b.cutouts?.length)!;
    expect(board.name).toMatch(/strop/);
    expect(itemIn(f, id).elevation + 140).toBeCloseTo(870 - 18, 3);
  });
});

describe(`${N}: dřez a varná deska`, () => {
  it(`${N} 11: dřez pod desku – dutá vana, otvor = vnitřek vany 520 × 420`, () => {
    const f = fixture();
    const { wt } = cabinet(f);
    const id = place(f, 'sink', { seating: { kind: 'under' } });
    expect(cutOf(f, wt, id)).toMatchObject([{ shape: 'rect' }]);
    const [cut] = cutOf(f, wt, id);
    expect(cut!.width).toBeCloseTo(520, 0);
    expect(cut!.depth).toBeCloseTo(420, 0);
    expect(cut!.radius).toBeCloseTo(10, 0);
    expect(itemIn(f, id).elevation + 190).toBeCloseTo(deskOf(f, wt).z0, 3);
  });

  it(`${N} 12: dřez a varná deska do roviny – otvor podle lemu a skla`, () => {
    const f = fixture();
    const { wt } = cabinet(f);
    const id = place(f, 'sink', { seating: { kind: 'recessed', above: 0 } });
    expect(cutOf(f, wt, id)).toMatchObject([{ shape: 'rect', width: 600, depth: 500 }]);
    f.run('item.delete', { itemIds: [id] });
    const hob = place(f, 'hob', { seating: { kind: 'recessed', above: 0 } });
    expect(cutOf(f, wt, hob)).toMatchObject([{ shape: 'rect', width: 590, depth: 520 }]);
  });

  it(`${N} 13: výchozí osazení vestavěných šablon nechá tvar i výřezy šablony beze změny`, () => {
    for (const t of Object.values(TEMPLATES)) {
      if (!t.seating) continue;
      const p = fullParams(t);
      const s = seatedShape(t, {}, p);
      expect(s, t.id).toEqual(t.build(p));
    }
  });
});

describe(`${N}: půdorys pod deskou`, () => {
  const roles = (f: Fixture, id: string, d: 'coarse' | 'medium' | 'fine') =>
    itemPlanShapes(f.model, itemIn(f, id), d).map((s) => (s.kind === 'fill' ? 'fill' : s.role));

  it(`${N} 13b: opakované čtení tvaru zapuštěného dřezu vrátí týž výsledek (výpočet otvoru jednou)`, () => {
    const f = fixture();
    cabinet(f, 0, { top: 'rails' });
    const id = place(f, 'sink', { seating: { kind: 'recessed', above: 0 }, point: { x: 450, y: 540 } });
    expect(itemShape(f.model, itemIn(f, id))).toBe(itemShape(f.model, itemIn(f, id)));
  });

  it(`${N} 14: hrubá jen otvor, střední co je vidět otvorem, jemná okraj pod deskou čárkovaně`, () => {
    const f = fixture();
    cabinet(f);
    const id = place(f, 'sink', { seating: { kind: 'under' } });
    expect(roles(f, id, 'coarse')).toEqual(['outline']);
    expect(roles(f, id, 'medium')).toEqual(['outline']);
    expect(roles(f, id, 'fine')).toEqual(['outline', 'hidden', 'inner']);
    const [rim] = itemPlanShapes(f.model, itemIn(f, id), 'fine');
    const xs = (rim as { points: { x: number }[] }).points.map((p) => p.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(520, 0);
  });

  it(`${N} 15: vlastní značka typu se pod deskou ořízne otvorem stejně`, () => {
    const f = fixture();
    cabinet(f);
    const id = place(f, 'sink', { seating: { kind: 'under' } });
    f.run('itemType.setSymbol', {
      typeId: itemIn(f, id).typeId,
      detail: 'medium',
      width: 600,
      depth: 500,
      shapes: [
        {
          kind: 'line',
          points: [
            { x: 0, y: 250 },
            { x: 600, y: 250 },
          ],
          closed: false,
          role: 'inner',
        },
      ],
    });
    const line = itemPlanShapes(f.model, itemIn(f, id), 'medium').find((s) => s.kind === 'line' && !s.closed);
    const xs = (line as { points: { x: number }[] }).points.map((p) => p.x);
    expect([Math.min(...xs), Math.max(...xs)].map(Math.round)).toEqual([40, 560]);
  });
});

describe(`${N}: kolize se skříňkou`, () => {
  it(`${N} 16: zapuštěný dřez naráží do stropu skříňky, s lištami místo stropu ne`, () => {
    const f = fixture();
    cabinet(f);
    const r = f.editor.execute('item.place', {
      ...{ template: 'sink', storeyId: f.storeyId, point: { x: 450, y: 550 } },
    });
    expect(r.ok && r.notes?.join()).toMatch(/naráží do skříňky .*strop.*lišty/);
    const g = fixture();
    cabinet(g, 0, { top: 'rails' });
    place(g, 'sink', { point: { x: 450, y: 545 } });
    expect(seatingClashes(g.model)).toEqual([]);
  });

  it(`${N} 16b: mísa ponořená do zásuvky bez dotyku stěn se hlásí – zásuvka by nešla vysunout`, () => {
    const f = fixture();
    const { cab } = cabinet(f, 0, { top: 'rails', height: 760 });
    f.run('cabinet.setSpace', { cabinetId: cab, path: [], front: 'drawers' });
    place(f, 'washbasinTop', { seating: { kind: 'under' }, point: { x: 450, y: 490 } });
    expect(seatingClashes(f.model).map((x) => x.parts)).toEqual([['zásuvka 3']]);
  });

  it(`${N} 17: zásuvka pod deskou – hlásí kontrola modelu i nálezy AI, na desku nehlásí`, () => {
    const f = fixture();
    const { cab } = cabinet(f, 0, { top: 'rails' });
    f.run('cabinet.setSpace', { cabinetId: cab, path: [], front: 'drawers' });
    const id = place(f, 'washbasinTop', { seating: { kind: 'under' } });
    const hits = seatingClashes(f.model);
    expect(hits[0]).toMatchObject({ itemId: id, cabinetId: cab });
    expect(hits[0]!.message).toMatch(/zásuvk/);
    const check = f.editor.query('model.check', {});
    expect(check.ok && (check.data as { kind: string }[]).some((x) => x.kind === 'seatingClash')).toBe(true);
    f.run('itemType.update', { typeId: itemIn(f, id).typeId, seating: { kind: 'top' } });
    expect(seatingClashes(f.model)).toEqual([]);
  });
});
