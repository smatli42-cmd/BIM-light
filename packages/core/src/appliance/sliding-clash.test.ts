// Spotřebič za posuvnými dveřmi (docs/navrh-posuvne-dvere.md 4; pokyn koordinátora 2026-12-26): skříň ho ohlásí,
// program nic neposouvá.
import { describe, expect, it } from 'vitest';
import { cabinetFrame, toLocal } from '../cabinet/frame.ts';
import { fixture } from '../testing/fixture.ts';
import { slidingClashes } from './sliding-clash.ts';

const P = 'navrh-posuvne-dvere 4 / spotřebič';

function scene(template: string) {
  const f = fixture();
  const [cid] = f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: { x: 0, y: 0 } },
    ...{ width: 1800, height: 2200, depth: 700, plinth: 80, doors: 2 },
  });
  const id = cid as string;
  f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols', count: 3 });
  const place = () =>
    f.run('item.place', { template, mount: { kind: 'slot', cabinetId: id, path: [0] } })[0] as string;
  const slide = (sliding: Record<string, unknown> | null) =>
    f.editor.execute('cabinet.setSliding', { cabinetId: id, sliding });
  return { f, id, place, slide, notes: () => slidingClashes(f.model, f.model.cabinets[id]!) };
}

describe(P, () => {
  it(`${P}: dveře mezi boky narazí do trouby v líci korpusu – hlásí příkaz i skříň, trouba stojí`, () => {
    const s = scene('oven');
    const oven = s.place();
    expect(s.notes()).toEqual([]);
    const r = s.slide({});
    expect(r.ok && r.notes?.join()).toMatch(/Přihrádka 1: trouba.* zasahuje 123 mm do posuvných dveří/);
    expect(s.notes()).toHaveLength(1);
    // Tělo zůstane v líci korpusu (hloubka těla 548), před dveře ani za ně ho program nepřesune.
    const c = s.f.model.cabinets[s.id]!;
    const at = toLocal(cabinetFrame(s.f.model, c), s.f.model.items[oven]!.point);
    expect(at.y).toBeCloseTo(c.boards.find((b) => b.gen === 'side-l')!.y + 548, 3);
    s.slide(null);
    expect(s.notes()).toEqual([]);
  });

  it(`${P}: totéž řekne vložení spotřebiče za hotové dveře`, () => {
    const s = scene('oven');
    s.slide({});
    const r = s.f.editor.execute('item.place', {
      template: 'oven',
      mount: { kind: 'slot', cabinetId: s.id, path: [1] },
    });
    expect(r.ok && r.notes?.join()).toMatch(/Přihrádka 2: .*do posuvných dveří/);
    // Dveře zůstanou nasazené.
    expect(s.f.model.cabinets[s.id]!.sliding).toBeDefined();
  });

  it(`${P}: před korpusem vadí jen madlo před lícem; vestavná lednice zůstane za křídly bez hlášky`, () => {
    const fridge = scene('fridge');
    fridge.place();
    fridge.slide({});
    expect(fridge.notes()).toHaveLength(1);
    fridge.slide({ system: 'front' });
    expect(fridge.notes()).toEqual([]);
    const oven = scene('oven');
    oven.place();
    oven.slide({ system: 'front' });
    expect(oven.notes().join()).toMatch(/zasahuje 37 mm/);
  });
});
