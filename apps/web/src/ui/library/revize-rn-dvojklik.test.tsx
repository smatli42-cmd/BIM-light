// Okno Knihovna – dvojklik na Uložit a Importovat, smazaná vybraná kategorie (revize 2026-12-24 RN-68, RN-69).
import {
  AtypLibraryStore,
  buildSample,
  findSample,
  MemoryPlatform,
  sequentialIds,
  type Id,
  type Sample,
} from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { expect, it } from 'vitest';
import { libraryUi, setLibraryUi } from '../../session/library-state.ts';
import { Session } from '../../session/session.ts';
import { byId, El, fire, ids, installDom } from '../../testing/tiny-dom.ts';

installDom();
const noop = () => undefined;
Object.assign(globalThis, {
  window: { addEventListener: noop, removeEventListener: noop, confirm: () => true },
});
const lib = await import('../../session/atyp-library.ts');
const { SaveToLibraryDialog } = await import('../atyp-library/SaveToLibraryDialog.tsx');
const { LibraryLink } = await import('../atyp-library/LibraryLink.tsx');
const { ImportDialog } = await import('./furniture/ImportDialog.tsx');
const { SymbolsTab, shownSymbols } = await import('./SymbolsTab.tsx');

function cab(s: Session, name: string) {
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const r = s.run('cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 600,
    height: 800,
    depth: 500,
    name,
  });
  return (r.ok ? r.created[0] : '') as Id;
}
const store = () => new AtypLibraryStore(new MemoryPlatform(() => new Date('2026-12-24T10:00:00Z')));
const settle = () => new Promise((r) => setTimeout(r, 60));
const rows = () => [...lib.atypLibraryState().entries.values()].map((e) => `${e.name} v${e.version}`).sort();

it('STAV-nabytek (revize 2026-12-24): dvojklik na Uložit do knihovny uloží položku jednou', async () => {
  lib.useAtypLibraryStore(store());
  await lib.refreshAtypLibrary();
  const s = new Session();
  const id = cab(s, 'Spíž');
  const root = new El('div');
  act(() => render(<SaveToLibraryDialog s={s} id={id} suggest="Spíž" onClose={noop} />, root as never));
  const b = byId(root, 'save-lib-ok');
  act(() => fire(b, 'click'));
  act(() => fire(b, 'click'));
  await settle();
  expect(rows()).toEqual(['Spíž v1']);
});

it('STAV-nabytek (revize 2026-12-24): dvojklik na Uložit jako novou verzi zvedne verzi jednou', async () => {
  lib.useAtypLibraryStore(store());
  await lib.refreshAtypLibrary();
  const s = new Session();
  const id = cab(s, 'Spíž');
  await lib.saveToAtypLibrary(s, id, { name: 'Spíž' });
  s.run('cabinet.setCorpus', { cabinetId: id, width: 700 });
  const root = new El('div');
  act(() => render(<LibraryLink s={s} id={id} link={s.model.cabinets[id]?.library} />, root as never));
  const b = byId(root, 'atyp-link-save');
  act(() => fire(b, 'click'));
  act(() => fire(b, 'click'));
  await settle();
  expect(rows()).toEqual(['Spíž v2']);
});

it('STAV-nabytek (revize 2026-12-24): dvojklik na Importovat s Ponechat obě přidá položku jednou', async () => {
  const from = store();
  lib.useAtypLibraryStore(from);
  await lib.refreshAtypLibrary();
  const s = new Session();
  const id = cab(s, 'Spíž');
  await lib.saveToAtypLibrary(s, id, { name: 'Spíž' });
  const text = await from.exportText();
  const plan = await from.importPlan(text);
  const list = plan.rows.map((r) => ({ ...r, choice: 'both' as const }));
  const root = new El('div');
  act(() => render(<ImportDialog s={s} text={text} rows={list} onClose={noop} />, root as never));
  const b = byId(root, 'import-ok');
  act(() => fire(b, 'click'));
  act(() => fire(b, 'click'));
  await settle();
  expect(rows()).toEqual(['Spíž (2) v1', 'Spíž v1']);
});

it('STAV-znacky (revize 2026-12-24): po smazání vybrané kategorie karta ukáže značky oddílu', () => {
  const s = new Session(buildSample(findSample('znacky') as Sample, sequentialIds()));
  const r = s.run('symbolCategory.create', { name: 'Zkouška', kind: 'paper' });
  const cat = (r.ok ? r.created[0] : '') as Id;
  setLibraryUi(s, { open: true, tab: 'symbols', kind: 'paper', category: null });
  const all = shownSymbols(s, libraryUi(s)).length;
  expect(all).toBeGreaterThan(0);
  setLibraryUi(s, { category: cat });
  const root = new El('div');
  const draw = () => act(() => render(<SymbolsTab s={s} />, root as never));
  draw();
  act(() => fire(byId(root, `lib-cat-menu-${cat}`), 'click'));
  act(() => fire(byId(root, 'lib-cat-delete'), 'click'));
  expect(s.model.symbolCategories[cat]).toBeUndefined();
  draw();
  expect(ids(root).filter((x) => x.startsWith('lib-tile-') && !x.includes('menu')).length).toBe(all);
});
