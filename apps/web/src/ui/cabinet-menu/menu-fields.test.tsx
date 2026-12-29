// Menu nábytku pole po poli (kontrola editorů 2026-12-29): číslo se buď zapíše jedním krokem Zpět, nebo se odmítne
// s důvodem; opuštěné pole nic nezmění a hláška neukáže technickou cestu.
import { buildSample, findSample, sequentialIds, type Model } from '@bim-light/core';
import { render, type ComponentChild } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import { setAssemblyPick } from '../../session/assembly-editor.ts';
import { openAsmPage } from '../../session/assembly-menu.ts';
import { pickBoard } from '../../session/cabinet-board.ts';
import { openMenuPage } from '../../session/cabinet-menu.ts';
import { Session } from '../../session/session.ts';
import { installPanelDom } from '../../testing/panel.tsx';
import { El, fire } from '../../testing/tiny-dom.ts';
import { onNumberRefused } from '../kit/typed-number.ts';

installPanelDom();
Object.assign(document, { querySelector: () => null, querySelectorAll: () => [] });
Object.assign(El.prototype, { closest: () => null, scrollIntoView: () => undefined, blur: () => undefined });
const { MenuPanel } = await import('./MenuPanel.tsx');
const { AssemblyMenu } = await import('./assembly/AssemblyMenu.tsx');

const P = 'pravidla-interakce / kontrola editorů';
const TRIED = ['7', '-5', 'abc', '', '99999'];

interface Scene {
  readonly name: string;
  readonly open: (s: Session) => void;
  readonly view: (s: Session) => ComponentChild;
}

const must = <T,>(x: T | undefined): T => {
  if (x === undefined) throw new Error('v ukázce chybí');
  return x;
};
const idOf = (n: El) => n.getAttribute('data-testid') ?? '';
function numbers(root: El): El[] {
  const here = root.localName === 'input' && idOf(root) && !root.getAttribute('type') ? [root] : [];
  return [...here, ...root.childNodes.flatMap(numbers)];
}

/** Všechna čísla otevřeného panelu: co se stalo špatně („pole hodnota: důvod“). */
function walk(model: Model, scene: Scene): { fields: number; wrong: string[] } {
  const wrong: string[] = [];
  const s = new Session(model);
  const said: string[] = [];
  onNumberRefused((t) => said.push(t));
  const toast = s.toast.bind(s);
  s.toast = (t, ...rest) => (said.push(t), toast(t, ...rest));
  const root = new El('div');
  const show = () => act(() => render(scene.view(s), root as never));
  act(() => scene.open(s));
  show();
  const field = (id: string) => numbers(root).find((n) => idOf(n) === id);
  const ids = numbers(root)
    .filter((n) => /^[-−\d\s,]+$/.test(n.value))
    .map(idOf);
  for (const id of ids)
    for (const v of TRIED) {
      const el = field(id);
      if (!el) continue;
      const [was, shown] = [s.model, el.value];
      said.length = 0;
      act(() => fire(el, 'blur'));
      if (s.model !== was) wrong.push(`${id}: nedotčené pole změnilo model`);
      el.value = v;
      for (const t of ['input', 'change']) act(() => fire(el, t));
      act(() => fire(el, 'blur'));
      show();
      const text = said.join(' ');
      if (/params\.|\w\[\d+\]|\w\.\w+ ›|[{}]|undefined|Hodnota:/.test(text))
        wrong.push(`${id} ${v}: „${text}“`);
      if (s.model !== was) {
        s.undo();
        if (s.model !== was) wrong.push(`${id} ${v}: jedno Zpět nestačí`);
      } else if (!text && v !== shown) wrong.push(`${id} ${v}: beze slova nic`);
      show();
    }
  act(() => render(null, root as never));
  return { fields: ids.length, wrong };
}

function cabinetScenes(m: Model): Scene[] {
  const c = must(Object.values(m.cabinets)[0]);
  const at = (s: Session) => must(s.model.cabinets[c.id]);
  const picks = [null, ...c.boards.map((b) => b.id), ...(c.fittings ?? []).map((f) => `fit:${f.id}`)];
  return picks.map((pick) => ({
    name: pick ?? 'celek',
    open: (s) => {
      pickBoard(s, c.id, null);
      if (pick) pickBoard(s, c.id, pick);
      openMenuPage(s, at(s), null, 'nastavit');
    },
    view: (s) => <MenuPanel s={s} c={at(s)} />,
  }));
}

function assemblyScenes(m: Model): Scene[] {
  return Object.values(m.furnitureAssemblies).flatMap((a) => {
    const at = (s: Session) => must(s.model.furnitureAssemblies[a.id]);
    const shared = Object.values(m.cabinets).filter((c) => c.shared?.assemblyId === a.id);
    return [null, must(a.memberIds[0]), ...shared.map((c) => c.id)].map((pick) => ({
      name: pick ?? 'celek',
      open: (s: Session) => {
        setAssemblyPick(s, a.id, pick);
        openAsmPage(s, at(s), null, 'nastavit');
      },
      view: (s: Session) => <AssemblyMenu s={s} a={at(s)} />,
    }));
  });
}

describe(`${P}: menu nábytku pole po poli`, () => {
  it.each([
    ['menu-desky', cabinetScenes],
    ['atyp-grafika', cabinetScenes],
    ['posuvne-dvere', cabinetScenes],
    ['spolecne-dily', assemblyScenes],
  ] as const)(`${P}: ukázka %s`, (key, scenes) => {
    const model = buildSample(must(findSample(key)), sequentialIds());
    let fields = 0;
    const wrong = scenes(model).flatMap((scene) => {
      const r = walk(model, scene);
      fields += r.fields;
      return r.wrong.map((w) => `${scene.name} / ${w}`);
    });
    expect(fields).toBeGreaterThan(3);
    expect(wrong).toEqual([]);
  });
});
