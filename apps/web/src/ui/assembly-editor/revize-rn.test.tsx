// Editor sestavy: prázdné číslo kóty, různé výšky soklu, výběr po vyjmutí kusu, rozepsaný název.
import {
  buildSample,
  findSample,
  plinthMembers,
  sequentialIds,
  sharedParts,
  sharedTempDims,
  type Id,
  type Sample,
} from '@bim-light/core';
import { render, type ComponentChild } from 'preact';
import { act } from 'preact/test-utils';
import { expect, it } from 'vitest';
import { assemblyPicks, boxAssemblyPick, setAssemblyPick } from '../../session/assembly-editor.ts';
import { openAsmPage } from '../../session/assembly-menu.ts';
import { Session } from '../../session/session.ts';
import { byId, El, fire, ids, installDom, must } from '../../testing/tiny-dom.ts';

installDom();
const { AssemblyMenu } = await import('../../ui/cabinet-menu/assembly/AssemblyMenu.tsx');
const { AssemblyPlinth } = await import('../../ui/assembly-editor/AssemblyPlinth.tsx');
const { TempDimValues } = await import('../../ui/assembly-editor/shared-temp-dims.tsx');

function app() {
  const s = new Session(buildSample(findSample('editor-sestavy') as Sample, sequentialIds()));
  const aId = Object.keys(s.model.furnitureAssemblies)[0] as Id;
  const a = () => must(s.model.furnitureAssemblies[aId]);
  const root = new El('div');
  const draw = (v: ComponentChild) => act(() => render(v, root as never));
  return { s, aId, a, root, draw };
}

it('STAV-nabytek (revize 2026-12-24): prázdné pole dočasné kóty společného dílu díl neposune', () => {
  const { s, a, root, draw } = app();
  const part = must(
    sharedParts(s.model, a().id).find((c) => sharedTempDims(s.model, c.id).some((d) => d.value > 0)),
  );
  const dims = sharedTempDims(s.model, part.id);
  const d = must(dims.find((x) => x.value > 0));
  const before = s.model.cabinets[part.id];
  const box = { x0: 0, y0: 0, z0: 0, x1: 1, y1: 1, z1: 1 };
  draw(<TempDimValues s={s} id={part.id} dims={dims} at={{ k: 1, x: 0, y: 0 }} box={box} scale={1} />);
  act(() => fire(byId(root, `asm-tdim-${d.key}`), 'click'));
  const input = byId(root, `asm-tdim-in-${d.key}`);
  input.value = '';
  act(() => fire(input, 'keydown', { key: 'Enter' }));
  expect(s.model.cabinets[part.id]).toBe(before);
});

it('pravidla-interakce / Výběr: Shift a modré číslo v editoru sestavy – vybere se kus pod ním, číslo se neotevře', () => {
  const { s, a, root, draw } = app();
  const part = must(sharedParts(s.model, a().id).find((c) => sharedTempDims(s.model, c.id).length));
  const dims = sharedTempDims(s.model, part.id);
  const key = must(dims[0]).key;
  const box = { x0: 0, y0: 0, z0: 0, x1: 1, y1: 1, z1: 1 };
  let under = true;
  const show = () =>
    draw(
      <TempDimValues
        s={s}
        id={part.id}
        dims={dims}
        at={{ k: 1, x: 0, y: 0 }}
        box={box}
        scale={1}
        pieceUnder={() => under}
      />,
    );
  show();
  const press = (keys: Record<string, unknown>) => {
    let stopped = false;
    const number = byId(root, `asm-tdim-${key}`);
    const frame = number.parentNode as unknown as El;
    act(() => fire(frame, 'pointerdown', { ...keys, stopPropagation: () => (stopped = true) }));
    act(() => fire(number, 'click', keys));
    return stopped;
  };
  const open = () => ids(root).includes(`asm-tdim-in-${key}`);
  // Stisk projde kresbě pod číslem, ta kus přidá do výběru (useStageBox).
  expect([press({ shiftKey: true }), open()]).toEqual([false, false]);
  expect([press({ ctrlKey: true }), open()]).toEqual([false, false]);
  under = false;
  expect([press({ shiftKey: true }), open()]).toEqual([true, true]);
});

it('STAV-nabytek (revize 2026-12-24): výška soklu první skříňky jde zadat všem kusům, i když ji pole už ukazuje', () => {
  const { s, a, root, draw } = app();
  const [first, second] = plinthMembers(s.model, a());
  const h = must(must(first).corpus).plinth;
  expect(s.run('cabinet.setCorpus', { cabinetId: must(second).id, plinth: h + 40 }).ok).toBe(true);
  expect(must(must(plinthMembers(s.model, a())[1]).corpus).plinth).toBe(h + 40);
  draw(<AssemblyPlinth s={s} a={a()} />);
  const f = byId(root, 'asm-plinth-height');
  // RN-47: různé výšky pole neukáže jako jedno číslo.
  expect([f.value, f.getAttribute('placeholder')]).toEqual(['', 'různé']);
  f.value = String(h);
  act(() => fire(f, 'keydown', { key: 'Enter' }));
  expect(new Set(plinthMembers(s.model, a()).map((c) => must(c.corpus).plinth))).toEqual(new Set([h]));
  draw(<AssemblyPlinth s={s} a={a()} />);
  const same = byId(root, 'asm-plinth-height');
  expect(same.value).toBe(String(h));
});

it('STAV-nabytek (revize 2026-12-24): kus vyjmutý ze sestavy křížkem zmizí z výběru editoru', () => {
  const { s, aId, a, root, draw } = app();
  const [x, y] = a().memberIds as [Id, Id];
  boxAssemblyPick(s, aId, [x, y], 'replace');
  openAsmPage(s, a(), 'kusy', 'pridat');
  draw(<AssemblyMenu s={s} a={a()} />);
  const find = (n: El): El[] => [
    ...(/^asm-row-.*-x$/.test(n.getAttribute('data-testid') ?? '') ? [n] : []),
    ...n.childNodes.flatMap(find),
  ];
  act(() => fire(must(find(root)[0]), 'click'));
  const left = a().memberIds;
  expect(left.length).toBeGreaterThan(0);
  expect(assemblyPicks(aId).filter((id) => s.model.cabinets[id] && !left.includes(id))).toEqual([]);
  setAssemblyPick(s, aId, null);
});

it('STAV-nabytek (revize 2026-12-24): rozepsaný název sestavy se po odchodu z pole zapíše', () => {
  const { s, a, root, draw } = app();
  openAsmPage(s, a(), 'poloha', 'nastavit');
  draw(<AssemblyMenu s={s} a={a()} />);
  const f = byId(root, 'asm-name');
  f.value = 'Kuchyň sever';
  act(() => fire(f, 'blur'));
  expect(a().name).toBe('Kuchyň sever');
});
