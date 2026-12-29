// Nástroj Zařizovací předmět (docs/navrh-zarizovaci-predmety.md kap. 5 a 6, etapa Z1): vložení ke stěně s mírou na osu,
// Tab, Mezerník, Alt a Shift; myš volá tentýž příkaz jako AI.
import { buildSample, findSample, sequentialIds, spotOfItem, type Item, type Vec2 } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { openFixtures, chooseFixture, fixtureTool, fixtureUi } from '../../session/fixtures.ts';
import { itemDefaults } from '../../session/item-defaults.ts';
import { Session } from '../../session/session.ts';
import { at, attachPlan } from '../../testing/house-session.ts';

const T = 'navrh-zarizovaci-predmety';

function setup(key = 'koupelna-osa') {
  const s = new Session(buildSample(findSample(key)!, sequentialIds()));
  const plan = attachPlan(s);
  const px = (w: Vec2, o = {}) => ({ ...at(s.viewport.toScreen(w).x, s.viewport.toScreen(w).y), ...o });
  const move = (x: number, y: number, o = {}) => plan.controller.move(px({ x, y }, o));
  const click = (x: number, y: number, o = {}) => {
    plan.controller.move(px({ x, y }, o));
    plan.controller.down(px({ x, y }, o));
    plan.controller.up(px({ x, y }, o));
  };
  const key1 = (k: string, o = {}) =>
    plan.controller.key({ key: k, shift: false, ctrl: false, alt: false, ...o });
  const type = (...ks: string[]) => ks.forEach((k) => key1(k));
  const before = new Set(Object.keys(s.model.items));
  const added = (): Item[] => Object.values(s.model.items).filter((it) => !before.has(it.id));
  return { s, move, click, key: key1, type, added };
}
const wallOf = (it: Item | undefined) =>
  it?.mount?.kind === 'face' && 'wall' in it.mount.host ? it.mount.host : null;

describe(`${T} 5: míra na osu při vkládání`, () => {
  it(`${T} 5: WC závěsné na 450 od rohu = ikona, druh a jedna míra; osa je přesně 450,0`, () => {
    const { s, move, type, added } = setup();
    openFixtures(s);
    chooseFixture(s, 'wcWall');
    move(700, 1700);
    type('4', '5', '0', 'Enter');
    const [wc] = added();
    expect(wc?.point.x).toBeCloseTo(450, 6);
    expect(wc?.point.y).toBeCloseTo(2000, 6);
    expect(wc?.rotation).toBe(0);
    expect(wallOf(wc)).not.toBeNull();
    // Po vložení se vrátí nabídka druhů a číslo se smaže.
    expect(fixtureUi(s).template).toBeNull();
    expect(s.tool.id).toBe('fixture');
    expect(s.typed.len).toBe('');
    // Umyvadlo 600 od osy WC, obě kliknutí a jedna míra.
    chooseFixture(s, 'washbasin');
    move(1100, 1700);
    type('6', '0', '0', 'Enter');
    expect(added()[1]?.point.x).toBeCloseTo(1050, 6);
  });

  it(`${T} 6: míra stojí na své stěně, i když myš při psaní uhne; Backspace a Esc ji zruší`, () => {
    const { s, move, type, key, added } = setup();
    chooseFixture(s, 'wcWall');
    move(700, 1700);
    type('8', '0');
    move(2800, 900);
    type('0', 'Enter');
    expect(added()[0]?.point.x).toBeCloseTo(800, 6);
    chooseFixture(s, 'washbasin');
    move(1700, 1700);
    type('9', '9');
    key('Escape');
    expect(s.typed.len).toBe('');
    expect(fixtureUi(s).template).toBe('washbasin');
    key('Escape');
    expect(fixtureUi(s).template).toBeNull();
    key('Escape');
    expect(s.tool.id).toBe('select');
  });

  it(`${T} 6: Tab měří z druhé strany`, () => {
    const { s, move, type, key, added } = setup();
    chooseFixture(s, 'wcWall');
    move(700, 1700);
    expect(fixtureTool(s)?.now()?.stop?.side).toBe('left');
    key('Tab');
    expect(fixtureTool(s)?.now()?.stop?.side).toBe('right');
    type('4', '5', '0', 'Enter');
    expect(added()[0]?.point.x).toBeCloseTo(3000 - 450, 6);
  });

  it(`${T} 6: klik bez psaní vloží na místo pod myší, osa je v celých 10 mm`, () => {
    const { s, click, added } = setup();
    chooseFixture(s, 'wcWall');
    click(1003.4, 1800);
    const x = added()[0]?.point.x ?? 0;
    expect(Math.abs(x - 1003.4)).toBeLessThanOrEqual(10);
    expect(Math.abs(x / 10 - Math.round(x / 10))).toBeLessThan(1e-6);
  });
});

describe(`${T} 6: Zpět, Shift a neplatná míra (fronta 51-2)`, () => {
  it(`${T} 6: předmět je jeden krok Zpět, Znovu ho vrátí na totéž místo a nástroj funguje dál`, () => {
    const { s, move, click, type, key, added } = setup();
    const before = s.model;
    chooseFixture(s, 'wcWall');
    move(700, 1700);
    type('4', '5', '0', 'Enter');
    const [wc] = added();
    key('z', { ctrl: true });
    expect(s.model).toBe(before);
    key('y', { ctrl: true });
    expect(added()).toEqual([wc]);
    chooseFixture(s, 'washbasin');
    click(1700, 1800);
    expect(added()).toHaveLength(2);
  });

  it(`${T} 6: Zpět při rozepsané míře vrátí předchozí předmět a míru zahodí`, () => {
    const { s, move, click, type, key, added } = setup();
    chooseFixture(s, 'wcWall');
    click(700, 1800);
    chooseFixture(s, 'washbasin');
    move(1700, 1700);
    type('9', '0');
    key('z', { ctrl: true });
    expect(added()).toHaveLength(0);
    expect(s.typed.len).toBe('');
    expect(s.tool.id).toBe('fixture');
  });

  it(`${T} 6: Shift+Enter nechá předmět v ruce a další míra platí pro další kus`, () => {
    const { s, move, type, key, added } = setup();
    chooseFixture(s, 'washbasin');
    move(700, 1700);
    type('5', '0', '0');
    key('Enter', { shift: true });
    expect(fixtureUi(s).template).toBe('washbasin');
    move(1500, 1700);
    type('6', '5', '0', 'Enter');
    expect(added()).toHaveLength(2);
    expect(added()[0]?.point.x).toBeCloseTo(500, 6);
    expect(added()[1]?.point.x).toBeCloseTo(500 + 650, 6);
  });

  it(`${T} 6: míra 0 nebo nedopsaná „12,“ předmět podle myši nevloží a řekne proč`, () => {
    for (const text of ['0', '12,']) {
      const { s, move, type, added } = setup();
      chooseFixture(s, 'wcWall');
      move(700, 1700);
      type(...text, 'Enter');
      expect(added(), text).toHaveLength(0);
      expect(s.typed.len, text).toBe(text);
      expect(s.toasts.at(-1), text).toMatchObject({ kind: 'bad' });
    }
  });
});

describe(`${T} 6: uchycení, otočení a volné vložení`, () => {
  it(`${T} 6: předmět se natočí zády ke stěně na straně myši, nikdy do zdi`, () => {
    const { s, move } = setup();
    chooseFixture(s, 'washbasin');
    const facing = (x: number, y: number) => {
      move(x, y);
      return fixtureTool(s)?.now()?.placed.item;
    };
    expect(facing(1500, 1900)?.rotation).toBe(0);
    expect(facing(2900, 600)).toMatchObject({ rotation: 270, point: { x: 3000 } });
    expect(facing(100, 1400)).toMatchObject({ rotation: 90, point: { x: 0 } });
    expect(facing(900, 80)).toMatchObject({ rotation: 180 });
  });

  it(`${T} 6: Mezerník otočí ručně a předmět stojí volně, Alt vloží bez stěny`, () => {
    const { s, move, click, key, added } = setup();
    chooseFixture(s, 'wcWall');
    move(1000, 1800);
    key(' ');
    expect(fixtureTool(s)?.now()?.placed.item.rotation).toBe(90);
    click(1000, 1800);
    expect(added()[0]?.rotation).toBe(90);
    expect(wallOf(added()[0])).toBeNull();
    chooseFixture(s, 'wcWall');
    click(1700, 1800, { alt: true });
    expect(added()[1]?.point.x).toBeCloseTo(1700, 0);
    expect(added()[1]?.point.y).toBeCloseTo(1800, 0);
    expect(wallOf(added()[1])).toBeNull();
  });

  it(`${T} 9 / 3: se Shiftem zůstane stejný předmět v ruce`, () => {
    const { s, click, added } = setup();
    chooseFixture(s, 'washbasin');
    click(700, 1800, { shift: true });
    expect(fixtureUi(s).template).toBe('washbasin');
    click(1700, 1800);
    expect(fixtureUi(s).template).toBeNull();
    expect(added()).toHaveLength(2);
  });

  it(`${T} 6: myš a příkaz item.place s along dají stejný výsledek`, () => {
    const a = setup();
    chooseFixture(a.s, 'wcWall');
    a.move(700, 1700);
    a.type('4', '5', '0', 'Enter');
    const [mouse] = a.added();
    const wall = wallOf(mouse)?.wall;
    const b = setup();
    const r = b.s.run('item.place', {
      template: 'wcWall',
      along: { wall, from: 'left', axis: 450 },
      status: b.s.options.newStatus,
    });
    expect(r.ok).toBe(true);
    const plain = (it: Item | undefined) => ({ ...it, id: '', typeId: '' });
    expect(plain(b.added()[0])).toEqual(plain(mouse));
  });
});

describe(`${T} 6: kresba, nabídka a dosavadní nástroj`, () => {
  it(`${T} 6: volný prostor se kreslí jen při vkládání, kóta osy je v rámečku`, () => {
    const { s, move, key } = setup();
    chooseFixture(s, 'wcWall');
    expect(s.tool.overlay()).toEqual({});
    move(700, 1700);
    const o = s.tool.overlay();
    expect(o.notes?.[0]?.text).toBe('volno 500');
    expect(o.dashed).toHaveLength(1);
    expect(o.axes).toHaveLength(1);
    expect(o.tempDims?.map((d) => d.active)).toEqual([true, undefined]);
    key('4');
    expect(s.tool.overlay().tempDims?.[0]?.text).toBe('4');
    expect(s.tool.hint()).toBe('WC se samo otočilo zády ke stěně. Napište míru na osu a Enter.');
  });

  it(`${T} 6: bez vybraného druhu klik nic nevloží, nástroj Předmět má dál své vlastní nastavení`, () => {
    const { s, click, added } = setup();
    itemDefaults(s).template = 'chair';
    openFixtures(s);
    expect(s.tool.hint()).toBe('Vyberte druh předmětu vlevo.');
    click(700, 1800);
    expect(added()).toHaveLength(0);
    chooseFixture(s, 'bathtub');
    expect(itemDefaults(s).template).toBe('chair');
  });

  it(`${T} 6: vana u rohu dosedne na obě stěny`, () => {
    const { s, click, added } = setup();
    chooseFixture(s, 'bathtub');
    click(200, 1850);
    const [tub] = added();
    const spot = tub && spotOfItem(s.model, tub);
    expect(tub?.point.y).toBeCloseTo(2000, 6);
    expect(spot && Math.abs(spot.t - spot.stops.left.t)).toBeCloseTo(850, 6);
  });
});
