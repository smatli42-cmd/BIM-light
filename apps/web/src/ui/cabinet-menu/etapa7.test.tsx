// Menu nábytku, etapa 7 (docs/maketa-menu-nabytku.md 2): výklop a sklopná dvířka, LED pásek, nohy a podnož z AI, šikmé
// a kuželové nohy stolu. Klik v panelu dá totéž co příkaz z registru a je to jeden krok Zpět.
import {
  frontFieldAt,
  standingMembers,
  undersideOf,
  type Cabinet,
  type CabinetProfilePart,
  type MountSide,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { placeClick, placeHover } from '../../interaction/item-placer.ts';
import { pickBoard } from '../../session/cabinet-board.ts';
import { setLegScope } from '../../session/cabinet-leg-tool.ts';
import { menuOf } from '../../session/cabinet-menu.ts';
import { asmRig } from '../../testing/asm-rig.tsx';
import { menuRig, type RigKind } from '../../testing/menu-rig.tsx';
import { byId, fire, installDom } from '../../testing/tiny-dom.ts';
import { searchFns } from './search.ts';
import { putStanding } from './stand.ts';

installDom();
const { MenuPanel } = await import('./MenuPanel.tsx');
const { AssemblyMenu } = await import('./assembly/AssemblyMenu.tsx');
const M = 'maketa-menu-nabytku 2, etapa 7';

function must<V>(v: V | null | undefined): V {
  if (v === null || v === undefined) throw new Error('chybí');
  return v;
}

function rig(kind: RigKind = 'skrin') {
  const r = menuRig(MenuPanel, kind);
  setLegScope(r.s, r.id, 'vsechny');
  return {
    ...r,
    write(testid: string, value: number | string) {
      const el = byId(r.root, testid);
      Object.assign(el, { value: String(value) });
      for (const k of ['input', 'change', 'blur']) fire(el, k, { currentTarget: el });
      r.draw();
    },
    undo() {
      r.s.undo();
      r.draw();
    },
    over(id: string, side: MountSide) {
      const spot = { host: { board: [r.id, id] as const }, side, u: 200, v: 100, seen: 'both' as const };
      placeHover(r.s, r.id, { spot, gap: null, tol: 0 });
    },
    press() {
      placeClick(r.s, r.id);
      r.draw();
    },
    leg(i = 0): CabinetProfilePart {
      return must(r.c().profileParts?.filter((p) => p.gen?.startsWith('table:leg:'))[i]);
    },
  };
}
const front = (r: ReturnType<typeof rig>, path: number[]) => frontFieldAt(r.c(), path)?.cell;

describe(`${M}: výklop a sklopná dvířka`, () => {
  it(`${M}: Výklop a Sklopná v Čelech změní čelo přihrádky a jdou vrátit`, () => {
    const r = rig();
    r.show('prihradka', 'pridat', 'cela');
    const before = front(r, [1, 1]);
    r.click('cm-fn-vyklop');
    expect(front(r, [1, 1])).toMatchObject({ front: 'door', hinge: 'top' });
    r.click('cm-fn-sklop');
    expect(front(r, [1, 1])).toMatchObject({ front: 'door', hinge: 'bottom' });
    r.undo();
    r.undo();
    expect(front(r, [1, 1])).toEqual(before);
  });

  it(`${M}: vybrané čelo mění druh obrázkem v Nastavit a obrázek v hlavě to ukáže`, () => {
    const r = rig();
    r.show('celo', 'nastavit');
    r.click('cm-fn-vyklop');
    expect(r.c().boards.filter((b) => b.role === 'door' && b.hinge === 'top')).toHaveLength(1);
  });

  it(`${M}: hledání najde nové funkce i podle běžného slova`, () => {
    const r = rig();
    const find = (q: string) => searchFns(r.s, r.c(), q).map((f) => f.id);
    expect(find('sekretář')).toContain('sklop');
    expect(find('světlo')).toContain('led');
    expect(find('noha')).toContain('nohySoustr');
  });
});

describe(`${M}: LED pásek`, () => {
  it(`${M}: na vybranou polici se vloží hned, je vybraný a míry jdou přepsat`, () => {
    const r = rig();
    r.show('police', 'pridat', 'kovani');
    r.click('cm-fn-led');
    const f = () => must(r.c().fittings?.[0]);
    expect(f()).toMatchObject({ kind: 'led' });
    expect(menuOf(r.c()).tab).toBe('nastavit');
    r.draw();
    r.write(`fitting-${f().id}-offset`, 40);
    r.write(`fitting-${f().id}-ends`, 100);
    r.click(`fitting-${f().id}-recessed`);
    expect(f()).toMatchObject({ offset: 40, ends: 100 });
    r.undo();
    r.undo();
    r.undo();
    r.undo();
    expect(r.c().fittings ?? []).toEqual([]);
  });

  it('průchod nábytkem 2026-12-27 / LED 1: do vybrané přihrádky hned; Celá deska a Do všech přihrádek zůstaly', () => {
    const r = rig();
    const f = () => r.c().fittings ?? [];
    r.show('prihradka', 'pridat', 'kovani');
    r.click('cm-fn-led');
    expect(f()).toHaveLength(1);
    // Nad vybranou přihrádkou je pevná police jen přes ni.
    const shelf = must(r.c().boards.find((b) => b.role === 'shelfFixed')).id;
    expect(f()[0]).toMatchObject({ kind: 'led', host: shelf });
    r.undo();
    r.show('nic', 'pridat', 'kovani');
    r.click('cm-fn-led');
    r.click('cm-led-where-whole');
    const top = must(r.c().boards.find((b) => b.gen === 'top')).id;
    r.over(top, 'bottom');
    r.press();
    expect(f()).toHaveLength(1);
    expect(f()[0]?.x).toBeUndefined();
    r.undo();
    r.show('nic', 'pridat', 'kovani');
    r.click('cm-fn-led');
    r.click('cm-led-all');
    expect(f().length).toBeGreaterThan(3);
    r.undo();
    expect(f()).toEqual([]);
  });

  it(`${M}: na boku ukáže klik stranu, na které pásek povede`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'kovani');
    r.click('cm-fn-led');
    const side = must(r.c().boards.find((b) => b.gen === 'side-l')).id;
    r.over(side, 'right');
    r.press();
    expect(r.c().fittings?.[0]).toMatchObject({ kind: 'led', host: side, side: 'right' });
  });

  it(`${M}: u stolu jde pásek pod desku stolu`, () => {
    const r = rig('stul');
    r.show('nic', 'pridat', 'doplnky');
    r.click('cm-fn-led');
    expect(r.c().fittings).toHaveLength(1);
    expect(r.c().fittings?.[0]?.kind).toBe('led');
  });
});

describe(`${M}: nohy a podnož z AI v Sokl a nohy`, () => {
  it.each(['skrin', 'lavice'] as const)(
    `${M}: %s – soustružené nohy, podnož, míry, druhý klik je odebere`,
    (kind) => {
      const r = rig(kind);
      r.show('nic', 'pridat', 'sokl');
      const top = () => r.c().elevation + must(r.c().corpus).height;
      const height = top();
      const start = undersideOf(r.c());
      r.click('cm-fn-nohySoustr');
      expect(undersideOf(r.c())).toMatchObject({ kind: 'foot', count: 4 });
      expect(undersideOf(r.c())?.typeId).toBeTruthy();
      expect(top()).toBe(height);
      r.write('cm-under-height', 160);
      r.write('cm-under-front', 60);
      r.click('cm-under-count-6');
      expect(undersideOf(r.c())).toMatchObject({ height: 160, front: 60, count: 6 });
      r.click('cm-fn-podAi');
      expect(undersideOf(r.c())).toMatchObject({ kind: 'base', count: 1 });
      r.click('cm-under-count-2');
      expect(undersideOf(r.c())).toMatchObject({ kind: 'base', count: 2 });
      r.click('cm-fn-podAi');
      expect(undersideOf(r.c())).toBeNull();
      r.click('cm-fn-nozky');
      expect(undersideOf(r.c())?.kind).toBe('foot');
      expect(undersideOf(r.c())?.typeId).toBeUndefined();
      for (let i = 0; i < 8; i++) r.undo();
      expect(undersideOf(r.c())).toEqual(start);
    },
  );

  it(`${M}: sestava dostane nohy pod všechny kusy na podlaze; sokl je vrátí, každé jeden krok Zpět`, () => {
    const r = asmRig(AssemblyMenu);
    const kinds = () => standingMembers(r.s.model, r.a()).map((c: Cabinet) => undersideOf(c)?.kind ?? null);
    r.show('nic', 'pridat', 'sokl');
    const before = kinds();
    expect(before.length).toBeGreaterThan(1);
    r.click('cm-fn-nohySoustr');
    expect(new Set(kinds())).toEqual(new Set(['foot']));
    r.fill('cm-under-height', 140);
    expect(standingMembers(r.s.model, r.a()).map((c) => undersideOf(c)?.height)).toEqual(
      before.map(() => 140),
    );
    r.click('cm-fn-podAi');
    expect(new Set(kinds())).toEqual(new Set(['base']));
    r.click('cm-fn-soklZ');
    expect(new Set(kinds())).toEqual(new Set([null]));
    r.s.undo();
    expect(new Set(kinds())).toEqual(new Set(['base']));
    r.s.undo();
    r.s.undo();
    r.s.undo();
    expect(kinds()).toEqual(before);
  });

  it(`${M}: sestava s různými nohami míry nenabídne, dlaždice je sjednotí`, () => {
    const r = asmRig(AssemblyMenu);
    r.show('nic', 'pridat', 'sokl');
    const first = must(standingMembers(r.s.model, r.a())[0]);
    r.click('cm-fn-podAi');
    r.s.run('cabinet.setUnderside', { cabinetId: first.id, kind: 'none' });
    r.draw();
    expect(r.ids()).not.toContain('cm-under-height');
    r.click('cm-fn-podAi');
    expect(r.ids()).toContain('cm-under-height');
  });

  it(`${M}: noha z knihovny dílů v sestavě přijde pod všechny kusy na podlaze`, () => {
    const r = asmRig(AssemblyMenu);
    r.show('nic', 'pridat', 'aidily');
    r.click('cm-dil-hairpin-leg');
    const all = standingMembers(r.s.model, r.a()).map((c) => undersideOf(c)?.kind);
    expect(all.length).toBeGreaterThan(1);
    expect(new Set(all)).toEqual(new Set(['foot']));
  });

  it(`${M}: vlastní noha z knihovny dílů přijde sama pod dno, u stolu jako všechny nohy`, () => {
    const r = rig();
    expect(putStanding(r.s, r.c(), 'hairpin-leg')).toBe(true);
    expect(undersideOf(r.c())?.kind).toBe('foot');
    const t = rig('stul');
    t.s.run('cabinet.setTable', { cabinetId: t.id, base: 'xframe' });
    expect(putStanding(t.s, t.c(), 'turned-leg')).toBe(true);
    expect(t.c().table?.legTypeId).toBeTruthy();
    expect(putStanding(t.s, t.c(), 'handleBar')).toBe(false);
  });
});

describe(`${M}: šikmé a kuželové nohy v Nastavit nohu`, () => {
  function legs() {
    const r = rig('stul');
    pickBoard(r.s, r.id, `prof:${r.leg().id}`);
    menuOf(r.c());
    r.draw();
    return r;
  }

  it(`${M}: sklon a šířka dole platí všem nohám, Šikmá a kuželová jedním klikem tam a zpět`, () => {
    const r = legs();
    r.write('cm-leg-tilt', 10);
    r.write('cm-leg-tip', 20);
    expect(r.c().table).toMatchObject({ legTilt: 10, legTip: 20 });
    r.click('cm-leg-splay');
    expect(r.c().table?.legTilt ?? 0).toBe(0);
    expect(r.c().table?.legTip ?? 0).toBe(0);
    r.click('cm-leg-splay');
    expect(r.c().table?.legTilt).toBe(8);
  });

  it(`${M}: noha z AI nahradí profil, druhý klik ho vrátí; jen jedna noha jde taky`, () => {
    const r = legs();
    r.click('cm-leg-part-turned-leg');
    expect(r.c().table?.legTypeId).toBeTruthy();
    expect(r.ids()).not.toContain('cm-leg-tilt');
    const tile = must(r.ids().find((x) => x.startsWith('cm-leg-part-')));
    r.undo();
    expect(r.c().table?.legTypeId).toBeUndefined();
    expect(tile).toBeTruthy();
    setLegScope(r.s, r.id, 'jen');
    r.draw();
    r.click('cm-leg-part-turned-leg');
    expect(r.c().table?.legTypeId).toBeUndefined();
    expect(r.c().table?.bars?.filter((b) => b.typeId)).toHaveLength(1);
  });
});
