// Zbylé volby z docs/kontrola-menu.md, kapitola 4: klik v panelu udělá totéž co příkaz, co na prvek nejde, není
// vidět, a každá změna je jeden krok Zpět.
import { buildSample, findSample, sequentialIds, type Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { must } from '../../testing/tiny-dom.ts';
import { installPanelDom, make, panel } from '../../testing/panel.tsx';

installPanelDom();
const { LabelGroup } = await import('../infopanel/view-groups.tsx');
const { SelectedFootingsInfo } = await import('../footing/FootingInfo.tsx');
const { openSection } = await import('../../session/section-windows.ts');

const T = 'kontrola-menu 4';
const pt = (x: number, y: number) => ({ x, y });
const sample = (key: string) => new Session(buildSample(must(findSample(key)), sequentialIds()));

describe(`${T}: řezy – výškové kóty otvorů`, () => {
  function house(withWindow: boolean) {
    const s = new Session();
    const wallId = make(s, 'wall.create', {
      storeyId: s.storeyId,
      typeId: s.wallTypeId,
      path: { kind: 'line', start: pt(0, 0), end: pt(6000, 0) },
    });
    if (withWindow) make(s, 'window.place', { wallId, template: 'okno-1k', offset: 2000 });
    const projekt = must(Object.values(s.model.display.styles).find((x) => x.name === 'Projekt')).id;
    const id = make(s, 'section.create', {
      start: pt(-1000, -3000),
      end: pt(7000, -3000),
      direction: 'left',
      styleId: projekt,
    });
    openSection(s, id);
    const p = panel(() => <LabelGroup s={s} />);
    p.click('ib-group-popis-head');
    return { s, id, p };
  }

  it(`${T}: Okótovat parapety a nadpraží doplní obě kóty jedním krokem a pak zmizí`, () => {
    const { s, p } = house(true);
    const before = s.model;
    expect(p.click('section-opening-levels')).not.toContain('section-opening-levels');
    const refs = Object.values(s.model.levelDims).map((d) => d.ref.kind === 'opening' && d.ref.edge);
    expect(refs.sort()).toEqual(['head', 'sill']);
    expect(s.toasts).toHaveLength(0);
    s.undo();
    expect(s.model).toBe(before);
    expect(p.show()).toContain('section-opening-levels');
  });

  it(`${T}: styl, který kóty otvorů nekreslí, to po vložení řekne`, () => {
    const { s, id, p } = house(true);
    const studie = must(Object.values(s.model.display.styles).find((x) => x.name === 'Studie')).id;
    make(s, 'section.update', { sectionId: id, styleId: studie });
    p.show();
    p.click('section-opening-levels');
    expect(s.toasts[0]?.text).toContain('nekreslí');
  });

  it(`${T}: řez bez oken a dveří volbu neukáže`, () => {
    expect(house(false).p.show()).not.toContain('section-opening-levels');
  });
});

describe(`${T}: základy – vrátit pod stěnu`, () => {
  const show = (s: Session, id: Id) =>
    panel(() => <SelectedFootingsInfo s={s} footings={[must(s.model.footings[id])]} />);

  it(`${T}: tlačítko je jen u posunutého pasu, vrátí osu a nechá vlastní šířku`, () => {
    const s = sample('zaklady');
    const id = must(Object.values(s.model.footings).find((f) => f.place.on === 'host' && !f.manual)).id;
    const p = show(s, id);
    expect(p.show()).not.toContain('footing-align');
    make(s, 'footing.update', { footingIds: [id], width: 900 });
    expect(p.show()).not.toContain('footing-align');
    make(s, 'footing.update', { footingIds: [id], offset: 120 });
    p.show();
    expect(p.text('footing-align')).toBe('Vrátit pod stěnu');
    const before = s.model;
    expect(p.click('footing-align')).not.toContain('footing-align');
    expect(must(s.model.footings[id]).manual).toEqual({ width: 900 });
    s.undo();
    expect(s.model).toBe(before);
  });

  it(`${T}: odpojený pas se vrátí pod stěnu nad ním, bez stěny tlačítko není`, () => {
    const s = sample('zaklady');
    const id = must(Object.values(s.model.footings).find((f) => f.place.on === 'host' && !f.manual)).id;
    make(s, 'footing.update', { footingIds: [id], followWall: false });
    const p = show(s, id);
    expect(p.show()).toContain('footing-align');
    make(s, 'selection.move', { footingIds: [id], vector: { x: 90000, y: 90000 } });
    expect(p.show()).not.toContain('footing-align');
    s.undo();
    p.show();
    p.click('footing-align');
    expect(must(s.model.footings[id]).place.on).toBe('host');
  });
});
