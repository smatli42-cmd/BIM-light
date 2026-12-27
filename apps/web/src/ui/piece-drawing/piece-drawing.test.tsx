// Výkres kusu z rozhraní (připomínka uživatele 2026-12-26): klik v info boxu, v Nastavit a v Obsahu = příkaz.
import {
  buildSample,
  findSample,
  organizerViews,
  pieceDrawingName,
  pieceSections,
  sequentialIds,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { pickBoard } from '../../session/cabinet-board.ts';
import { activeSectionId, openSection } from '../../session/section-windows.ts';
import { Session } from '../../session/session.ts';
import { contents } from '../../testing/contents.ts';
import { installPanelDom, panel } from '../../testing/panel.tsx';
import { openOrganizer, pick } from '../sheet/organizer-actions.ts';
import { act } from 'preact/test-utils';
import { fire, must, type El } from '../../testing/tiny-dom.ts';
import { setDivision } from '../content-list/list-state.ts';

installPanelDom();
const { InfoBox } = await import('../layout/InfoBox.tsx');
const { PieceDrawingBox } = await import('./PieceDrawingBox.tsx');
const { ContentLists } = await import('../content-list/ContentLists.tsx');
const { Organizer } = await import('../sheet/Organizer.tsx');

const T = 'připomínka 2026-12-26, výkres kusu';

/** Scéna výkresu kusu; `clean` = skříň vedle pultu, která výkres ještě nemá. */
function scene() {
  const s = new Session(buildSample(must(findSample('vykres-kusu')), sequentialIds()));
  const by = (mark: string) => must(Object.values(s.model.cabinets).find((c) => c.mark === mark)).id;
  return { s, counter: by('V1'), other: by('S1') };
}

/** Obsah s rozbalenými kusy. */
function lists(s: Session) {
  const p = contents(panel(() => <ContentLists s={s} />));
  const open = () => {
    for (const id of p.show().filter((x) => x.startsWith('piece-group-')))
      if (String(p.el(id).getAttribute('aria-expanded')) !== 'true') p.click(id);
  };
  open();
  return { ...p, open };
}

describe(T, () => {
  it(`${T} 1: jeden klik založí základní pohledy, otevře čelo a je to jeden krok Zpět`, () => {
    const { s, other } = scene();
    const before = s.model;
    const p = panel(() => <PieceDrawingBox s={s} id={other} />);
    p.click('piece-drawing-create');
    const d = must(Object.values(s.model.pieceDrawings).find((x) => x.targetId === other));
    const views = pieceSections(s.model, d.id);
    expect(views.map((x) => x.piece.side)).toEqual(['top', 'front', 'left', 'section']);
    expect(activeSectionId(s)).toBe(views[1]?.id);
    s.undo();
    expect(s.model).toBe(before);
  });

  it(`${T} 1: u hotového výkresu zaškrtnutí pohled přidá a odškrtnutí ubere`, () => {
    const { s, counter } = scene();
    const d = must(Object.values(s.model.pieceDrawings).find((x) => x.targetId === counter && !x.parts));
    const sides = () => pieceSections(s.model, d.id).map((x) => x.piece.side);
    const p = panel(() => <PieceDrawingBox s={s} id={counter} />);
    const check = (checked: boolean) => p.fire('piece-view-right', 'change', { currentTarget: { checked } });
    check(true);
    expect(sides()).toContain('right');
    check(false);
    expect(sides()).not.toContain('right');
  });

  it(`${T} 4: výkres jen vybraných dílců`, () => {
    const { s, other } = scene();
    const board = must(s.model.cabinets[other]?.boards[0]).id;
    pickBoard(s, other, board);
    panel(() => <PieceDrawingBox s={s} id={other} />).click('piece-drawing-part');
    const d = must(Object.values(s.model.pieceDrawings).find((x) => x.targetId === other));
    expect(d.parts).toEqual([{ id: other, boards: [board] }]);
  });

  it(`${T} 5: v Obsahu jsou pohledy pohromadě pod názvem kusu a mezi řezy domu nejsou`, () => {
    const { s } = scene();
    const html = lists(s).show();
    expect(html).toContain('piece-group-V1 Výdejní pult');
    expect(html).toContain('piece-group-Nástavec pultu');
    expect(html).toContain('piece-view-row-čelo');
    expect(html).not.toContain('open-section-V1');
  });
});

const V = 'připomínka 2026-12-27, výkres kusu / Projekt → Pohledy → Výkresy';

/** Výkres skříně S1 založený z info boxu; v Pohledech zatím není. */
function made() {
  const x = scene();
  panel(() => <PieceDrawingBox s={x.s} id={x.other} />).click('piece-drawing-create');
  const d = must(Object.values(x.s.model.pieceDrawings).find((y) => y.targetId === x.other));
  const inViews = () =>
    organizerViews(x.s.model).flatMap((v) => (v.piece?.drawingId === d.id ? [v.piece.short] : []));
  return { s: x.s, d, inViews };
}

const every = (n: El): El[] => [n, ...n.childNodes.flatMap(every)];

type Tab = 'project' | 'views';

/** Organizátor se vším rozbaleným; tažení myší hlídá e2e vykres-kusu-pohledy.spec.ts. */
function organizer(s: Session) {
  openOrganizer(s);
  const p = panel(() => <Organizer s={s} />);
  const col = (tab: Tab) => p.el(`org-col-${tab}`);
  const press = (e: El | undefined) => {
    act(() => fire(must(e), 'click'));
    p.show();
  };
  const shut = () =>
    every(p.el('organizer')).find((e) => String(e.getAttribute('aria-expanded')) === 'false');
  for (let i = 0; i < 40 && shut(); i++) press(shut());
  const find = (tab: Tab, name: string) =>
    every(col(tab)).find(
      (e) => e.getAttribute('data-name') === name || e.getAttribute('data-testid') === `piece-group-${name}`,
    );
  return {
    col,
    /** Z nabídky ⋯ řádku nebo kusu v Projektu. */
    toViews: (name: string, item: string) => {
      press(
        must(find('project', name)).parentNode?.childNodes.find(
          (e) => e.getAttribute('aria-haspopup') === 'menu',
        ),
      );
      p.click(item);
    },
    /** Klik vybere řádek nebo celý kus, tlačítko dole ho dá na nový výkres. */
    onNewSheet: (tab: Tab, name: string) => {
      pick(s, { sheetId: null });
      p.show();
      press(find(tab, name));
      p.click('org-place');
    },
  };
}

describe(V, () => {
  it(`${V} 4: karta Pohledy má pohledy pod názvem kusu, krátké řádky a najde je podle kusu`, () => {
    const { s } = scene();
    const p = lists(s);
    p.click('ct-views');
    p.click('cl-filter');
    p.click('cl-by-piece');
    p.open();
    expect(p.show().filter((x) => x.startsWith('piece-group-'))).toHaveLength(2);
    expect(p.all()).toMatch(/V1 Výdejní pult[^]*půdorys[^]*čelo[^]*bok zleva[^]*řez A/);
    expect(p.all()).not.toContain('V1 Výdejní pult –');
    p.search('výdejní');
    expect(p.all()).toContain('řez A');
    expect(p.all()).not.toContain('Nástavec');
    expect(p.show()).not.toContain('cl-none-clear');
  });

  it(`${V} 2: Organizátor zařadí jeden pohled i celý kus; z Pohledů jdou na list jen zařazené`, () => {
    const { s, d, inViews } = made();
    setDivision(s, 'piece');
    const { toViews, onNewSheet } = organizer(s);
    const views = pieceSections(s.model, d.id);
    const title = pieceDrawingName(s.model, d);
    expect(inViews()).toEqual([]);
    toViews(must(views[1]).name, 'cl-in-views');
    expect(inViews()).toEqual(['čelo']);
    onNewSheet('views', title);
    const sheet = must(Object.values(s.model.sheets).at(-1));
    expect(sheet.drawings.map((x) => x.source.id)).toEqual([views[1]?.id]);
    toViews(title, 'cl-piece-in-views');
    expect(inViews()).toEqual(['půdorys', 'čelo', 'zleva', 'svislý řez A']);
    s.undo();
    expect(inViews()).toEqual(['čelo']);
    onNewSheet('project', title);
    expect(Object.values(s.model.sheets).at(-1)?.drawings).toHaveLength(4);
    expect(inViews()).toHaveLength(4);
  });

  it(`${V} 4: Organizátor má pohledy kusu v Projektu i v Pohledech ve skupině, mezi řezy domu ne`, () => {
    const { s } = scene();
    setDivision(s, 'piece');
    const { col } = organizer(s);
    for (const tab of ['project', 'views'] as const) {
      const all = every(col(tab));
      const ids = all.map((e) => e.getAttribute('data-testid'));
      expect(ids).toContain('piece-group-V1 Výdejní pult');
      const names = all.map((e) => e.getAttribute('data-name'));
      for (const x of ['čelo', '3D']) expect(names).toContain(`V1 Výdejní pult – ${x}`);
      expect(ids.filter((x) => /^open-(section|3d)-(V1|Nástavec)/.test(x ?? ''))).toEqual([]);
    }
  });

  it(`${V}: kopie pohledu kusu má v řádku krátký název, celý zůstává v bublině a na listu`, () => {
    const { s, d } = made();
    const top = must(pieceSections(s.model, d.id)[0]);
    s.run('organizer.addView', { source: { kind: 'section', id: top.id }, copy: true });
    const row = lists(s).el('piece-view-row-půdorys (2)');
    expect(row.getAttribute('title')?.split('\n')[0]).toBe(`${top.name} (2)`);
    expect(must(organizerViews(s.model).find((v) => v.piece?.short === 'půdorys (2)')).name).toBe(`${top.name} (2)`); // prettier-ignore
  });

  it(`${V}: 3D pohled kusu je v kartě Projekt jen u kusu, ne ve skupině 3D`, () => {
    const { s } = scene();
    const html = lists(s).show();
    expect(html.filter((x) => x === 'piece-view-row-3D')).toHaveLength(1);
    expect(html.filter((x) => x.startsWith('open-3d-'))).toEqual(['open-3d-3D']);
  });
});

describe('připomínka uživatele 2026-12-27 / výkres kusu 4: poloha a směr v panelu', () => {
  const Q = 'připomínka uživatele 2026-12-27 / výkres kusu 4';
  it(`${Q}: otevřený řez má v panelu polohu a otočení, i když je vybraná skříň nebo sám řez`, () => {
    const { s, other } = scene();
    s.run('pieceDrawing.create', { targetId: other });
    const d = must(Object.values(s.model.pieceDrawings).find((x) => x.targetId === other));
    const cut = () => must(pieceSections(s.model, d.id).find((x) => x.piece.side === 'section'));
    openSection(s, cut().id);
    const p = panel(() => <InfoBox s={s} />);
    const mark = cut().mark;
    s.selection.clear();
    p.click(`open-cut-flip-${mark}`);
    expect(cut().piece.look).toBe('right');
    s.selection.only('cabinetIds', [other]);
    p.fire(`open-cut-${mark}`, 'change', { currentTarget: { value: '300', validity: {} } });
    expect(cut().piece).toMatchObject({ at: 300, look: 'right' });
    s.selection.only('sectionIds', [cut().id]);
    p.click(`piece-cut-flip-${mark}`);
    expect(cut().piece.look).toBe('left');
    expect(p.show().includes('section-flip')).toBe(false);
  });
});
