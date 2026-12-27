import { afterEach, describe, expect, it, vi } from 'vitest';
import { Session } from '../../session/session.ts';
import { longModel } from '../../testing/long-model.ts';
import {
  anyOpen,
  countTitle,
  defaultsFor,
  isOpen,
  LIST_UI,
  listUi,
  OPEN_MAX,
  setDivision,
  setOpen,
} from './list-state.ts';
import { projectGroups } from './project-items.ts';
import { allKeys, type ListGroup } from './types.ts';
import { divideViews, viewItems } from './view-items.ts';

const m = longModel();
const storeyId = Object.values(m.storeys).find((x) => x.name === '1.NP')?.id ?? '';
const groups = projectGroups(m, storeyId);
const piece = groups.find((g) => g.key === 'pieces')?.groups?.[1];

/** Paměť prohlížeče pro test. */
function storage() {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  });
  return data;
}
afterEach(() => vi.unstubAllGlobals());

describe('navrh-obsah 2.4: sbalení si pamatuje prohlížeč', () => {
  it('dlouhý seznam ukáže podlaží, kusy a kus s otevřeným pohledem; krátký všechno', () => {
    const d = defaultsFor(groups, piece?.items[1]?.key ?? null);
    expect(d.all).toBe(false);
    expect([...d.keys]).toEqual(['storeys', 'pieces', piece?.key]);
    expect(defaultsFor(groups.slice(0, 2), null).all).toBe(true);
  });

  it('sbalení přežije nové spuštění a nezmění model ani historii Zpět', () => {
    storage();
    const s = new Session();
    const before = s.model;
    const d = defaultsFor(groups, null);
    setOpen(s, 'project', ['storeys'], false);
    setOpen(s, 'project', [piece?.key ?? ''], true);
    setDivision(s, 'sheet');
    expect(s.model).toBe(before);
    expect(s.editor.canUndo).toBe(false);
    const next = new Session();
    expect(isOpen(next, 'project', 'storeys', d)).toBe(false);
    expect(isOpen(next, 'project', piece?.key ?? '', d)).toBe(true);
    expect(isOpen(next, 'views.folder', 'storeys', d)).toBe(true);
    expect(listUi(next).by).toBe('sheet');
  });

  it('Sbalit vše sbalí skupiny i kusy, pak nabídne Rozbalit vše', () => {
    storage();
    const s = new Session();
    const d = defaultsFor(groups, null);
    expect(anyOpen(s, 'project', groups, d)).toBe(true);
    setOpen(s, 'project', allKeys(groups), false);
    expect(anyOpen(s, 'project', groups, d)).toBe(false);
  });

  it('základy 35: poškozená paměť dá výchozí stav a paměť neroste bez konce', () => {
    const data = storage();
    data.set(LIST_UI.key, '{"v":1,"data":{"by":"něco","open":7}}');
    const s = new Session();
    expect(listUi(s)).toEqual({ by: 'folder', open: {} });
    const many = Array.from({ length: OPEN_MAX + 50 }, (_, i) => `k${i}`);
    setOpen(s, 'project', many, true);
    expect(Object.keys(listUi(s).open)).toHaveLength(OPEN_MAX);
    expect(listUi(s).open[`project.k${OPEN_MAX + 49}`]).toBe(true);
  });

  it('bublina počtu řekne, kolik pohledů je na výkresu', () => {
    const title = (gs: readonly ListGroup[], key: string) =>
      gs.filter((g) => g.key === key).map((g) => countTitle(g))[0];
    expect(title(groups, 'storeys')).toBe('4 pohledy');
    const views = divideViews(m, viewItems(m), 'folder');
    expect(title(views, 'folder:Situace')).toBe('2 pohledy, vše na výkresech');
    expect(title(views, 'folder:Elektro')).toBe('4 pohledy, na výkresu 3 z 4');
    expect(title(views, 'folder:3D')).toBe('1 pohled, nic na výkresu');
  });
});
