// Vykreslený levý panel sestavy pro testy: kuchyňská linka 2 400 mm s pracovní deskou, soklem a varnou deskou; stav
// panelu = vybraná věc, záložka a stránka.
import { type FurnitureAssembly, type Id, type Item } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { setAssemblyPick } from '../session/assembly-editor.ts';
import { openAsmPage } from '../session/assembly-menu.ts';
import { pickSoft } from '../session/assembly-soft.ts';
import type { MenuTab } from '../session/cabinet-menu.ts';
import { Session } from '../session/session.ts';
import type { AssemblyMenu as Panel } from '../ui/cabinet-menu/assembly/AssemblyMenu.tsx';
import { byId, El, fire, ids } from './tiny-dom.ts';

export type AsmPicked = 'nic' | 'kus' | 'sokl' | 'sedak' | 'deska' | 'varna';

export function asmRig(AssemblyMenu: typeof Panel) {
  const s = new Session();
  const run = (name: string, p: object): Id[] => {
    const r = s.run(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created as Id[];
  };
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const made = run('assembly.createRow', { kind: 'kitchen', storeyId, point: { x: 0, y: 0 }, width: 2400 });
  const id = made[0] as Id;
  const top = made.at(-1) as Id;
  const a = () => s.model.furnitureAssemblies[id] as FurnitureAssembly;
  const root = new El('div');
  const draw = () => act(() => render(<AssemblyMenu s={s} a={a()} />, root as never));
  const part = (kind: string) => run('assembly.addSharedPart', { assemblyId: id, kind })[0] as Id;
  const hob = () => {
    const mount = { kind: 'face', side: 'top', host: { worktop: top, cabinet: made[1] }, u: 300, v: 280 };
    const [it] = run('item.place', { template: 'hob', mount });
    return s.model.items[it as Id] as Item;
  };
  const pick = (what: AsmPicked) => {
    setAssemblyPick(s, id, null);
    if (what === 'kus') setAssemblyPick(s, id, made[1] as Id);
    if (what === 'deska') setAssemblyPick(s, id, top);
    if (what === 'sokl') setAssemblyPick(s, id, part('plinth'));
    if (what === 'sedak') setAssemblyPick(s, id, part('seat'));
    if (what === 'varna') pickSoft(s, a(), hob());
  };
  return {
    ...{ s, id, a, top, made, root, draw, pick, hob },
    lower: made.slice(1, 5) as Id[],
    ids: () => ids(root),
    /** Vybere věc, otevře záložku a stránku a panel vykreslí. */
    show(what: AsmPicked, tab: MenuTab, page: string | null = null) {
      pick(what);
      openAsmPage(s, a(), page, tab);
      draw();
    },
    click(...testids: string[]) {
      for (const t of testids) {
        act(() => fire(byId(root, t), 'click'));
        draw();
      }
    },
    fill(testid: string, value: number) {
      const el = byId(root, testid);
      el.value = String(value);
      for (const k of ['input', 'change', 'blur']) act(() => fire(el, k));
      draw();
    },
  };
}
