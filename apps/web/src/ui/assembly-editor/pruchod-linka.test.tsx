// Průchod nábytkem myší (27. 12. 2026), kuchyňská linka: co v editoru sestavy chybělo nebo nedělalo, co slibuje.
import { assemblyView, type Id } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { expect, it } from 'vitest';
import { setAssemblyPick, toggleAssemblyPick } from '../../session/assembly-editor.ts';
import { asmToolOf } from '../../session/assembly-tool.ts';
import { asmRig } from '../../testing/asm-rig.tsx';
import { byId, El, installDom, must } from '../../testing/tiny-dom.ts';

installDom();
const keys: ((e: unknown) => void)[] = [];
Object.assign(globalThis, {
  window: {
    addEventListener: (_: string, f: (e: unknown) => void) => void keys.push(f),
    removeEventListener: (_: string, f: (e: unknown) => void) => void keys.splice(keys.indexOf(f), 1),
  },
});
const { AssemblyMenu } = await import('../cabinet-menu/assembly/AssemblyMenu.tsx');
const { dropPicked } = await import('../cabinet-menu/assembly/Head.tsx');
const { SpanWarnings } = await import('../cabinet-editor/FittingProps.tsx');
const { attachEditorKeys } = await import('../cabinet-editor/editor-keys.ts');
const { searchAsm } = await import('../cabinet-menu/assembly/AddTab.tsx');
const { applianceParts } = await import('./appliance-pics.tsx');
const { isBackdrop } = await import('./assembly-pics.tsx');
const { cutOf } = await import('./AssemblyStage.tsx');
const { useAssemblyKeys } = await import('./assembly-keys.ts');
const P = 'průchod nábytkem 2';
const rig = () => asmRig(AssemblyMenu);
const slots = (r: ReturnType<typeof rig>) =>
  Object.values(r.s.model.items).flatMap((it) => (it.mount?.kind === 'slot' ? [it.mount.cabinetId] : []));

it(`${P}: krycí záda jsou v čele za skříňkami, krycí deska a sokl před nimi`, () => {
  const r = rig();
  const add = (kind: string) => {
    const out = r.s.run('assembly.addSharedPart', { assemblyId: r.id, kind });
    const v = assemblyView(r.s.model, r.a());
    return isBackdrop(v, must(v.pieces.find((q) => out.ok && q.id === out.created[0])));
  };
  expect([add('backCover'), add('plinth')]).toEqual([true, false]);
});

it(`${P}: řez s vybraným společným dílem vede dál kusem ze štítku, ne spárou mezi skříňkami`, () => {
  const r = rig();
  const out = r.s.run('assembly.addSharedPart', { assemblyId: r.id, kind: 'backCover' });
  const v = assemblyView(r.s.model, r.a());
  expect(cutOf(v, out.ok ? (out.created[0] as Id) : null)).toBe(cutOf(v, null));
});

it(`${P}: trouba v přihrádce je v čele sestavy vidět, myčka za dvířky ne`, () => {
  const r = rig();
  const [, b, c] = r.lower as [Id, Id, Id];
  const place = (template: string, cabinetId: Id) =>
    expect(r.s.run('item.place', { template, mount: { kind: 'slot', cabinetId, path: [1] } }).ok).toBe(true);
  place('oven', b);
  place('dishwasher', c);
  const parts = applianceParts(r.s.model, r.a());
  const [shown, hidden] = [parts.filter((q) => !q.covered), parts.filter((q) => q.covered)];
  const x = must(r.s.model.cabinets[b]).position.x;
  expect(shown.length).toBeGreaterThan(0);
  expect(hidden.length).toBeGreaterThan(0);
  for (const q of shown) {
    expect(q.box.x0).toBeGreaterThanOrEqual(x - 1);
    expect(q.box.x1).toBeLessThanOrEqual(x + 601);
  }
});

it(`${P}: další spotřebič se po prvním vloží klikem do jiné skříňky, místo hlášky „už je spotřebič“`, () => {
  const r = rig();
  const [a, b] = r.lower as [Id, Id];
  r.show('kus', 'pridat', 'vestavby');
  r.click('cm-fn-trouba');
  expect(slots(r)).toEqual([a]);
  r.click('cm-fn-mikro');
  expect(asmToolOf(r.id)?.kind).toBe('slot');
  setAssemblyPick(r.s, r.id, b);
  expect(slots(r).sort()).toEqual([a, b].sort());
});

it(`${P}: Delete smaže vybraný kus i společný díl jedním krokem, Zpět je vrátí`, () => {
  const r = rig();
  const Keys = () => (useAssemblyKeys(r.s, r.s.active, r.id), null);
  act(() => render(<Keys />, new El('div') as never));
  const press = () => [...keys].forEach((f) => f({ key: 'Delete', preventDefault: () => undefined }));
  const back = r.s.run('assembly.addSharedPart', { assemblyId: r.id, kind: 'backCover' });
  for (const id of [r.lower[1] as Id, (back.ok && back.created[0]) as Id]) {
    setAssemblyPick(r.s, r.id, id);
    press();
    expect(r.s.model.cabinets[id]).toBeUndefined();
    r.s.undo();
    expect(r.s.model.cabinets[id]).toBeDefined();
  }
});

it(`${P}: hledání „obklad“ v lince najde krycí záda`, () => {
  expect(searchAsm('obklad').map((f) => f.id)).toContain('sZada');
});

it(`${P}: Delete na výběru z více skříněk smaže všechny jedním krokem`, () => {
  const r = rig();
  const [, b, c] = r.lower as [Id, Id, Id];
  setAssemblyPick(r.s, r.id, b);
  toggleAssemblyPick(r.s, r.id, c);
  dropPicked({ s: r.s, a: r.a() });
  expect([b, c].map((x) => !!r.s.model.cabinets[x])).toEqual([false, false]);
  r.s.undo();
  expect([b, c].map((x) => !!r.s.model.cabinets[x])).toEqual([true, true]);
});

it(`${P}: editor skříňky řekne, že se trouba do přihrádky nevejde`, () => {
  const r = rig();
  const cabinetId = r.lower[1] as Id;
  r.s.run('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId, path: [1] } });
  const box = new El('div');
  act(() => render(<SpanWarnings s={r.s} c={must(r.s.model.cabinets[cabinetId])} />, box as never));
  const text = (n: El): string => n.data + n.childNodes.map(text).join(' ');
  expect(text(byId(box, 'span-warnings'))).toMatch(/nik/);
});

it(`${P}: Ctrl+A v editoru skříňky neoznačí text celé stránky`, () => {
  const r = rig();
  keys.length = 0;
  const off = attachEditorKeys(
    { closest: () => ({}) } as unknown as HTMLCanvasElement,
    r.s,
    r.lower[0] as Id,
  );
  let stopped = false;
  for (const f of keys) f({ key: 'a', ctrlKey: true, target: null, preventDefault: () => (stopped = true) });
  expect(stopped).toBe(true);
  off();
});
