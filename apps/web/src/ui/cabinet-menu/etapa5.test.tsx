// Menu nábytku, etapa 5 (docs/maketa-menu-nabytku.md 2): zásuvky různých výšek, vzhled čel a úchytky s rozsahem, tyč s řezy
// profilů, sokl a nožky, obarvení klikáním. Klik v panelu dá totéž co příkaz z registru a je to jeden krok Zpět.
import {
  cabinetRails,
  drawerFaceHeights,
  frontFieldAt,
  frontFields,
  handleInfo,
  isLookFront,
  slopeOf,
  type Id,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { paintClick, paintToolOf } from '../../session/cabinet-paint-tool.ts';
import { asmRig } from '../../testing/asm-rig.tsx';
import { closeEditor2D, editor2dBlock } from '../../session/editor2d.ts';
import { menuRig } from '../../testing/menu-rig.tsx';
import { byId, fire, installDom } from '../../testing/tiny-dom.ts';

installDom();
const { MenuPanel } = await import('./MenuPanel.tsx');
const { AssemblyMenu } = await import('./assembly/AssemblyMenu.tsx');
const M = 'maketa-menu-nabytku 2';

function must<V>(v: V | null | undefined): V {
  if (v === null || v === undefined) throw new Error('chybí');
  return v;
}

function rig() {
  const r = menuRig(MenuPanel);
  const write = (testid: string, value: number) => {
    const el = byId(r.root, testid);
    Object.assign(el, { value: String(value) });
    for (const k of ['input', 'change', 'blur']) fire(el, k);
    r.draw();
  };
  const heights = (path: number[]) => {
    const f = frontFieldAt(r.c(), path);
    return f ? drawerFaceHeights(f) : [];
  };
  const undo = () => {
    r.s.undo();
    r.draw();
  };
  return { ...r, write, heights, undo };
}
const styles = (r: ReturnType<typeof rig>) =>
  frontFields(r.c())
    .filter((f) => isLookFront(f.cell))
    .map((f) => r.s.model.frontStyles[f.cell.styleId ?? '']?.name ?? null);

describe(`${M}: čela a zásuvky`, () => {
  it(`${M}: Zásuvky různé vloží zásuvky s výškami, přepsaná výška platí a součet sedí s přihrádkou`, () => {
    const r = rig();
    r.show('prihradka', 'pridat', 'cela');
    r.click('cm-fn-zasNest');
    const before = r.heights([1, 1]);
    expect(before.length).toBeGreaterThan(1);
    expect(new Set(before).size).toBeGreaterThan(1);
    const sum = before.reduce((a, b) => a + b, 0);
    r.write(`cm-drawer-${before.length}`, 150);
    const after = r.heights([1, 1]);
    expect(after.at(-1)).toBeCloseTo(150, 0);
    expect(after.reduce((a, b) => a + b, 0)).toBeCloseTo(sum, 0);
    r.undo();
    expect(r.heights([1, 1])).toEqual(before);
  });

  it(`${M}: Čelo nezávislé zapne vlastní pole čel, druhý klik je zruší`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'cela');
    r.click('cm-fn-nezavis');
    expect(r.c().fronts).toBeTruthy();
    r.click('cm-fn-nezavis');
    expect(r.c().fronts).toBeFalsy();
  });

  it(`${M}: prosklení bez stylu (starší skříň, AI) jde upravit i u nezávislého čela`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'cela');
    r.click('cm-fn-nezavis');
    const door = must(frontFields(r.c()).find((f) => f.cell.front === 'door' || f.cell.front === 'doors'));
    const at = { cabinetId: r.c().id, path: door.path, fronts: true };
    expect(r.s.run('cabinet.setGlazing', { ...at, kind: 'frame' }).ok).toBe(true);
    r.show('celo', 'pridat', 'vzhled');
    expect(r.ids()).toContain('glazing-stile');
  });
});

describe(`${M}: vzhled čel a úchytky`, () => {
  it(`${M}: styl obrázkem platí hned celé skříni, jen vybranému čelu a jde vrátit`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'vzhled');
    const none = styles(r);
    r.click('cm-fn-st_ramova');
    expect(new Set(styles(r)).size).toBe(1);
    expect(styles(r)[0]).toBeTruthy();
    r.undo();
    expect(styles(r)).toEqual(none);

    r.show('celo', 'pridat', 'vzhled');
    r.click('cm-fn-st_ramova');
    expect(styles(r).filter(Boolean)).toHaveLength(1);
    r.click('cm-scope-all');
    r.click('cm-fn-st_sklo');
    expect(new Set(styles(r)).size).toBe(1);
  });

  it(`${M}: úchytka: kde na čele obrázkem a rozteč mírou`, () => {
    const r = rig();
    r.show('celo', 'pridat', 'uchytky');
    const field = () => frontFieldAt(r.c(), [0])?.cell;
    r.click('cm-fn-uchNah');
    const top = field();
    r.click('cm-fn-uchDol');
    expect(field()).not.toEqual(top);
    r.click('cm-handle-length-192');
    expect(handleInfo(r.s.model, must(field()?.handle))?.size).toBe(192);
    r.click('cm-handle-reset');
    expect(must(field()?.handle).place).toBeUndefined();
    expect(r.ids()).not.toContain('cm-handle-reset');
  });
});

describe(`${M}: tyč, sokl, materiály`, () => {
  it(`${M}: klik na tyč otevře Nastavit s řezy profilů, jiný profil a výsuv se zapíší`, () => {
    const r = rig();
    r.show('tyc', 'nastavit');
    r.click('cm-rail-rhs-30x15');
    const rail = () => must(cabinetRails(r.c())[0]);
    // Jekl 30 × 15 stojí na výšku.
    expect([rail().box.dy, rail().box.dz]).toEqual([15, 30]);
    r.click('cm-fn-tycV');
    expect(rail().kind).toBe('pullout');
    expect(r.ids()).toContain('cm-rail-length');
  });

  it('navrh-editor-2d ED5 7: tyč dostane kterýkoli vlastní profil projektu, i nakreslený u jiné skříně', () => {
    const r = rig();
    r.s.run('profile.create', { template: 'oval-30x15', name: 'Tyč do šatny' });
    const own = must(Object.values(r.s.model.profiles).find((p) => p.name === 'Tyč do šatny'));
    r.s.run('profile.create', { template: 'rhs-40x40' });
    r.show('tyc', 'nastavit');
    const tile = `cm-profile-${own.id}`;
    r.click(tile);
    expect(must(cabinetRails(r.c())[0]).profile?.id).toBe(own.id);
    expect(r.ids()).toContain('cm-rail-edit');
    r.undo();
    expect(must(cabinetRails(r.c())[0]).profile?.id).not.toBe(own.id);
  });

  it(`${M}: viditelné nožky obrázkem, počet a odstup mírou`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'sokl');
    r.click('cm-fn-nozky');
    r.click('cm-under-count-6');
    r.write('cm-under-front', 90);
    const text = JSON.stringify(r.c().fittings);
    expect(text).toContain('90');
    expect(r.c().corpus?.plinth).toBe(0);
  });

  it(`${M}: Obarvit klikáním: vzorek v ruce obarví kliknutý dílec, odchod ze stránky ho odloží`, () => {
    const r = rig();
    r.show('nic', 'nastavit', 'materialy');
    expect(paintToolOf(r.id)).toBeNull();
    r.click('cm-paint-ltd-oak');
    expect(paintToolOf(r.id)).toBe('ltd-oak');
    const b = r.c().boards.find((q) => q.role === 'shelfFixed');
    expect(paintClick(r.s, r.id, b?.id)).toBe(true);
    const now = r.c().boards.find((q) => q.id === b?.id);
    expect(now?.materialId).not.toBe(b?.materialId);
    r.click('cm-back');
    expect(paintToolOf(r.id)).toBeNull();
  });
});

describe(`${M}: sestava`, () => {
  const looks = (r: ReturnType<typeof asmRig>, id: Id) => {
    const c = r.s.model.cabinets[id];
    return c ? frontFields(c).filter((f) => isLookFront(f.cell)) : [];
  };

  it(`${M}: Vzhled čel a Úchytky změní celou sestavu, nebo jen vybraný kus`, () => {
    const r = asmRig(AssemblyMenu);
    r.show('nic', 'pridat', 'vzhled');
    r.click('cm-fn-st_ramova');
    const all = r.lower.flatMap((id) => looks(r, id));
    expect(all.length).toBeGreaterThan(1);
    expect(all.every((f) => !!f.cell.styleId)).toBe(true);
    // Klik na kus stránku nezavře, jen zpřesní rozsah.
    r.click('asm-look-1', 'cm-fn-st_hladke');
    const plain = r.a().memberIds.filter((id) => looks(r, id).some((f) => !f.cell.styleId));
    expect(plain).toHaveLength(1);
    r.click('cm-scope-assembly', 'cm-fn-st_hladke');
    expect(r.lower.flatMap((id) => looks(r, id)).some((f) => f.cell.styleId)).toBe(false);
  });

  it(`${M}: Díl z AI se bere do ruky v sestavě, umístěný je v seznamu a jde vyměnit`, () => {
    const r = asmRig(AssemblyMenu);
    r.show('nic', 'pridat', 'aidily');
    const door = r.s.model.cabinets[r.lower[0] as Id]?.boards.find((b) => b.role === 'door');
    const mount = { kind: 'face', side: 'front', host: { board: [r.lower[0], door?.id] }, u: 200, v: 300 };
    const made = r.s.run('item.place', { template: 'handleKnob', mount });
    expect(made.ok).toBe(true);
    r.draw();
    const row = r.ids().find((id) => id.startsWith('asm-dil-row-') && !id.endsWith('-x')) as string;
    r.click(row, 'cm-dil-handleBar');
    const items = Object.values(r.s.model.items);
    expect(items).toHaveLength(1);
    expect(JSON.stringify(r.s.model.itemTypes[items[0]?.typeId ?? '']?.source)).toContain('handleBar');
  });
});

describe(`${M}: lišty a šikmina`, () => {
  it(`${M}: Zaklopit deskou svítí jen se šikminou, bez ní klik model nemění`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'listy');
    const on = () => byId(r.root, 'cm-fn-zaklop').getAttribute('aria-pressed') === 'true';
    const before = r.c();
    expect(on()).toBe(false);
    r.click('cm-fn-zaklop');
    expect(r.c()).toBe(before);
    r.click('cm-fn-sikRuc');
    expect(on()).toBe(slopeOf(r.c()).cover);
    r.click('cm-fn-zaklop');
    expect(on()).toBe(slopeOf(r.c()).cover);
    expect(r.c()).not.toBe(before);
  });
});

describe(`${M}: kresba v Editoru 2D a Zpět`, () => {
  const cases = [
    ['Profil po dráze', 'profil', 'cm-part-add'],
    ['vlastní profil tyče', null, 'cm-rail-own'],
  ] as const;
  for (const [name, page, button] of cases)
    for (const ok of [true, false])
      it(`${M}: ${name}, ${ok ? 'Hotovo' : 'Zahodit'} v Editoru 2D: Zpět vrátí skříň před klik`, () => {
        const r = rig();
        if (page) r.show('nic', 'pridat', page);
        else r.show('tyc', 'nastavit');
        const before = JSON.stringify(r.c());
        r.click(button);
        expect(editor2dBlock(r.s)).toBeTruthy();
        expect(JSON.stringify(r.c())).not.toBe(before);
        closeEditor2D(r.s, ok, 'skip');
        for (let i = 0; i < 2 && JSON.stringify(r.c()) !== before; i++) r.undo();
        expect(JSON.stringify(r.c())).toBe(before);
      });
});

describe(`${M}: opakovaný klik a smíšený výběr`, () => {
  it(`${M}: druhý klik na Zásuvky různé nechá zapsané výšky`, () => {
    const r = rig();
    r.show('prihradka', 'pridat', 'cela');
    r.click('cm-fn-zasNest');
    r.write('cm-drawer-1', 150);
    const own = r.heights([1, 1]);
    r.click('cm-fn-zasNest');
    expect(r.heights([1, 1])).toEqual(own);
  });

  it(`${M}: Nový styl při různých stylech čel nic nepřepíše`, () => {
    const r = rig();
    r.show('celo', 'pridat', 'vzhled');
    r.click('cm-fn-st_ramova');
    r.click('cm-scope-all');
    const before = styles(r);
    expect(new Set(before).size).toBeGreaterThan(1);
    r.click('cm-style-new');
    expect(styles(r)).toEqual(before);
  });
});
