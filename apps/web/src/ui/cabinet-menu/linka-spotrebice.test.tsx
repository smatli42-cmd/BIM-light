// Trouba a myčka v lince v panelu (docs/navrh-linka-spotrebice.md 4): klik vloží a přestaví skříňku jedním krokem Zpět,
// hlášky mají tlačítko opravy. S vypnutým přepínačem panel vkládá jako dřív.
import type { Id } from '@bim-light/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { refusalOf } from '../../session/appliance-fit.ts';
import { setAssemblyPick } from '../../session/assembly-editor.ts';
import { asmRig } from '../../testing/asm-rig.tsx';
import { byId, installDom, must, type El } from '../../testing/tiny-dom.ts';

const on = vi.hoisted(() => ({ linka: true }));
vi.mock('../../flags.ts', async (load) => {
  const real = await load<typeof import('../../flags.ts')>();
  return { ...real, flag: (n: string) => (n === 'linka-spotrebice' ? on.linka : real.flag(n)) };
});
installDom();
const { AssemblyMenu } = await import('./assembly/AssemblyMenu.tsx');
const N = 'navrh-linka-spotrebice 4';

const steps = (r: Rig, run: () => void) => {
  const was = r.s.editor.mark().seq;
  run();
  return r.s.editor.mark().seq - was;
};
type Rig = ReturnType<typeof asmRig>;
/** Akce je jediný krok Zpět: po něm je model jako před ní. */
const oneStep = (r: Rig, run: () => void) => {
  const was = r.s.model;
  run();
  expect(r.s.model).not.toBe(was);
  r.s.undo();
  expect(r.s.model).toBe(was);
  r.s.redo();
};
/** Vestavby s vybranou skříňkou `i`. */
function open(i: number) {
  const r = asmRig(AssemblyMenu);
  const id = r.lower[i] as Id;
  setAssemblyPick(r.s, r.id, id);
  r.show('nic', 'pridat', 'vestavby');
  setAssemblyPick(r.s, r.id, id);
  r.draw();
  return { r, id, c: () => must(r.s.model.cabinets[id]) };
}
const gens = (c: { boards: readonly { gen?: string }[] }) => c.boards.map((b) => b.gen);
const textOf = (n: El): string => n.data + n.childNodes.map(textOf).join('');
const fixes = (r: Rig) => r.ids().filter((t) => t.startsWith('appliance-fix-'));
const slots = (r: Rig) => Object.values(r.s.model.items).filter((x) => x.mount?.kind === 'slot');

describe(`${N}: panel linky`, () => {
  beforeEach(() => {
    on.linka = true;
  });

  it(`${N}.1: Trouba přestaví vybranou skříňku jedním krokem Zpět`, () => {
    const { r, c } = open(0);
    const before = r.s.model;
    expect(steps(r, () => r.click('cm-fn-trouba'))).toBe(1);
    expect(gens(c())).not.toContain('back');
    expect(c().corpus?.top).toBe('rails');
    r.s.undo();
    expect(r.s.model.cabinets).toEqual(before.cabinets);
  });

  it(`${N}.4: myčka do skříňky 800 nic nepřestaví, Nastavit 600 ji zúží a myčku vloží jedním krokem`, () => {
    const { r, id, c } = open(0);
    r.s.run('assembly.setSize', { assemblyId: r.id, memberId: id, width: 800 });
    r.draw();
    expect(steps(r, () => r.click('cm-fn-mycka'))).toBe(0);
    expect(fixes(r)).toEqual(['appliance-fix-refused']);
    expect(refusalOf(r.s, id)?.message).toBe('Myčka potřebuje šířku 600, skříňka má 800');
    oneStep(r, () => r.click('appliance-fix-refused'));
    expect(c().corpus).toMatchObject({ width: 600, bay: { clearance: 5 } });
    expect(slots(r)).toHaveLength(1);
  });

  it(`${N}.8: prázdné místo nabídne Vrátit skříňku`, () => {
    const { r, c } = open(0);
    r.click('cm-fn-mycka');
    oneStep(r, () => r.click(must(r.ids().find((t) => t.startsWith('appliance-drop-')))));
    r.draw();
    expect(gens(c())).toEqual(['plinth']);
    oneStep(r, () => r.click('appliance-fix-empty'));
    expect(c().corpus?.bay).toBeUndefined();
    expect(gens(c())).toContain('back');
    expect(fixes(r)).toEqual([]);
  });

  it('připomínka koordinátora 27. 12. 2026 / 2: hláška s opravou je vidět na obou kartách bez Vestaveb, bez výběru věta s odkazem', () => {
    const { r, id } = open(0);
    r.click('cm-fn-trouba');
    r.s.run('assembly.setSize', { assemblyId: r.id, depth: 560 });
    const text = () => textOf(byId(r.root, 'assembly-menu'));
    for (const tab of ['pridat', 'nastavit'] as const) {
      r.show('nic', tab);
      setAssemblyPick(r.s, r.id, id);
      r.draw();
      expect(text()).toContain('Prohloubit linku na 578');
    }
    setAssemblyPick(r.s, r.id, null);
    r.show('nic', 'nastavit');
    r.draw();
    expect(fixes(r)).toEqual([]);
    const link = must(r.ids().find((t) => t.startsWith('asm-fix-pick-')));
    r.click(link);
    r.draw();
    oneStep(r, () => r.click(must(fixes(r)[0])));
    r.draw();
    expect(text()).not.toContain('Prohloubit linku');
  });

  it('připomínka koordinátora 27. 12. 2026 / 3: v záhlaví je Myčka, prázdné místo Místo pro myčku', () => {
    const { r } = open(0);
    const title = () => textOf(byId(r.root, 'cm-title'));
    r.click('cm-fn-mycka');
    r.draw();
    expect(title()).toBe('Myčka');
    r.click(must(r.ids().find((t) => t.startsWith('appliance-drop-'))));
    r.draw();
    expect(title()).toBe('Místo pro myčku');
  });

  it('vypnutý přepínač: trouba jde do přihrádky jako dřív, skříňka zůstane', () => {
    on.linka = false;
    const { r, c } = open(0);
    r.click('cm-fn-trouba');
    expect(slots(r)).toHaveLength(1);
    expect(gens(c())).toContain('back');
    expect(fixes(r)).toEqual([]);
  });
});
