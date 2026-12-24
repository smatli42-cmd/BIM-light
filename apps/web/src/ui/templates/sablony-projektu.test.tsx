// Šablony projektu: dvojklik na Uložit, přejmenování odchodem z pole (revize 2026-12-24 RN-71).
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { beforeEach, expect, it, vi } from 'vitest';
import { Session } from '../../session/session.ts';
import { byId, El, fire, installDom } from '../../testing/tiny-dom.ts';

installDom();
const noop = () => undefined;
Object.assign(globalThis, { window: { addEventListener: noop, removeEventListener: noop } });
const { browserTemplates } = await import('../../platform/template-platform.ts');
const { SaveTemplateDialog } = await import('./SaveTemplateDialog.tsx');
const { TemplatesDialog } = await import('./TemplatesDialog.tsx');

type Saved = Awaited<ReturnType<typeof browserTemplates.save>>;
const row = {
  id: 't1',
  name: 'Kancelář',
  description: 'popis',
  version: 1,
  savedAt: '2026-12-24T10:00:00Z',
};
const settle = () => act(() => new Promise<void>((r) => setTimeout(r, 40)));
let saves: string[] = [];
let fail = false;

beforeEach(() => {
  saves = [];
  fail = false;
  vi.spyOn(browserTemplates, 'list').mockResolvedValue([row] as never);
  vi.spyOn(browserTemplates, 'save').mockImplementation(async (project, o) => {
    saves.push(o.name);
    await new Promise((r) => setTimeout(r, 10));
    if (fail) throw new Error('plné úložiště');
    return { ...row, name: o.name, project } as unknown as Saved;
  });
});

function dialog(s = new Session()) {
  const root = new El('div');
  const closed = vi.fn();
  act(() => render(<SaveTemplateDialog s={s} onClose={closed} />, root as never));
  return { root, closed };
}

it('navrh-sablony-pohledy 4.2 (revize 2026-12-24 RN-71): dvojklik na Uložit šablonu ji uloží jednou', async () => {
  const { root, closed } = dialog();
  await settle();
  const b = byId(root, 'template-save');
  act(() => fire(b, 'click'));
  act(() => fire(b, 'click'));
  await settle();
  expect(saves).toHaveLength(1);
  expect(closed).toHaveBeenCalledTimes(1);
});

it('navrh-sablony-pohledy 4.2 (revize 2026-12-24 RN-71): po chybě ukládání jde Uložit šablonu zkusit znovu', async () => {
  const { root, closed } = dialog();
  await settle();
  fail = true;
  act(() => fire(byId(root, 'template-save'), 'click'));
  await settle();
  expect(closed).not.toHaveBeenCalled();
  fail = false;
  act(() => fire(byId(root, 'template-save'), 'click'));
  await settle();
  expect([saves.length, closed.mock.calls.length]).toEqual([2, 1]);
});

it('navrh-sablony-pohledy 4.2 (revize 2026-12-24 RN-71): název napsaný před načtením seznamu šablon zůstane', async () => {
  const s = new Session();
  Object.assign(s.model.project, { templateRef: { id: 't1' } });
  const { root } = dialog(s);
  const f = byId(root, 'template-name');
  f.value = 'Dům B';
  act(() => fire(f, 'input'));
  await settle();
  expect(byId(root, 'template-replace').value).toBe('t1');
  expect(byId(root, 'template-name').value).toBe('Dům B');
});

it('navrh-sablony-pohledy 4.2 (revize 2026-12-24 RN-71): nový název šablony se po odchodu z pole zapíše, po Esc ne', async () => {
  const rename = vi.spyOn(browserTemplates, 'rename').mockResolvedValue(undefined as never);
  const root = new El('div');
  act(() => render(<TemplatesDialog s={new Session()} onClose={noop} />, root as never));
  await settle();
  const open = () => {
    act(() => fire(byId(root, 'template-rename'), 'click'));
    const f = byId(root, 'template-rename-input');
    return Object.assign(f, { blur: () => fire(f, 'blur') });
  };
  const a = open();
  a.value = 'Nový název';
  act(() => fire(a, 'blur'));
  await settle();
  expect(rename.mock.calls).toEqual([['t1', 'Nový název']]);
  const b = open();
  b.value = 'Omyl';
  act(() => fire(b, 'keydown', { key: 'Escape' }));
  await settle();
  expect(rename).toHaveBeenCalledTimes(1);
});
