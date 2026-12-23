// Knihovna: Esc u nové kategorie, přejmenovaná položka při nové verzi, hláška po nezdařeném smazání.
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
import { expect, it, vi } from 'vitest';
import { Session } from '../../session/session.ts';
import { byId, El, fire, installDom, must } from '../../testing/tiny-dom.ts';

installDom();
const { SymbolsTab } = await import('../../ui/library/SymbolsTab.tsx');
const { SelectedSymbolsInfo } = await import('../../ui/infobox/SymbolInfo.tsx');
const { deleteFurniture } = await import('../../ui/library/furniture/FurnitureMenus.tsx');
const { LibraryLink } = await import('../../ui/atyp-library/LibraryLink.tsx');
const lib = await import('../../session/atyp-library.ts');

function newCat(key: string) {
  const s = new Session();
  const root = new El('div');
  const draw = () => act(() => render(<SymbolsTab s={s} />, root as never));
  draw();
  act(() => fire(byId(root, 'lib-new-cat'), 'click'));
  const input = byId(root, 'lib-new-cat-input');
  input.value = 'Zkouška';
  act(() => fire(input, 'keydown', { key }));
  // Prohlížeč pošle poli odebranému ze stránky blur (stejně to řeší FurnitureTab.tsx › closed).
  act(() => fire(input, 'blur'));
  return {
    made: Object.values(s.model.symbolCategories).filter((c) => c.name === 'Zkouška').length,
    bad: s.toasts.length,
  };
}

it('STAV-nabytek (revize 2026-12-24): Esc u nové kategorie značek nic nezaloží', () => {
  expect(newCat('Escape').made).toBe(0);
});

it('STAV-nabytek (revize 2026-12-24): Enter založí kategorii značek jednou a bez chyby', () => {
  expect(newCat('Enter')).toEqual({ made: 1, bad: 0 });
});

it('STAV-nabytek (revize 2026-12-24): vymazané pole Natočení značku neotočí na 0°', () => {
  const s = new Session(buildSample(findSample('znacky') as Sample, sequentialIds()));
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const blockId = Object.values(s.model.blocks).find((b) => b.purpose === 'symbol')?.id;
  const r = s.run('symbol.place', { storeyId, blockId, at: { x: 0, y: 0 }, angleDeg: 35 });
  const id = (r.ok ? r.created[0] : '') as Id;
  const root = new El('div');
  act(() => render(<SelectedSymbolsInfo s={s} symbols={[must(s.model.symbols[id])]} />, root as never));
  const f = byId(root, 'symbol-angle');
  f.value = '';
  act(() => fire(f, 'change'));
  expect(s.model.symbols[id]?.angleDeg).toBe(35);
});

it('STAV-nabytek (revize 2026-12-24): nezdařené smazání z knihovny neohlásí „smazáno“', async () => {
  const s = new Session();
  vi.stubGlobal('window', { confirm: () => true });
  lib.useAtypLibraryStore({
    list: () => Promise.resolve([]),
    categories: () => Promise.resolve([]),
    manage: () => Promise.reject(new Error('Disk je plný')),
  } as unknown as AtypLibraryStore);
  deleteFurniture(s, { id: 'x', name: 'Skříňka' } as never);
  await new Promise((r) => setTimeout(r, 20));
  vi.unstubAllGlobals();
  installDom();
  expect(s.toasts.map((t) => t.text).filter((t) => t.includes('smazáno'))).toEqual([]);
});

it('STAV-nabytek (revize 2026-12-24): uložení nové verze z upravené kopie nevrátí název přejmenovaný v knihovně', async () => {
  const s = new Session();
  lib.useAtypLibraryStore(new AtypLibraryStore(new MemoryPlatform(() => new Date('2026-12-24T10:00:00Z'))));
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const r = s.run('cabinet.create', { storeyId, point: { x: 0, y: 0 }, width: 600, height: 870, depth: 600 });
  const id = (r.ok ? r.created[0] : '') as Id;
  const e = must(await lib.saveToAtypLibrary(s, id, { name: 'Skříňka' }));
  await lib.manageAtyp(s, { op: 'rename', id: e.id, name: 'Skříňka 60 dřez' });
  s.run('cabinet.setCorpus', { cabinetId: id, depth: 560 });
  // Karta stavu v info boxu › Uložit jako v2.
  const root = new El('div');
  const link = must(s.model.cabinets[id]).library;
  act(() => render(<LibraryLink s={s} id={id} link={link} />, root as never));
  act(() => fire(byId(root, 'atyp-link-save'), 'click'));
  await new Promise((ok) => setTimeout(ok, 50));
  expect([...lib.atypLibraryState().entries.values()].map((x) => [x.name, x.version])).toEqual([
    ['Skříňka 60 dřez', 2],
  ]);
});
