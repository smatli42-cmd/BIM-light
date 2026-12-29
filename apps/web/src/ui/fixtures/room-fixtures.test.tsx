// Koupelna v panelu místnosti a řádek Vývody (docs/navrh-zarizovaci-predmety.md, etapa Z3): kóty zapnout a vypnout, výkres
// jedním kliknutím, výšky vývodů u předmětu; bez přepínače zůstávají panely jako dřív.
import {
  allWalls,
  buildSample,
  findSample,
  findWall,
  fixtureDimState,
  isWallFront,
  sequentialIds,
  typeTemplate,
  type Room,
} from '@bim-light/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Session } from '../../session/session.ts';
import { installPanelDom, make, panel } from '../../testing/panel.tsx';

const on = vi.hoisted(() => ({ value: true }));
vi.mock('../../flags.ts', async (original) => {
  const real = await original<typeof import('../../flags.ts')>();
  return { ...real, flag: (n: string) => (n === 'zarizovaci-predmety' ? on.value : real.flag(n)) };
});
installPanelDom();
const { RoomFixtures } = await import('./RoomFixtures.tsx');
const { partParams } = await import('../../session/fixture-outlets.ts');
const { DrawingFixtures } = await import('./DrawingFixtures.tsx');
const { SelectedWallsInfo } = await import('../infobox/WallInfo.tsx');
const { ItemPanel } = await import('../cabinet-menu/item/ItemPanel.tsx');

const T = 'navrh-zarizovaci-predmety 8';
const present = <V,>(v: V | null | undefined): V => {
  if (v === null || v === undefined) throw new Error('V modelu ukázky chybí prvek');
  return v;
};
const session = () => new Session(buildSample(present(findSample('koupelna-osa')), sequentialIds()));
const room = (s: Session, name: string): Room =>
  present(Object.values(s.model.rooms).find((r) => r.name === name));
const roomPanel = (s: Session, name = 'Koupelna 2') => panel(() => <RoomFixtures s={s} r={room(s, name)} />);
const itemPanel = (s: Session, template: string) => {
  const it = present(
    Object.values(s.model.items).find((i) => {
      const source = present(s.model.itemTypes[i.typeId]).source;
      return 'template' in source && source.template === template;
    }),
  );
  return { id: it.id, p: panel(() => <ItemPanel s={s} it={present(s.model.items[it.id])} />) };
};

afterEach(() => {
  on.value = true;
});

describe(`${T}: koupelna v panelu místnosti`, () => {
  it(`${T}: číslo a název, plocha, počet předmětů a věta z kontroly`, () => {
    const p = roomPanel(session());
    expect(p.text('fixture-room')).toMatch(/Koupelna 25,70 m² · 5 předmětů a předstěna/);
    expect(p.text('fixture-drawing')).toBe('Výkres koupelny');
    expect(p.text('fixture-room-ok')).toBe('✓ Nic nestojí ve stěně ani ve dveřích.');
  });

  it(`${T} / Z4: vybraná předstěna má hloubku a výšku, předměty jdou s lícem; umyvadlo píše „předstěna, jde s ní“`, () => {
    const s = session();
    const front = present(allWalls(s.model).find(isWallFront));
    const walls = () => [present(findWall(s.model, front.id))];
    const p = panel(() => <SelectedWallsInfo s={s} walls={walls()} />);
    expect([p.el('front-depth').value, p.el('front-height').value]).toEqual(['200', '1200']);
    const basin = itemPanel(s, 'washbasin');
    expect(basin.p.text('fixture-wall')).toMatch(/předstěna 1200, jde s ní$/);
    const y = () => present(s.model.items[basin.id]).point.y;
    expect(y()).toBeCloseTo(1800, 6);
    p.type('front-depth', '160');
    expect(y()).toBeCloseTo(1840, 6);
    (p.el('front-ceiling') as unknown as { checked: boolean }).checked = true;
    p.fire('front-ceiling', 'change');
    expect(p.show()).not.toContain('front-height');
    expect(itemPanel(s, 'washbasin').p.text('fixture-wall')).toMatch(/předstěna ke stropu, jde s ní$/);
    (p.el('front-ceiling') as unknown as { checked: boolean }).checked = false;
    p.fire('front-ceiling', 'change');
    expect(p.el('front-height').value).toBe('1200');
    on.value = false;
    expect(panel(() => <SelectedWallsInfo s={s} walls={walls()} />).show()).not.toContain('front-depth');
  });

  it(`${T}: řádek Kóty osy smaže a znovu okótuje, každé je jeden krok Zpět`, () => {
    const s = session();
    const count = () => Object.keys(s.model.dimensions).length;
    const before = count();
    expect(before).toBeGreaterThan(0);
    // Předstěna postavená až po kótách je nezruší ani nerozbije.
    expect(fixtureDimState(s.model, room(s, 'Koupelna 2'))).toBe('all');
    roomPanel(s).click('fixture-dims');
    expect(count()).toBe(0);
    expect(fixtureDimState(s.model, room(s, 'Koupelna 2'))).toBe('none');
    roomPanel(s).click('fixture-dims');
    expect(count()).toBe(before);
    s.undo();
    expect(count()).toBe(0);
  });

  it('zaklady 28: v sadě Projekt řádek Kóty řekne, že jsou ve Studii, a jedním klikem je přidá i sem', () => {
    const s = session();
    const before = Object.keys(s.model.dimensions).length;
    const styleId = present(Object.values(s.model.display.styles).find((x) => x.name === 'Projekt')).id;
    const res = s.run('view.create', { storeyId: s.storeyId, styleId });
    s.viewId = present(res.ok ? res.created[0] : null);
    expect(roomPanel(s).text('fixture-dims')).toMatch(/jsou v sadě Studie, přidat i sem\+$/);
    roomPanel(s).click('fixture-dims');
    expect(Object.keys(s.model.dimensions)).toHaveLength(2 * before);
    expect(roomPanel(s).text('fixture-dims')).toMatch(/✓$/);
    // Skupina vypnutá v pohledu: klik ji zapne, nic nemaže.
    const layerId = present(Object.values(s.model.dimensions).at(-1)).annotationLayerId;
    s.run('view.setLayerState', { viewId: s.viewId, layerId, visible: false });
    expect(roomPanel(s).text('fixture-dims')).toMatch(/je tu vypnutá, ukázat/);
    roomPanel(s).click('fixture-dims');
    expect(roomPanel(s).text('fixture-dims')).toMatch(/✓$/);
    expect(Object.keys(s.model.dimensions)).toHaveLength(2 * before);
  });

  it(`${T}: pračka se sušičkou na sobě se počítá za dva předměty`, () => {
    const s = new Session(buildSample(present(findSample('technicka-mistnost')), sequentialIds()));
    const before = roomPanel(s, 'Technická místnost').text('fixture-room');
    const it = present(Object.values(s.model.items).find((x) => Number(x.params['stack'] ?? 0)));
    s.run('item.update', { itemId: it.id, params: { stack: 0 } });
    const after = roomPanel(s, 'Technická místnost').text('fixture-room');
    const n = (t: string) => Number(/· (\d+) předmět/.exec(t)?.[1]);
    expect(n(before)).toBe(n(after) + 1);
  });

  it(`${T}: Výkres koupelny otevře hotový, a když není, založí ho s předměty a vývody`, () => {
    const s = session();
    const drawings = () => Object.values(s.model.roomElevations);
    const have = present(drawings()[0]);
    roomPanel(s).click('fixture-drawing');
    expect(drawings()).toEqual([have]);
    expect(s.run('roomElevation.delete', { roomElevationId: have.id }).ok).toBe(true);
    roomPanel(s).click('fixture-drawing');
    expect(drawings()).toMatchObject([{ fixtures: 'outlets', face: null, roomId: have.roomId }]);
  });

  it(`${T}: po smazání předmětů jdou zbylé kóty řádkem Kóty smazat, pak panel zmizí`, () => {
    const s = session();
    expect(s.run('selection.delete', { itemIds: Object.keys(s.model.items) }).ok).toBe(true);
    expect(Object.keys(s.model.dimensions).length).toBeGreaterThan(0);
    const p = roomPanel(s);
    expect(p.text('fixture-room')).toMatch(/0 předmětů/);
    expect(p.show()).not.toContain('fixture-drawing');
    p.click('fixture-dims');
    expect(s.model.dimensions).toEqual({});
    expect(roomPanel(s).show()).toEqual([]);
  });

  it(`${T}: volba Na stěnách vývody vypne, předměty zůstanou; bez přepínače není`, () => {
    const s = session();
    const drawing = () => present(Object.values(s.model.roomElevations)[0]);
    const p = panel(() => <DrawingFixtures s={s} e={drawing()} />);
    p.pick('elevation-fixtures', 'items');
    expect(drawing().fixtures).toBe('items');
    p.pick('elevation-fixtures', 'none');
    expect(drawing().fixtures).toBeUndefined();
    on.value = false;
    expect(p.show()).toEqual([]);
  });

  it(`${T}: bez přepínače v panelu místnosti nic nepřibude`, () => {
    on.value = false;
    expect(roomPanel(session()).show()).toEqual([]);
  });
});

describe(`${T}: míry dílu v sestavě`, () => {
  it(`${T}: dřez na desce sestavy nemá bez přepínače nové míry vývodů`, () => {
    const keys = () => {
      const s = session();
      const id = make(s, 'item.place', {
        ...{ template: 'sink', storeyId: s.storeyId, point: { x: 1500, y: 1000 } },
        mount: { kind: 'free' },
      });
      const type = present(s.model.itemTypes[present(s.model.items[id]).typeId]);
      return partParams('sink', typeTemplate(s.model, type).params, {}).map((x) => x.key);
    };
    expect(keys()).toContain('supply');
    on.value = false;
    expect(keys().filter((k) => ['supply', 'portGap', 'waste'].includes(k))).toEqual([]);
  });
});

describe(`${T}: řádek Vývody u předmětu`, () => {
  it(`${T}: souhrn výšek, stránka s mírami a zápis jedním příkazem`, () => {
    const s = session();
    const { id, p } = itemPanel(s, 'washbasin');
    expect(p.text('fixture-outlets')).toMatch(/voda 580, rozteč 100, odpad 530/);
    expect(p.show()).not.toContain('cm-item-param-supply');
    p.click('fixture-outlets');
    p.type('cm-item-param-supply', '600');
    expect(s.model.items[id]?.params).toMatchObject({ supply: 600 });
  });

  it(`${T}: bez přepínače řádek ani nové míry nejsou`, () => {
    on.value = false;
    const { p } = itemPanel(session(), 'washbasin');
    expect(p.show().filter((x) => /outlets|supply|portGap|waste/.test(x))).toEqual([]);
  });
});
