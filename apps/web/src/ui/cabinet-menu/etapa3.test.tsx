// Menu nábytku, etapa 3 (docs/maketa-menu-nabytku.md 3.4–3.6 a 4): klik rovnou na desku, Nastavit desku, čalounění
// a kování, zámek s obnovou, kolečka pod dnem. Klik dá vždy totéž co příkaz z registru.
import { planBoardJob, undersideOf, type Cabinet, type FaceSpot, type MountSide } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { boardPlan } from '../../interaction/board-placer.ts';
import { placeClick, placeHover, placeKey } from '../../interaction/item-placer.ts';
import { pickBoard, pickedBoardsOf } from '../../session/cabinet-board.ts';
import { menuOf } from '../../session/cabinet-menu.ts';
import { placeToolOf } from '../../session/item-place-tool.ts';
import { byId, fire, installDom } from '../../testing/tiny-dom.ts';
import { menuRig } from '../../testing/menu-rig.tsx';

installDom();
const { MenuPanel } = await import('./MenuPanel.tsx');
const T = 'maketa-menu-nabytku';

function must<V>(v: V | null | undefined): V {
  if (v === null || v === undefined) throw new Error('chybí');
  return v;
}

function rig() {
  const r = menuRig(MenuPanel);
  const board = (test: (b: Cabinet['boards'][number]) => boolean) => must(r.c().boards.find(test));
  const bok = () => board((b) => b.orientation === 'side' && !b.gen?.startsWith('bar'));
  const police = () => board((b) => b.role === 'shelfFixed');
  const spot = (id: string, side: MountSide, u: number, v: number): FaceSpot => ({
    ...{ host: { board: [r.id, id] as const }, side, u, v, seen: 'both' },
  });
  const over = (id: string, side: MountSide, u: number, v: number) =>
    placeHover(r.s, r.id, { spot: spot(id, side, u, v), gap: null, tol: 0 });
  const click = () => (placeClick(r.s, r.id), r.draw());
  const write = (testid: string, value: string) => {
    const el = byId(r.root, testid);
    Object.assign(el, { value });
    fire(el, 'input');
    fire(el, 'blur');
    r.draw();
  };
  const choose = (testid: string, value: string) => {
    const el = byId(r.root, testid);
    Object.assign(el, { value });
    fire(el, 'change');
    r.draw();
  };
  return { ...r, bok, police, spot, over, press: click, write, choose };
}

describe(`${T} 3.5: čalounění celé desky klikem`, () => {
  it(`${T} 3.5: bez výběru vzor, klik na desku ji očalouní, výsledek je vybraný v Nastavit a jde vrátit`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'calouneni');
    r.click('cm-fn-ca_svisle');
    expect(r.ids()).toContain('cm-tool');
    expect(r.c().fittings ?? []).toEqual([]);
    r.over(r.bok().id, 'left', 300, 900);
    const plan = must(boardPlan(r.s, r.id));
    expect(plan.solids.length).toBe(1);
    r.press();
    const [f] = r.c().fittings ?? [];
    expect(f).toMatchObject({ kind: 'upholstery', host: r.bok().id, side: 'left', thickness: 40 });
    expect(pickedBoardsOf(r.id)).toEqual([`fit:${f?.id}`]);
    expect(menuOf(r.c())).toMatchObject({ tab: 'nastavit', page: null });
    expect(placeToolOf(r.id)).toBeNull();
    r.s.undo();
    expect(r.c().fittings ?? []).toEqual([]);
    expect(r.s.run(plan.command.name, plan.command.params).ok).toBe(true);
    expect(r.c().fittings?.[0]).toEqual({ ...f, typeId: expect.any(String) as string });
  });

  it(`${T} 3.5: pěna a odsazení nového čalounění platí i pro vybranou desku; Nastavit je pak změní`, () => {
    const r = rig();
    r.show('police', 'pridat', 'calouneni');
    r.write('cm-soft-thickness', '60');
    r.write('cm-soft-inset', '15');
    r.click('cm-fn-ca_ctverce');
    const f = () => must(r.c().fittings?.[0]);
    expect(f()).toMatchObject({ thickness: 60, inset: { left: 15, top: 15 } });
    r.write(`fitting-${f().id}-inset-top`, '0');
    r.write(`fitting-${f().id}-p-rozteč`, '120');
    r.click(`fitting-${f().id}-cols-plus`);
    r.click(`fitting-${f().id}-pattern-upholstery-piped`);
    expect(f()).toMatchObject({ cols: 2, thickness: 60 });
    expect(f().inset?.top ?? 0).toBe(0);
    expect(r.s.model.itemTypes[f().typeId ?? '']?.name.toLowerCase()).toContain('lem');
  });

  it(`${T} 3.5: strana, která čalounění už má, druhé nedostane a řekne proč`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'calouneni');
    for (let i = 0; i < 2; i++) {
      pickBoard(r.s, r.id, null);
      r.show('nic', 'pridat', 'calouneni');
      r.click('cm-fn-ca_hladke');
      r.over(r.bok().id, 'left', 300, 900);
      r.press();
    }
    expect(r.c().fittings?.length).toBe(1);
    expect(boardPlan(r.s, r.id)?.problem).toContain('čalounění má');
  });
});

describe(`${T} 3.6: doplňky na čelo, bok i příčku`, () => {
  it(`${T} 3.6: háčky na vybraném boku drží na zvolené straně, míry od hran jde napsat`, () => {
    const r = rig();
    r.show('bok', 'pridat', 'kovani');
    r.click('cm-place-hacky');
    const outer = placeToolOf(r.id)?.face?.side;
    expect(outer).toBe('left');
    r.choose('cm-job-side', 'right');
    expect(placeToolOf(r.id)?.face?.side).toBe('right');
    r.write('cm-job-count', '4');
    r.write('cm-job-spacing', '100');
    r.over(r.bok().id, 'right', 300, 1200);
    for (const key of ['5', '0', 'Tab', '2', '0', '0']) placeKey(r.s, r.id, { key });
    const spans = must(boardPlan(r.s, r.id)).spans.map((q) => [q.key, Math.round(q.mm)]);
    expect(spans).toEqual([
      ['left', 50],
      ['top', 200],
    ]);
    placeKey(r.s, r.id, { key: 'Enter' });
    expect(r.c().fittings?.[0]).toMatchObject({
      ...{ kind: 'hook', host: r.bok().id, side: 'right', count: 4, spacing: 100 },
    });
  });

  it(`${T} 3.6: hotové háčky jdou přesunout na jinou desku; Esc je nechá, kde byly`, () => {
    const r = rig();
    r.show('bok', 'pridat', 'kovani');
    r.click('cm-place-hacky');
    r.over(r.bok().id, 'left', 300, 1200);
    r.press();
    const f = () => must(r.c().fittings?.[0]);
    const was = f();
    r.click('cm-fit-move');
    placeKey(r.s, r.id, { key: 'Escape' });
    r.draw();
    expect(pickedBoardsOf(r.id)).toEqual([`fit:${was.id}`]);
    const pricka = must(r.c().boards.find((b) => b.gen === 'bar:r:2'));
    r.click('cm-fit-move');
    r.over(pricka.id, 'right', 200, 1000);
    r.press();
    expect(r.c().fittings?.length).toBe(1);
    expect(f()).toMatchObject({ id: was.id, host: pricka.id, side: 'right', count: 3 });
  });

  it(`${T} 3.6: přesun ukazuje míry přesouvané řady a změna rozteče nechá její počet`, () => {
    const r = rig();
    r.show('bok', 'pridat', 'kovani');
    r.click('cm-place-hacky');
    r.over(r.bok().id, 'left', 300, 1200);
    r.press();
    const f = () => must(r.c().fittings?.[0]);
    r.s.run('cabinet.updateFitting', { cabinetId: r.id, fittingId: f().id, count: 5, spacing: 90 });
    r.draw();
    r.click('cm-fit-move');
    expect(String((byId(r.root, 'cm-job-count') as { value?: unknown }).value)).toBe('5');
    r.write('cm-job-spacing', '60');
    r.over(r.bok().id, 'right', 250, 900);
    r.press();
    expect(f()).toMatchObject({ side: 'right', count: 5, spacing: 60 });
  });

  it(`${T} 3.6: háčky na polici nejdou a program řekne, kam patří; konzole na vybranou polici hned`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'kovani');
    r.click('cm-fn-hacky');
    r.over(r.police().id, 'top', 100, 100);
    expect(boardPlan(r.s, r.id)?.problem).toContain('svislou desku');
    r.press();
    expect(r.c().fittings ?? []).toEqual([]);
    r.show('police', 'pridat', 'kovani');
    expect(r.ids()).not.toContain('cm-fn-hacky');
    r.click('cm-fn-konzoleV');
    const f = r.c().fittings?.[0];
    expect(f).toMatchObject({ kind: 'bracket', host: r.police().id });
    expect(r.s.model.itemTypes[f?.typeId ?? '']?.name).toBeTruthy();
  });

  it(`${T} 3.6: zrcadlo na bok je dílec s úchyty, vybraný v Nastavit`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'kovani');
    r.click('cm-fn-zrcadlo');
    r.over(r.bok().id, 'left', 300, 1100);
    r.press();
    const mirror = r.c().boards.find((b) => b.role === 'mirror');
    expect(mirror?.orientation).toBe('side');
    expect(pickedBoardsOf(r.id)).toEqual([mirror?.id]);
    expect(menuOf(r.c()).tab).toBe('nastavit');
  });
});

describe(`${T} 3.4: výřez, podpěra a tvar desky`, () => {
  it(`${T} 3.4: výřez klikem na vybranou desku, pak úprava a smazání na téže stránce`, () => {
    const r = rig();
    r.show('police', 'pridat');
    r.click('cm-fn-vyrez');
    expect(placeToolOf(r.id)?.face).toMatchObject({ side: 'top' });
    r.write('cm-job-width', '200');
    r.over(r.police().id, 'top', 260, 250);
    r.press();
    const cut = () => r.police().cutouts?.[0];
    expect(cut()).toMatchObject({ shape: 'rect', width: 200, depth: 60 });
    expect(menuOf(r.c())).toMatchObject({ tab: 'nastavit', page: 'vyrezy' });
    expect(r.ids()).toContain(`cutout-width-${cut()?.id}`);
    r.click(`cutout-remove-${cut()?.id}`);
    expect(cut()).toBeUndefined();
  });

  it(`${T} 3.4: trojúhelníková podpěra pod polici je dílec ve výpisu`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'desky');
    r.click('cm-fn-trojuh');
    r.write('cm-job-depth', '300');
    r.over(r.police().id, 'bottom', 200, 100);
    const n = r.c().boards.length;
    r.press();
    const b = must(r.c().boards.at(-1));
    expect(r.c().boards.length).toBe(n + 1);
    expect(b).toMatchObject({ name: 'podpěra', orientation: 'side', length: 300 });
    expect(pickedBoardsOf(r.id)).toEqual([b.id]);
  });
});

describe(`${T} 4: Nastavit desku`, () => {
  it(`${T} 4: změna rozměru dílec zamkne, smazaný bok jde obnovit ze Zámků`, () => {
    const r = rig();
    r.show('bok', 'nastavit');
    const { id, length } = r.bok();
    r.write('cabinet-board-length', String(length - 50));
    expect(r.c().boards.find((b) => b.id === id)).toMatchObject({ locked: true, length: length - 50 });
    r.click('cm-lock');
    expect(r.c().boards.find((b) => b.gen === r.bok().gen)?.length).toBe(length);
    r.click('cm-delete');
    const n = r.c().boards.length;
    r.show('nic', 'nastavit', 'zamky');
    r.click('cm-restore');
    expect(r.c().boards.length).toBe(n + 1);
  });

  it(`${T} 4: poloha police je nad podlahou, i když skříň stojí výš`, () => {
    const r = rig();
    r.s.run('cabinet.update', { cabinetId: r.id, elevation: 100 });
    r.show('police', 'nastavit');
    r.write('cabinet-board-z', '900');
    expect(r.c().boards.find((b) => b.locked)?.z).toBe(800);
  });

  it(`${T} 4: název a role na své stránce, materiál jde vrátit podle role`, () => {
    const r = rig();
    r.show('pricka', 'nastavit');
    const id = pickedBoardsOf(r.id)[0];
    r.click('cm-board-role');
    r.write('cabinet-board-name', 'Dělicí stěna');
    r.choose('cabinet-board-material', '');
    const b = () => must(r.c().boards.find((q) => q.id === id));
    expect(b()).toMatchObject({ name: 'Dělicí stěna', materialId: null });
    r.click('cm-back');
    r.click('cm-board-by-role');
    expect(b().materialId).toBeUndefined();
  });
});

describe(`${T} 3.8: kolečka a nožky pod dno`, () => {
  it(`${T} 3.8: obrázek je dá místo soklu, výška skříně zůstane, druhý klik je odebere`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'sokl');
    const top = () => r.c().elevation + (r.c().corpus?.height ?? 0);
    const was = top();
    r.click('cm-fn-kolecka');
    expect(undersideOf(r.c())).toMatchObject({ kind: 'caster', count: 4 });
    expect([r.c().corpus?.plinth, top()]).toEqual([0, was]);
    r.write('cm-under-height', '100');
    r.click('cm-under-count-6');
    r.click('cm-fn-nozky');
    expect(undersideOf(r.c())).toMatchObject({ kind: 'foot', height: 100, count: 6 });
    expect(top()).toBe(was);
    r.click('cm-fn-nozky');
    expect(undersideOf(r.c())).toBeNull();
  });
});

it(`${T} 3.6: náhled počítá totéž jádro, které zná i AI`, () => {
  const r = rig();
  const spot = r.spot(r.bok().id, 'left', 300, 900);
  const job = { kind: 'accessory', accessory: 'shelf', depth: 200 } as const;
  const p = planBoardJob(r.s.model, r.c(), job, spot, { tol: 0 });
  expect(p?.command.name).toBe('cabinet.addAccessory');
});
