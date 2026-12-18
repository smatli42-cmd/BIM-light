// Varná deska na pracovní desce a digestoř nad ní (STAV-nabytek-spotrebice S3, akceptační list 1–3).
import { builtinOf } from '../item/template-for.ts';
import { describe, expect, it } from 'vitest';
import { itemShape } from '../item/frame.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { worktopGeometry } from '../worktop/geometry.ts';

const N = 'STAV-nabytek-spotrebice S3';

/** Dvě skříňky 0–1200 (čelo y = 0, záda y = 600) a pracovní deska přes obě. */
function kitchen(f: Fixture): string {
  const cabs = [0, 600].map(
    (x) =>
      f.run('cabinet.create', {
        storeyId: f.storeyId,
        point: { x, y: 0 },
        width: 600,
        height: 870,
        depth: 600,
        plinth: 100,
      })[0]!,
  );
  return f.run('worktop.create', { cabinetIds: cabs })[0]!;
}

/** Varná deska nad pravou skříňkou: zadní hrana 40 mm před zády, čelo k −y. */
const placeHob = (f: Fixture) =>
  f.run('item.place', { template: 'hob', storeyId: f.storeyId, point: { x: 900, y: 560 } })[0]!;

describe(`${N}: varná deska a digestoř`, () => {
  it(`${N} 1: varná deska na pracovní desce udělá výřez 560 × 490 svázaný s předmětem a sedne na desku`, () => {
    const f = fixture();
    const wt = kitchen(f);
    const hob = placeHob(f);
    const cut = f.model.worktops[wt]!.cutouts!.find((c) => c.source === hob)!;
    expect(cut).toMatchObject({ shape: 'rect', width: 560, depth: 490, x: 900, y: 300 });
    const top = worktopGeometry(f.model, f.model.worktops[wt]!)!.z1;
    const it = f.model.items[hob]!;
    // Sklo 6 mm nad horním lícem desky, tělo 50 pod ním.
    expect(it.elevation + itemShape(f.model, it)!.height).toBeCloseTo(top + 6, 3);
  });

  it(`${N} 2: posun varné desky posune výřez, smazání ho odebere`, () => {
    const f = fixture();
    const wt = kitchen(f);
    const hob = placeHob(f);
    f.run('item.update', { itemId: hob, point: { x: 400, y: 560 } });
    expect(f.model.worktops[wt]!.cutouts!.find((c) => c.source === hob)!.x).toBe(400);
    f.run('item.delete', { itemIds: [hob] });
    expect(f.model.worktops[wt]!.cutouts ?? []).toEqual([]);
  });

  it(`${N} 3: appliance.placeHood – digestoř nad deskou, osa na osu, spodek 650 nad varnou deskou`, () => {
    const f = fixture();
    kitchen(f);
    const hob = placeHob(f);
    const [hood] = f.run('appliance.placeHood', { hobId: hob });
    const h = f.model.items[hood!]!;
    const b = f.model.items[hob]!;
    expect(builtinOf(f.model.itemTypes[h.typeId]!.source)).toBe('hood');
    // Střed varné desky y = 560 − 260 = 300; digestoř hloubky 500 má zadní hranu na 300 + 250.
    expect(h.point).toEqual({ x: 900, y: 550 });
    expect(h.rotation).toBe(b.rotation);
    expect(h.elevation).toBeCloseTo(b.elevation + 56 + 650, 3);
    expect(f.editor.execute('appliance.placeHood', { hobId: hood }).ok).toBe(false);
  });
});
