// Přehled „Nový kus nábytku“ (maketa-menu-nabytku, etapa 4): druh z obrázku → míry předem → klik do půdorysu → jeden
// příkaz a editor. Tabulka staré → nové hlídá, že nic z dosavadní nabídky Nábytek nezmizelo.
import {
  CABINET_TEMPLATES,
  cabinetBox,
  kitState,
  ITEM_TEMPLATES,
  TABLE_TEMPLATES,
  templateOf,
  type Cabinet,
  type Id,
  type Item,
  type ItemType,
} from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import type { PointerInfo } from '../../../interaction/types.ts';
import { itemDefaults } from '../../../session/item-defaults.ts';
import { PIECES } from '../../../session/new-furniture-pieces.ts';
import { newFurniture, openNewFurniture } from '../../../session/new-furniture.ts';
import { windowAssembly } from '../../../session/assembly-editor.ts';
import { editorOpenFor } from '../../../session/section-windows.ts';
import { Session } from '../../../session/session.ts';
import { byId, El, fire, ids, installDom } from '../../../testing/tiny-dom.ts';

installDom();
const { NewPanel } = await import('./NewPanel.tsx');
const P = 'maketa-menu-nabytku 5 / nový kus nábytku';

const at = (x: number, y: number, more: Partial<PointerInfo> = {}): PointerInfo => ({
  ...{ screen: { x, y }, world: { x, y }, button: 0, shift: false, ctrl: false, alt: false },
  ...more,
});

function rig() {
  const s = new Session();
  openNewFurniture(s);
  const root = new El('div');
  const draw = () => act(() => render(<NewPanel s={s} />, root as never));
  draw();
  const tap = (...testids: string[]) =>
    testids.forEach((t) => {
      fire(byId(root, t), 'click');
      draw();
    });
  const fill = (testid: string, value: number | string) => {
    const input = byId(root, testid);
    fire(input, 'input', { currentTarget: Object.assign(input, { value: String(value) }) });
    fire(input, 'blur');
    draw();
  };
  const cabinets = () => Object.values(s.model.cabinets) as Cabinet[];
  return { s, root, draw, tap, fill, cabinets, ids: () => ids(root) };
}

/** Vloží druh kliknutím a vrátí nový kus. */
function put(piece: string, setup: (r: ReturnType<typeof rig>) => void = () => {}) {
  const r = rig();
  const tab = PIECES.find((x) => x.id === piece)?.tab;
  r.tap(`cm-new-tab-${tab}`, `cm-new-${piece}`);
  setup(r);
  const before = r.s.editor.mark().seq;
  r.s.tool.down(at(5000, 4000));
  const made = r.cabinets()[0] as Cabinet;
  return { ...r, made, steps: r.s.editor.mark().seq - before };
}

describe(P, () => {
  it.each(PIECES.filter((x) => 'by' in x.source).map((x) => [x.name.replace(/\u00ad/g, ''), x.id] as const))(
    `${P}: %s se vloží jedním příkazem a otevře se jeho editor`,
    (_, id) => {
      const { s, made, steps } = put(id);
      expect(made).toBeDefined();
      expect(steps).toBe(1);
      expect(s.tool.id).toBe('select');
      expect(newFurniture(s).piece).toBeNull();
      // Linka a šatní stěna otevřou editor sestavy, ostatní editor kusu.
      expect(editorOpenFor(s, made.id) || !!windowAssembly(s, s.active)).toBe(true);
    },
  );

  it(`${P}: míry změněné předem má i vložený kus; výška sokl a deska prázdného korpusu taky`, () => {
    const { made } = put('d_prazdny', (r) => {
      r.fill('cm-new-width', 1234);
      r.fill('cm-new-height', 2100);
      r.fill('cm-new-depth', 450);
      r.fill('cm-new-plinth', 100);
      r.fill('cm-new-thickness', 22);
    });
    expect(made.corpus).toMatchObject({ width: 1234, height: 2100, depth: 450, plinth: 100 });
    expect(made.boards.find((b) => b.orientation === 'side')?.thickness).toBe(22);
  });

  it(`${P}: kulatý stůl má jen průměr, police výšku nad podlahou`, () => {
    const round = put('d_stulK', (r) => {
      expect(r.ids()).not.toContain('cm-new-depth');
      r.fill('cm-new-width', 1000);
    });
    expect(round.made.table).toMatchObject({ shape: 'round', width: 1000, depth: 1000 });
    const shelf = put('d_policeK', (r) => r.fill('cm-new-elevation', 1700));
    expect(shelf.made.elevation).toBe(1700);
  });

  it(`${P}: náhled pod kurzorem má skutečné míry; mezerník ho otočí a Esc vrátí na druhy`, () => {
    const { s, tap, fill, draw } = rig();
    tap('cm-new-d_dvirka');
    fill('cm-new-width', 1000);
    s.tool.move(at(3000, 3000));
    const ghost = () => s.tool.overlay().dashed?.[0] ?? [];
    const size = () => {
      const [x, y] = [ghost().map((p) => p.x), ghost().map((p) => p.y)];
      return [Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y)].map(Math.round);
    };
    expect(size()).toEqual([1000, 600]);
    expect(s.tool.overlay().tempDims?.some((d) => d.text.replace(/\s/g, '') === '1000')).toBe(true);
    s.tool.key?.({ key: ' ', shift: false, ctrl: false, alt: false });
    expect(size()).toEqual([600, 1000]);
    s.tool.escape?.();
    draw();
    expect(s.tool.id).toBe('newFurniture');
    expect(newFurniture(s).piece).toBeNull();
  });

  it(`${P}: u zdi se kus postaví zády ke stěně, se Shiftem nástroj zůstane zapnutý`, () => {
    const { s, tap, cabinets } = rig();
    const path = { kind: 'line', start: { x: 0, y: 0 }, end: { x: 6000, y: 0 } };
    expect(s.run('wall.create', { storeyId: s.storeyId, typeId: s.wallTypeId, path }).ok).toBe(true);
    tap('cm-new-tab-sezeni', 'cm-new-d_lavice');
    s.tool.down(at(2000, -250, { shift: true }));
    s.tool.down(at(4500, -250, { shift: true }));
    expect(cabinets()).toHaveLength(2);
    expect(s.tool.id).toBe('newFurniture');
    for (const c of cabinets()) {
      const k = cabinetBox(c);
      const a = (c.angle * Math.PI) / 180;
      const back = c.position.y + Math.cos(a) * (k.y + k.dy);
      expect(Math.abs(back)).toBeLessThan(400);
      expect(Math.abs(Math.sin(a))).toBeLessThan(1e-6);
    }
  });

  it(`${P}: křeslo se vloží s mírami zadanými předem`, () => {
    const r = rig();
    r.tap('cm-new-tab-sezeni', 'cm-new-d_zidle', 'cm-new-item-armchair');
    expect(r.s.tool.id).toBe('item');
    r.fill('cm-new-param-width', 900);
    r.s.tool.down(at(2000, 2000));
    const it = Object.values(r.s.model.items)[0] as Item;
    expect(it.params).toMatchObject({ width: 900 });
    // Jiná šablona začíná se svými mírami, ne s mírami křesla.
    r.tap('cm-back', 'cm-new-item-chair');
    expect(itemDefaults(r.s)).toMatchObject({ template: 'chair', own: null });
  });

  it(`${P}: kus uložený v projektu je v Moje atypy, vloží se s jinou šířkou a jde smazat`, () => {
    const r = rig();
    const start = { storeyId: r.s.storeyId, point: { x: 0, y: 0 }, template: 'chest' };
    const made = r.s.run('cabinet.createFromTemplate', start);
    const cabinetId = (made.ok ? made.created[0] : '') as Id;
    const saved = r.s.run('cabinetType.save', { cabinetId, name: 'Moje komoda' });
    const typeId = (saved.ok ? saved.created[0] : '') as Id;
    r.tap('cm-new-tab-sestavy', 'cm-new-d_atyp', `cm-new-type:${typeId}`);
    r.fill('cm-new-width', 1300);
    r.s.tool.down(at(3000, 3000, { shift: true }));
    expect(r.cabinets().map((c) => c.corpus?.width)).toContain(1300);
    r.draw();
    r.tap('cm-new-type-delete');
    expect(r.s.model.cabinetTypes[typeId]).toBeUndefined();
    expect(newFurniture(r.s).piece).toBeNull();
  });

  it(`${P}: uložená lavice, lavice bez opěráku i pult se vloží s náhledem, změněná výška je horní hrana`, () => {
    for (const [template, more, height] of [
      ['bench', {}, 1100],
      ['bench', { backrest: false }, null],
      ['counter', {}, 1200],
    ] as const) {
      const r = rig();
      const start = { storeyId: r.s.storeyId, point: { x: 0, y: 0 }, template, ...more };
      const made = r.s.run('cabinet.createFromTemplate', start);
      const cabinetId = (made.ok ? made.created[0] : '') as Id;
      const saved = r.s.run('cabinetType.save', { cabinetId, name: 'Můj kus' });
      const typeId = (saved.ok ? saved.created[0] : '') as Id;
      const label = `${template} ${JSON.stringify(more)}`;
      r.tap('cm-new-tab-sestavy', 'cm-new-d_atyp', `cm-new-type:${typeId}`);
      r.s.tool.move(at(6000, 6000));
      expect(r.s.tool.overlay().dashed?.length, label).toBeGreaterThan(0);
      r.s.tool.down(at(6000, 6000, { shift: true }));
      expect(r.cabinets(), label).toHaveLength(2);
      const [a, b] = r.cabinets().map((c) => kitState(r.s.model, c));
      expect(b, label).toEqual(a);
      if (height === null) {
        expect(r.ids(), label).not.toContain('cm-new-height');
        continue;
      }
      r.fill('cm-new-height', height);
      r.s.tool.down(at(12000, 6000, { shift: true }));
      const last = kitState(r.s.model, r.cabinets()[2] as Cabinet);
      expect(last, label).toMatchObject(
        template === 'bench' ? { backHeight: height } : { ledgeHeight: height },
      );
    }
  });

  it(`${P}: židle z projektu s upravenými mírami má v panelu stejné míry jako vložený kus`, () => {
    const r = rig();
    const [first] = [
      r.s.run('item.place', { storeyId: r.s.storeyId, template: 'chair', point: { x: 0, y: 0 } }),
    ];
    expect(first.ok).toBe(true);
    const type = Object.values(r.s.model.itemTypes)[0] as ItemType;
    r.s.run('itemType.update', { typeId: type.id, params: { width: 555 } });
    r.tap('cm-new-tab-sezeni', 'cm-new-d_zidle', 'cm-new-item-chair');
    expect(byId(r.root, 'cm-new-param-width').value).toBe('555');
    r.s.tool.down(at(3000, 3000));
    const [, b] = Object.values(r.s.model.items) as Item[];
    expect({ ...type.params, width: 555, ...b?.params }).toMatchObject({ width: 555 });
    // Míry zadané předem patří jen tomu typu, u kterého vznikly.
    r.fill('cm-new-param-width', 600);
    itemDefaults(r.s).typeId = type.id;
    r.draw();
    expect(byId(r.root, 'cm-new-param-width').value).toBe('555');
  });

  it(`${P}: hledání najde druh podle běžného slova bez háčků, předmět i uložený kus`, () => {
    const r = rig();
    const find = (q: string) => {
      const input = byId(r.root, 'cm-new-search');
      fire(input, 'input', { currentTarget: Object.assign(input, { value: q }) });
      r.draw();
      return r.ids().filter((id) => /^cm-new-(d_|item-)/.test(id));
    };
    expect(find('skrin')).toContain('cm-new-d_satni');
    expect(find('kresl')).toContain('cm-new-item-armchair');
    expect(find('umyv')).toContain('cm-new-item-washbasin');
    expect(find('konzol')).toEqual(['cm-new-d_policeK']);
    expect(find('xyz')).toEqual([]);
  });
});

describe(`${P} – staré → nové`, () => {
  const used = (by: string) =>
    PIECES.flatMap((x) =>
      'by' in x.source && x.source.by === by && 'key' in x.source ? [x.source.key] : [],
    );

  it(`${P}: každá šablona skříně a stolu z dosavadní nabídky má v přehledu obrázek`, () => {
    expect(used('template').sort()).toEqual(CABINET_TEMPLATES.map((t) => t.key).sort());
    expect(used('table').sort()).toEqual(TABLE_TEMPLATES.map((t) => t.key).sort());
  });

  it(`${P}: každá šablona předmětu z dosavadního seznamu je na stránce Židle nebo Předměty`, () => {
    const r = rig();
    r.tap('cm-new-tab-sezeni', 'cm-new-d_zidle');
    const seats = r.ids();
    r.tap('cm-back', 'cm-new-tab-sestavy', 'cm-new-d_predmety');
    const all = [...seats, ...r.ids()];
    // Čalouněný panel se přidává v editoru nábytku (pokyn uživatele 2026-12-26).
    // Sprcha a baterie mají jen vlastní nástroj Zařizovací předměty (navrh-zarizovaci-predmety, Z2).
    const own = ['shower', 'showerTray', 'showerScreen', 'tapWall', 'tapConcealed', 'tapDeck'];
    // Stejně tak zbylé předměty koupelny (Z5).
    own.push('washbasinDouble', 'washbasinInset', 'bidetWall', 'bidet', 'bathtubFree', 'bathtubCorner');
    own.push('kitchenSink', 'slopSink', 'washer', 'dryer', 'towelRadiator');
    expect(own.filter((t) => all.includes(`cm-new-item-${t}`))).toEqual([]);
    const old = ITEM_TEMPLATES.filter(
      (t) => !templateOf(t).front && !templateOf(t).panel && !own.includes(t),
    );
    expect(old.filter((t) => !all.includes(`cm-new-item-${t}`))).toEqual([]);
  });

  it(`${P}: osa odpadu umyvadla a WC jde zadat před vložením jako ve vydání 1`, () => {
    for (const kind of ['washbasin', 'wc', 'wcWall']) {
      const r = rig();
      r.tap('cm-new-tab-sestavy', 'cm-new-d_predmety', `cm-new-item-${kind}`);
      r.fill('cm-new-param-drain', 300);
      r.s.tool.down(at(3000, 3000));
      const [it] = Object.values(r.s.model.items) as Item[];
      expect(it?.params, kind).toMatchObject({ drain: 300 });
    }
  });
});
