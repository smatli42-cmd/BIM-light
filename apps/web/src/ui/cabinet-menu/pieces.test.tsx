// Stůl, lavice, recepční pult, volná deska, police a židle v levém panelu nábytku (maketa-menu-nabytku, etapa 4):
// každé pole a dlaždice = příkaz se stejným výsledkem jako přes AI; paleta a nabídka podle druhu kusu.
import { kitState, tableTop, topShapeOf, type BenchState, type Cabinet, type Id } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import { boardCutoutPlacing } from '../../session/board-cutout-place.ts';
import { menuOf } from '../../session/cabinet-menu.ts';
import { Session } from '../../session/session.ts';
import { byId, El, fire, ids, installDom } from '../../testing/tiny-dom.ts';
import { menuRig, type RigKind } from '../../testing/menu-rig.tsx';
import { CATALOG, menuKind, SHORTCUTS } from './catalog.ts';
import { hasPic } from './pics/index.ts';
import { wholePic } from './selection.ts';
import { usable } from './targets.ts';

installDom();
const { MenuPanel } = await import('./MenuPanel.tsx');
const { ItemPanel } = await import('./item/ItemPanel.tsx');
const T = 'maketa-menu-nabytku 5 / etapa 4';

function put(root: El, testid: string, value: number | string) {
  const input = byId(root, testid);
  const target = Object.assign(input, { value: String(value) });
  fire(input, 'input', { currentTarget: target });
  fire(input, 'change', { currentTarget: target });
  fire(input, 'blur', { currentTarget: target });
}
function rig(kind: RigKind) {
  const r = menuRig(MenuPanel, kind);
  return {
    ...r,
    put(testid: string, value: number | string) {
      put(r.root, testid, value);
      r.draw();
    },
    kit: () => kitState(r.s.model, r.c()),
  };
}
const topOf = (c: Cabinet) => tableTop(c) as NonNullable<ReturnType<typeof tableTop>>;

describe(`${T} deska stolu`, () => {
  it(`${T}: tvar obrázkem – zaoblené rohy s poloměrem, ovál, kruh s průměrem, zpět obdélník`, () => {
    const r = rig('stul');
    r.show('nic', 'pridat', 'deskaSt');
    const now = () => topShapeOf(r.c().table as never, topOf(r.c()));
    r.click('cm-fn-top_zaob');
    expect(now().shape).toBe('rounded');
    r.put('table-radius', 150);
    expect(now()).toMatchObject({ shape: 'rounded', radius: 150 });
    r.click('cm-fn-top_oval');
    expect(now().shape).toBe('oval');
    expect(r.ids()).not.toContain('table-radius');
    r.click('cm-fn-top_round');
    expect(r.ids()).not.toContain('table-depth');
    r.put('table-width', 1100);
    expect(r.c().table).toMatchObject({ shape: 'round', width: 1100, depth: 1100 });
    r.click('cm-fn-top_rect');
    expect(now().shape).toBe('rect');
    expect(byId(r.root, 'cm-fn-top_rect').getAttribute('aria-pressed')).toBe('true');
  });

  it(`${T}: délka, hloubka, tloušťka a materiál desky`, () => {
    const r = rig('stul');
    r.show('nic', 'pridat', 'deskaSt');
    r.put('table-width', 1600);
    r.put('table-depth', 750);
    r.put('table-thickness', 40);
    expect(r.c().table).toMatchObject({ width: 1600, depth: 750, height: 750 });
    expect(topOf(r.c()).thickness).toBe(40);
    r.put('cm-mat-tableTop', '');
    expect(r.c().roles.tableTop?.materialId ?? null).toBeNull();
    const steel = Object.values(r.s.model.materials)[0]?.id as Id;
    r.put('cm-mat-tableTop', steel);
    expect(r.c().roles.tableTop?.materialId).toBe(steel);
  });
});

describe(`${T} podnož stolu`, () => {
  it(`${T}: druh obrázkem, odsazení nohou, patka centrální nohy`, () => {
    const r = rig('stul');
    r.show('nic', 'pridat', 'podnoz');
    r.click('cm-fn-pod_legs');
    expect(r.c().table?.base).toBe('legs');
    r.put('table-inset', 120);
    expect(r.c().table?.inset).toBe(120);
    r.click('cm-fn-pod_pedestal');
    expect(r.ids()).not.toContain('table-inset');
    r.put('table-foot', 600);
    expect(r.c().table?.foot).toBe(600);
  });

  it(`${T}: rám X jde vzít dvakrát bez druhé kopie šablony, počet podnoží a materiál má vlastní podnož`, () => {
    const r = rig('stul');
    r.show('nic', 'pridat', 'podnoz');
    r.click('cm-fn-pod_x');
    expect(r.c().table?.base).toBe('custom');
    expect(byId(r.root, 'cm-fn-pod_x').getAttribute('aria-pressed')).toBe('true');
    r.click('cm-fn-pod_lich');
    r.click('cm-fn-pod_x');
    const own = Object.values(r.s.model.itemTemplates).map((t) => t.name);
    expect(new Set(own).size).toBe(own.length);
    expect(r.ids()).toContain('table-base-count');
    expect(r.ids().filter((x) => x.startsWith('cm-mat-base-')).length).toBeGreaterThan(0);
    expect(r.ids()).not.toContain('cm-fn-pr_4040');
  });

  it(`${T}: Jiný… otevře všechny profily, klik profil nohou vymění a vybraný jde upravit`, () => {
    const r = rig('stul');
    r.show('nic', 'pridat', 'podnoz');
    r.click('cm-fn-pr_dalsi');
    expect(menuOf(r.c()).page).toBe('podProfil');
    r.click('cm-profile-flat-40x8');
    const now = r.s.model.profiles[r.c().table?.profileId ?? ''];
    expect(now?.source?.itemId).toBe('flat-40x8');
    expect(r.ids()).toContain('cm-profile-edit');
    expect(r.ids()).toContain(`cm-profile-${now?.id}`);
    r.click('cm-back');
    expect(menuOf(r.c()).page).toBe('podnoz');
  });

  it(`${T}: materiály stolu v Nastavit mění desku i podnož`, () => {
    const r = rig('stul');
    r.show('nic', 'nastavit', 'materialy');
    const id = Object.values(r.s.model.materials)[1]?.id as Id;
    r.put('cm-mat-base', id);
    r.put('cm-mat-tableTop', id);
    expect([r.c().roles.base?.materialId, r.c().roles.tableTop?.materialId]).toEqual([id, id]);
    expect(r.ids()).not.toContain('cp-mat-door');
  });
});

describe(`${T} lavice a pult`, () => {
  it(`${T}: lavice má šířku, výšku sedu, opěrák a skříňku obrázkem`, () => {
    const r = rig('lavice');
    r.show('nic', 'nastavit');
    const kit = () => r.kit() as BenchState;
    r.put('cm-kit-width', 1800);
    r.put('cm-kit-seatHeight', 480);
    expect(kit()).toMatchObject({ width: 1800, seatHeight: 480, backrest: true });
    r.click('cm-kit-storage-drawers');
    expect(kit().storage).toBe('drawers');
    r.put('cm-kit-height', 1200);
    expect(kit().backHeight).toBe(1200);
    const check = byId(r.root, 'cm-kit-backrest');
    fire(check, 'change', { currentTarget: Object.assign(check, { checked: false }) });
    r.draw();
    expect(kit().backrest).toBe(false);
    expect(r.ids()).not.toContain('cm-kit-height');
  });

  it(`${T}: pult má pracovní výšku a zvýšenou desku, doplňky jdou do pracovní desky`, () => {
    const r = rig('pult');
    r.show('nic', 'nastavit');
    r.put('cm-kit-workHeight', 740);
    r.put('cm-kit-ledgeHeight', 1150);
    r.put('cm-kit-ledgeDepth', 350);
    expect(r.kit()).toMatchObject({ workHeight: 740, ledgeHeight: 1150, ledgeDepth: 350 });
    r.show('nic', 'pridat', 'doplnky');
    r.click('cm-fn-pruchodka');
    expect(boardCutoutPlacing(r.id)?.template).toBe('grommet');
  });

  it(`${T}: volná deska a police mají tři míry a materiál`, () => {
    for (const kind of ['deska', 'police'] as const) {
      const r = rig(kind);
      r.show('nic', 'nastavit');
      r.put('cm-kit-width', 1500);
      expect(r.kit(), kind).toMatchObject({ kind: 'parts', width: 1500 });
      r.show('nic', 'nastavit', 'materialy');
      expect(
        r.ids().some((x) => x.startsWith('cm-mat-')),
        kind,
      ).toBe(true);
    }
  });
});

describe(`${T} nabídka podle druhu kusu`, () => {
  it(`${T} bod 5: paleta zkratek odpovídá kusu, každá zkratka má cíl a obrázek kusu existuje`, () => {
    const want = {
      skrin: 'skrin',
      stul: 'stul',
      lavice: 'lavice',
      pult: 'pult',
      deska: 'deska',
      police: 'police',
    };
    for (const [kind, menu] of Object.entries(want)) {
      const r = rig(kind as RigKind);
      expect(menuKind(r.c()), kind).toBe(menu);
      expect(hasPic(wholePic(r.c())), kind).toBe(true);
      const off = SHORTCUTS[menuKind(r.c())].filter(
        (id) => id !== 'led' && !usable({ s: r.s, c: r.c() }, id),
      );
      expect(off, kind).toEqual([]);
    }
  });

  it(`${T} bod 3: lavice i pult nabízejí všechno, co skříň`, () => {
    for (const k of ['lavice', 'pult'] as const)
      expect([...CATALOG[k]], k).toEqual(expect.arrayContaining([...CATALOG.skrin]));
  });
});

describe(`${T} židle a křeslo`, () => {
  function chair() {
    const s = new Session();
    const storeyId = Object.keys(s.model.storeys)[0];
    const r = s.run('item.place', { storeyId, template: 'chair', point: { x: 0, y: 0 } });
    const id = (r.ok ? r.created.find((x) => s.model.items[x]) : '') as Id;
    const root = new El('div');
    const it = () => s.model.items[id] as NonNullable<(typeof s.model.items)[string]>;
    const draw = () => act(() => render(<ItemPanel s={s} it={it()} />, root as never));
    draw();
    return {
      ...{ s, it, root },
      ids: () => ids(root),
      put: (t: string, v: number | string) => (put(root, t, v), draw()),
      click: (t: string) => (fire(byId(root, t), 'click'), draw()),
    };
  }

  it(`${T} bod 4: vybraná židle má míry, materiály, označení a polohu ve stejném panelu`, () => {
    const r = chair();
    const key = r.ids().find((x) => x.startsWith('cm-item-param-')) as string;
    r.put(key, 520);
    expect(r.it().params[key.slice('cm-item-param-'.length)]).toBe(520);
    expect(r.ids().some((x) => x.startsWith('cm-item-mat-'))).toBe(true);
    r.click('cm-item-poloha');
    r.put('cm-item-rotation', 90);
    r.put('cm-item-elevation', 100);
    expect(r.it()).toMatchObject({ rotation: 90, elevation: 100 });
    r.click('cm-back');
    r.click('cm-item-vse');
    // Dosavadní panel beze ztrát: typ, sezení, šablona.
    expect(r.ids()).toEqual(expect.arrayContaining(['item-info', 'item-type-mark', 'item-template-name']));
  });
});
