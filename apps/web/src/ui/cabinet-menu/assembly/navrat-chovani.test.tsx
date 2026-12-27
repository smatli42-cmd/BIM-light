// Návrat chování editoru sestavy, které zmizelo se starým panelem a paletou (pokyn uživatele 2026-12-27): výběr víc kusů
// ze seznamu, společný díl hned přes celou sestavu, výřez desky s náhledem, přidání kusu z lišty a spoje po výběru desky.
import type { Id } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import { assemblyPick, assemblyPicks, setAssemblyPick } from '../../../session/assembly-editor.ts';
import { addingTo } from '../../../session/assembly-add.ts';
import { afterPick } from '../../../session/groups.ts';
import { asmMenuOf, closeAsmPage } from '../../../session/assembly-menu.ts';
import { cutoutClick, cutoutSpot } from '../../../session/assembly-cutout.ts';
import { asmToolHint, asmToolOf } from '../../../session/assembly-tool.ts';
import { asmRig } from '../../../testing/asm-rig.tsx';
import { byId, El, fire, ids, installDom, must } from '../../../testing/tiny-dom.ts';

installDom();
const { AssemblyMenu } = await import('./AssemblyMenu.tsx');
const { AsmAddTab } = await import('./AddTab.tsx');
const { AsmPalette } = await import('./AsmPalette.tsx');
const N = (n: number) => `pokyn uživatele 2026-12-27 / návrat chování ${n}`;
const rig = () => asmRig(AssemblyMenu);
type Rig = ReturnType<typeof rig>;

const rows = (r: Rig) => r.ids().filter((t) => t.startsWith('asm-row-') && !t.endsWith('-x'));
const checks = (r: Rig) => r.ids().filter((t) => t.startsWith('asm-check-'));
/** Klik na n-tý řádek nebo zaškrtávací pole; stejné skříňky mají stejné označení, proto pořadí. */
const nth = (r: Rig, what: 'asm-row-' | 'asm-check-', i: number, more: object = {}) => {
  const all = (n: El): El[] => [
    ...((n.getAttribute?.('data-testid') ?? '').startsWith(what) &&
    !n.getAttribute('data-testid')?.endsWith('-x')
      ? [n]
      : []),
    ...((n.childNodes ?? []) as El[]).flatMap(all),
  ];
  act(() => fire(must(all(r.root)[i]), 'click', { ...more }));
  r.draw();
};
const steps = (r: Rig, run: () => void) => {
  const was = r.s.editor.mark().seq;
  run();
  return r.s.editor.mark().seq - was;
};
/** Úzká paleta vedle panelu. */
const palette = (r: Rig) => {
  const root = new El('div');
  const draw = () => act(() => render(<AsmPalette s={r.s} a={r.a()} />, root as never));
  draw();
  return {
    ids: () => ids(root),
    click(testid: string) {
      act(() => fire(byId(root, testid), 'click'));
      draw();
      r.draw();
    },
  };
};

describe(N(1), () => {
  it(`${N(1)}: seznam kusů po kliku zůstane, Ctrl a Shift + klik přidají další kusy`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'kusy');
    const list = rows(r);
    nth(r, 'asm-row-', 0);
    expect(rows(r)).toEqual(list);
    nth(r, 'asm-row-', 1, { ctrlKey: true });
    nth(r, 'asm-row-', 2, { shiftKey: true });
    expect(rows(r)).toEqual(list);
    expect(assemblyPicks(r.id)).toHaveLength(3);
    nth(r, 'asm-row-', 1, { ctrlKey: true });
    expect(assemblyPicks(r.id)).toHaveLength(2);
  });

  it(`${N(1)}: pod seznamem jsou hned pole vybraného kusu, při víc kusech co přes ně natáhnout`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'kusy');
    nth(r, 'asm-row-', 0);
    expect(r.ids()).toEqual(expect.arrayContaining(['asm-piece-width', 'asm-move-right']));
    nth(r, 'asm-check-', 1);
    expect(r.ids()).not.toContain('asm-piece-width');
    expect(r.ids()).toEqual(expect.arrayContaining(['cm-fn-sKryci', 'cm-fn-pracDeska']));
  });

  it(`${N(1)}: bez klávesy kusy vybírá zaškrtávací pole; Esc výběr zruší a seznam nechá`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'kusy');
    expect(checks(r)).toHaveLength(rows(r).length);
    [0, 1, 2].forEach((i) => nth(r, 'asm-check-', i));
    expect(assemblyPicks(r.id)).toHaveLength(3);
    nth(r, 'asm-check-', 1);
    expect(assemblyPicks(r.id)).toHaveLength(2);
    expect(closeAsmPage(r.s, r.a())).toBe(false);
    setAssemblyPick(r.s, r.id, null);
    r.draw();
    expect(asmMenuOf(r.s, r.a()).page).toBe('kusy');
    expect(closeAsmPage(r.s, r.a())).toBe(true);
  });

  it(`${N(1)}: v širokém panelu je seznam hned a po prvním výběru taky zůstane`, () => {
    const r = asmRig(({ s, a }) => <AsmAddTab x={{ s, a, wide: true }} />);
    r.show('nic', 'pridat');
    [0, 1, 2].forEach((i) => nth(r, 'asm-check-', i));
    expect(assemblyPicks(r.id)).toHaveLength(3);
    expect(checks(r).length).toBeGreaterThan(3);
  });

  it(`${N(1)}: seznam společných dílů po kliku zůstane a pod ním jsou pole dílu`, () => {
    const r = rig();
    r.pick('sokl');
    r.show('nic', 'pridat', 'spolecne');
    const list = rows(r);
    expect(list.length).toBeGreaterThan(0);
    nth(r, 'asm-row-', 0);
    expect(rows(r)).toEqual(list);
    expect(r.ids()).toContain('shared-from');
  });
});

describe(N(2), () => {
  const shared = (r: Rig) => r.s.model.cabinets[assemblyPick(r.id) ?? '']?.shared;

  it(`${N(2)}: společný díl bez výběru jde hned přes celou sestavu, jedním krokem Zpět, a je vybraný`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'spolecne');
    expect(steps(r, () => r.click('cm-fn-sKryci'))).toBe(1);
    expect(asmToolOf(r.id)).toBeNull();
    expect(shared(r)).toMatchObject({ kind: 'topCover' });
    expect(shared(r)?.from).toBeUndefined();
  });

  it(`${N(2)}: s vybranými kusy jde přes ně`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'kusy');
    const [, b, c] = r.lower as [Id, Id, Id];
    setAssemblyPick(r.s, r.id, b);
    r.draw();
    nth(r, 'asm-check-', 2);
    expect(steps(r, () => r.click('cm-fn-sSokl'))).toBe(1);
    expect(shared(r)).toMatchObject({ kind: 'plinth', from: b, to: c });
  });

  it(`${N(2)}: rozsah Od kusu do kusu je volba nad obrázky a platí pro jeden díl`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'spolecne');
    r.click('asm-span-range', 'cm-fn-sSokl');
    expect(asmToolHint(r.id)).toContain('první kus');
    const [, b, c] = r.lower as [Id, Id, Id];
    setAssemblyPick(r.s, r.id, b);
    expect(steps(r, () => setAssemblyPick(r.s, r.id, c))).toBe(1);
    expect(shared(r)).toMatchObject({ from: b, to: c });
    r.show('nic', 'pridat', 'spolecne');
    r.click('cm-fn-sLista');
    expect(asmToolOf(r.id)).toBeNull();
    expect(shared(r)).toMatchObject({ kind: 'strip' });
  });

  it(`${N(2)}: z rychlé lišty jsou druhy společných dílů na dva kliky`, () => {
    const r = rig();
    r.show('nic', 'nastavit');
    palette(r).click('cm-pal-spolecne');
    r.click('cm-fn-sZada');
    expect(shared(r)).toMatchObject({ kind: 'backCover' });
  });
});

describe(N(3), () => {
  /** Linka 2 400 mm, nástroj Výřez v ruce. */
  const tool = () => {
    const r = rig();
    r.show('deska', 'pridat');
    r.click('cm-fn-vyrez');
    return r;
  };
  const cuts = (r: Rig) => r.s.model.worktops[r.top]?.cutouts ?? [];

  it(`${N(3)}: náhled u kurzoru se přichytí k ose skříňky a hraně desky, klik dá výřez přesně tam`, () => {
    const r = tool();
    const spot = must(cutoutSpot(r.s, r.id, 'plan', { x: 908, y: 300 }, 20));
    expect(spot.label).toContain('osa skříňky');
    expect(Math.round(spot.at.x)).toBe(900);
    expect(must(spot.ring).length).toBeGreaterThanOrEqual(4);
    expect(steps(r, () => cutoutClick(r.s, r.id, 'plan', { x: 908, y: 300 }, 20))).toBe(1);
    expect(cuts(r)[0]).toMatchObject({ x: spot.params.x, y: spot.params.y });
    expect(asmToolOf(r.id)).toBeNull();
  });

  it(`${N(3)}: přichytí se i k jinému výřezu, bez dosahu (Alt) zůstane pod kurzorem`, () => {
    const r = tool();
    cutoutClick(r.s, r.id, 'plan', { x: 500, y: 300 });
    r.show('deska', 'pridat');
    r.click('cm-fn-vyrez');
    const free = must(cutoutSpot(r.s, r.id, 'plan', { x: 1408, y: 306 }, 0));
    expect(free).toMatchObject({ at: { x: 1408, y: 306 }, label: null });
    expect(must(cutoutSpot(r.s, r.id, 'plan', { x: 1408, y: 306 }, 9)).label).toContain('výřezu');
  });

  it(`${N(3)}: mimo desku náhled není, klik nic nepoloží, řekne proč a nástroj zůstane`, () => {
    const r = tool();
    expect(must(cutoutSpot(r.s, r.id, 'plan', { x: 900, y: 2000 }, 20)).ring).toBeNull();
    expect(steps(r, () => cutoutClick(r.s, r.id, 'plan', { x: 900, y: 2000 }, 20))).toBe(0);
    expect(r.s.toasts.at(-1)?.text).toContain('Výřez musí ležet v desce');
    expect(asmToolOf(r.id)?.kind).toBe('cutout');
  });

  it(`${N(3)}: přichycení, které by výřez dalo na hranu, neplatí a výřez zůstane pod kurzorem`, () => {
    const r = tool();
    const spot = must(cutoutSpot(r.s, r.id, 'plan', { x: 2100, y: 300 }, 220));
    expect(spot.ring).not.toBeNull();
  });

  it(`${N(3)}: v čele se přichytí jen po délce, hloubka zůstane uprostřed desky`, () => {
    const r = tool();
    const far = must(cutoutSpot(r.s, r.id, 'front', { x: 908, y: 500 }, 0));
    const near = must(cutoutSpot(r.s, r.id, 'front', { x: 908, y: 500 }, 150));
    expect(near.params.y).toBe(far.params.y);
    expect(near.label).not.toContain('·');
    expect(Math.round(near.at.x)).toBe(900);
  });

  it(`${N(3)}: v čele je náhled v tloušťce desky a klik ho dá doprostřed hloubky`, () => {
    const r = tool();
    const spot = must(cutoutSpot(r.s, r.id, 'front', { x: 900, y: 500 }, 0));
    const zs = must(spot.ring).map((q) => q.y);
    expect(Math.max(...zs) - Math.min(...zs)).toBe(r.s.model.worktops[r.top]?.thickness);
  });
});

describe(N(4), () => {
  it(`${N(4)}: Skříň z půdorysu je v rychlé liště; klik na volnou skříň v půdorysu ji přidá jedním krokem`, () => {
    const r = rig();
    const at = { storeyId: r.a().storeyId, point: { x: 6000, y: 0 }, width: 600, height: 800, depth: 560 };
    const free = r.s.run('cabinet.create', at);
    const id = (free.ok ? free.created[0] : '') as Id;
    const pal = palette(r);
    pal.click('cm-pal-existS');
    expect(addingTo(r.s)).toBe(r.id);
    expect(r.ids()).toEqual(expect.arrayContaining(['cm-tool', 'asm-join-pick']));
    const before = r.s.selection.ids();
    r.s.selection.only('cabinetIds', [id]);
    expect(steps(r, () => afterPick(r.s, before, false))).toBe(1);
    expect(r.a().memberIds).toContain(id);
    expect(addingTo(r.s)).toBe(r.id);
    pal.click('cm-pal-existS');
    expect(addingTo(r.s)).toBeNull();
  });
});

describe('fronta-nalezu-2 A5c-2', () => {
  it('fronta-nalezu-2 A5c-2: kus z jiného podlaží se nepřidá a uživatel dostane hlášku', () => {
    const r = rig();
    const up = r.s.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const at = {
      storeyId: up.ok ? up.created[0] : '',
      point: { x: 6000, y: 0 },
      width: 600,
      height: 800,
      depth: 560,
    };
    const made = r.s.run('cabinet.create', at);
    const id = (made.ok ? made.created[0] : '') as Id;
    palette(r).click('cm-pal-existS');
    const before = r.s.selection.ids();
    r.s.selection.only('cabinetIds', [id]);
    expect(steps(r, () => afterPick(r.s, before, false))).toBe(0);
    expect(JSON.stringify(r.s.toasts)).toMatch(/na jednom podlaží/);
    expect(addingTo(r.s)).toBe(r.id);
  });
});

describe(N(7), () => {
  it(`${N(7)}: deska linky do L má spoje v rohu hned po výběru, bez stránky Spoje`, () => {
    const r = rig();
    r.show('deska', 'nastavit');
    expect(r.ids().some((t) => t.startsWith('top-junction-'))).toBe(false);
    const depth = r.s.model.cabinets[r.lower[0] as Id]?.corpus?.depth ?? 0;
    const side = [0, -600].flatMap((y) => {
      const at = { storeyId: r.a().storeyId, point: { x: 2400 - depth, y }, angle: -90 };
      const c = r.s.run('cabinet.createFromTemplate', { ...at, template: 'kitchen-base', width: 600 });
      return c.ok ? c.created : [];
    });
    r.s.run('assembly.addMember', { assemblyId: r.id, memberIds: side });
    const low = [...r.lower, ...side];
    const made = r.s.run('worktop.update', { worktopId: r.top, cabinetIds: low });
    expect(made).toMatchObject({ ok: true });
    r.show('deska', 'nastavit');
    const miter = must(r.ids().find((t) => t.startsWith('top-junction-') && t.endsWith('-miter')));
    expect(steps(r, () => r.click(miter))).toBe(1);
    expect(r.s.model.worktops[r.top]?.junctions?.[0]?.kind).toBe('miter');
  });
});
