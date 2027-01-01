// Strom výkresů v Organizátoru a v panelu (docs/STAV-obsah.md, OB6; připomínka uživatele 1. 1. 2027).
import { beforeEach, describe, expect, it } from 'vitest';
import { act } from 'preact/test-utils';
import { Session } from '../../session/session.ts';
import { contents } from '../../testing/contents.ts';
import { longModel } from '../../testing/long-model.ts';
import { installPanelDom, make, panel } from '../../testing/panel.tsx';
import { fire, must, type El } from '../../testing/tiny-dom.ts';
import { openOrganizer, organizerState, pick, SOURCE_MIME } from './organizer-actions.ts';
import type { TreeProps } from './tree-ctx.ts';

installPanelDom();
const { SheetTree } = await import('./SheetTree.tsx');

const T = 'navrh-obsah / OB6';
const noop = () => undefined;

function tree(s: Session, more: Partial<TreeProps> = {}) {
  return contents(panel(() => <SheetTree s={s} selected={null} onPick={noop} onOpen={noop} {...more} />));
}
type Tree = ReturnType<typeof tree>;

/** Tažení: začátek na řádku, puštění na cíli; vrátí, zda cíl puštění přijal. */
function dragTo(p: Tree, from: string | { views: unknown[] }, to: string): boolean {
  const data = new Map<string, string>();
  const dataTransfer = {
    get types() {
      return [...data.keys()];
    },
    setData: (k: string, v: string) => void data.set(k, v),
    getData: (k: string) => data.get(k) ?? '',
  };
  if (typeof from !== 'string') data.set(SOURCE_MIME, JSON.stringify(from.views));
  else act(() => fire(must(p.el(from).parentNode), 'dragstart', { dataTransfer }));
  let taken = false;
  let stopped = false;
  const extra = {
    dataTransfer,
    preventDefault: () => void (taken = true),
    stopPropagation: () => void (stopped = true),
  };
  // Událost bublá, dokud ji některý předek nezastaví.
  for (let at: El | null = p.el(to); at && !stopped; at = at.parentNode) {
    const on = at;
    act(() => fire(on, 'drop', extra));
  }
  p.show();
  return taken;
}

describe(`${T}: strom výkresů`, () => {
  let s: Session;
  let [a, b, view, section] = ['', '', '', ''];
  beforeEach(() => {
    s = new Session();
    a = make(s, 'sheet.create', { name: 'Půdorysy' });
    b = make(s, 'sheet.create', { name: 'Řezy' });
    view = make(s, 'organizer.addView', { source: { kind: 'storey', id: s.storeyId } });
    section = make(s, 'section.create', { name: 'Řez A', start: { x: 0, y: -1000 }, end: { x: 0, y: 5000 } });
    for (const source of [
      { kind: 'view', id: view },
      { kind: 'section', id: section },
    ])
      s.run('sheet.place', { sheetId: a, source });
  });
  const names = (id: string) => must(s.model.sheets[id]).drawings.map((d) => d.source.id);

  it(`${T} 2, 3: v Organizátoru jsou pod výkresem všechny kresby s názvem a měřítkem, prázdný to řekne`, () => {
    const p = tree(s, { org: true });
    expect(p.show().filter((x) => x === 'placed-row')).toHaveLength(2);
    expect(p.text('sheet-row-01')).toBe('01Půdorysy2');
    expect(p.text('placed-row')).toContain(must(s.model.views[view]).name);
    expect(p.text('placed-row')).toMatch(/1:\d+$/);
    expect(p.all()).toContain('Řez A');
    expect(p.text('sheet-empty')).toBe('zatím prázdný, přetáhni sem pohled');
  });

  it(`${T} 3, 7: v panelu je sbalený, šipka a klávesy ho rozbalí, Sbalit vše platí pro všechny`, () => {
    const p = tree(s, { onNew: () => undefined });
    expect(p.show()).not.toContain('placed-row');
    p.click('sheet-toggle');
    expect(p.show()).toContain('placed-row');
    p.fire('sheet-row-01', 'keydown', { key: 'ArrowLeft' });
    expect(p.show()).not.toContain('placed-row');
    p.click('cl-collapse');
    expect(p.show()).toEqual(expect.arrayContaining(['placed-row', 'sheet-empty']));
    p.click('cl-collapse');
    expect(p.show()).not.toContain('sheet-empty');
    // Organizátor má vlastní stav: výchozí rozbalený.
    expect(tree(s, { org: true }).show()).toContain('placed-row');
  });

  it(`${T} 1: Nový výkres nabídne název hned v poli, Enter ho zapíše, Esc nechá výchozí`, () => {
    const added: string[] = [];
    const onNew = () => (added.push(make(s, 'sheet.create', {})), added.at(-1));
    const p = tree(s, { org: true, onNew });
    p.click('sheet-new');
    p.fire('sheet-rename', 'keydown', { key: 'Escape' });
    expect(s.model.sheets[must(added[0])]?.name).toBeUndefined();
    p.click('sheet-new');
    p.el('sheet-rename').value = 'Detaily';
    p.fire('sheet-rename', 'keydown', { key: 'Enter' });
    expect(s.model.sheets[must(added[1])]?.name).toBe('Detaily');
    expect(p.show()).not.toContain('sheet-rename');
  });

  it(`${T} 4: pohled jde pustit na výkres i na řádek pod ním; do prázdna založí výkres s polem názvu`, () => {
    const p = tree(s, { org: true });
    const other = {
      kind: 'section',
      id: make(s, 'section.create', { name: 'Řez B', start: { x: 9, y: 0 }, end: { x: 9, y: 5000 } }),
    };
    p.show();
    expect(dragTo(p, { views: [other] }, 'placed-row')).toBe(true);
    expect(names(a)).toEqual([view, section, other.id]);
    expect(dragTo(p, { views: [other] }, 'sheet-empty')).toBe(true);
    expect(names(b)).toEqual([other.id]);
    expect(Object.keys(s.model.sheets)).toHaveLength(2);
    expect(dragTo(p, { views: [other] }, 'sheet-zone')).toBe(true);
    expect(Object.keys(s.model.sheets)).toHaveLength(3);
    expect(p.el('sheet-rename').defaultValue ?? p.el('sheet-rename').value).toBe('Řez B');
  });

  it(`${T} 5: kresba přetažená na jiný výkres se přesune jedním krokem Zpět, na vlastním se nestane nic`, () => {
    const p = tree(s, { org: true });
    const before = s.model;
    expect(dragTo(p, 'placed-row', 'sheet-row-01')).toBe(false);
    expect(s.model).toBe(before);
    expect(dragTo(p, 'placed-row', 'sheet-row-02')).toBe(true);
    expect([names(a), names(b)]).toEqual([[section], [view]]);
    s.undo();
    expect(s.model).toBe(before);
    p.show();
    dragTo(p, 'placed-row', 'sheet-zone');
    expect(Object.values(s.model.sheets).map((x) => x.drawings.length)).toEqual([1, 0, 1]);
    expect(p.show()).toContain('sheet-rename');
  });

  it(`${T} 5: ⋯ u kresby – přesunout na výkres, odebrat; Delete odebere kresbu, ne výkres`, () => {
    const p = tree(s, { org: true });
    p.click('placed-more');
    p.click('placed-move');
    const entries = p.show().filter((x) => x.startsWith('cl-to-'));
    expect(entries).toEqual(['cl-to-new', 'cl-to-02 Řezy']);
    p.click('cl-to-02 Řezy');
    expect([names(a), names(b)]).toEqual([[section], [view]]);
    p.fire('placed-row', 'keydown', { key: 'Delete' });
    expect([names(a), names(b)]).toEqual([[], [view]]);
    p.click('placed-more');
    p.click('placed-remove');
    expect(names(b)).toEqual([]);
    expect(Object.keys(s.model.sheets)).toHaveLength(2);
    expect(s.model.views[view]).toBeDefined();
  });

  it(`${T} 5: Otevřít pohled a Ukázat na výkresu zavřou Organizátor; F2 přejmenuje pohled`, () => {
    let closed = 0;
    const p = tree(s, { org: true, opened: () => void closed++ });
    for (const item of ['placed-open', 'placed-show']) {
      p.click('placed-more');
      p.click(item);
    }
    expect(closed).toBe(2);
    p.fire('placed-row', 'keydown', { key: 'F2' });
    p.el('placed-rename-input').value = 'Přízemí';
    p.fire('placed-rename-input', 'keydown', { key: 'Enter' });
    expect(s.model.views[view]?.name).toBe('Přízemí');
  });

  it(`${T}: kresba smazaného pohledu je v seznamu vidět a jde odebrat`, () => {
    s.run('section.delete', { sectionId: section });
    expect(names(a)).toContain(section);
    const p = tree(s, { org: true });
    expect(p.show().filter((x) => x === 'placed-row')).toHaveLength(2);
    expect(p.all()).toContain('chybí pohled');
    const last = must(s.model.sheets[a]?.drawings[0]).id;
    s.run('sheet.removeDrawing', { sheetId: a, drawingId: last });
    p.show();
    p.click('placed-more');
    p.click('placed-remove');
    expect(names(a)).toEqual([]);
  });
});

describe(`${T}: Organizátor`, () => {
  it(`${T} 1: výkres se vybere pro umisťování a smazáním se výběr zapomene`, () => {
    const s = new Session(longModel());
    openOrganizer(s);
    const id = make(s, 'sheet.create', {});
    pick(s, { sheetId: id });
    s.undo();
    expect(organizerState(s)?.sheetId).toBeNull();
  });
});
