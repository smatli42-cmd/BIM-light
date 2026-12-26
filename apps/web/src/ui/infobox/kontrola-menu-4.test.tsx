// Zbylé volby z docs/kontrola-menu.md, kapitola 4: klik v panelu udělá totéž co příkaz, co na prvek nejde, není
// vidět, a každá změna je jeden krok Zpět.
import { allSlabs, buildSample, findSample, roomInfo, sequentialIds, type Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { must } from '../../testing/tiny-dom.ts';
import { installPanelDom, make, panel } from '../../testing/panel.tsx';

installPanelDom();
const { LabelGroup } = await import('../infopanel/view-groups.tsx');
const { SelectedFootingsInfo } = await import('../footing/FootingInfo.tsx');
const { SelectedRoomsInfo } = await import('./RoomInfo.tsx');
const { SlabDrainageSection } = await import('./SlabDrainageSection.tsx');
const { pieceSection } = await import('../window-panel/PieceSection.tsx');
const { selectedPieces } = await import('../window-panel/pieces.ts');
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

describe(`${T}: místnosti – funkce a podkroví`, () => {
  function room() {
    const s = new Session();
    const rect = { storeyId: s.storeyId, typeId: s.wallTypeId, a: pt(0, 0), b: pt(10000, 6000) };
    make(s, 'wall.rectangle', rect);
    const id = make(s, 'room.create', { storeyId: s.storeyId, point: pt(5000, 3000) });
    s.selection.only('roomIds', [id]);
    return { s, id, p: panel(() => <SelectedRoomsInfo s={s} />) };
  }

  it(`${T}: přidat funkci, změnit název, barvu a druh plochy`, () => {
    const { s, p } = room();
    const had = new Set(Object.keys(s.model.roomCategories));
    p.click('room-categories');
    p.click('room-cat-new');
    const id = must(Object.keys(s.model.roomCategories).find((x) => !had.has(x)));
    p.pick(`room-cat-name-${id}`, 'Dílna');
    p.pick(`room-cat-color-${id}`, '#aabbcc');
    p.pick(`room-cat-kind-${id}`, 'living');
    expect(s.model.roomCategories[id]).toEqual({ id, name: 'Dílna', color: '#aabbcc', areaKind: 'living' });
    p.click('room-cat-new');
    p.click('room-cat-new');
    const names = Object.values(s.model.roomCategories).map((c) => c.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it(`${T}: smazání používané funkce předem řekne, co bude s místnostmi; nepoužívaná zmizí hned`, () => {
    const { s, id, p } = room();
    const [a = '', b = ''] = Object.keys(s.model.roomCategories);
    make(s, 'room.update', { roomId: id, categoryId: a });
    p.show();
    p.click('room-categories');
    p.click(`room-cat-delete-${b}`);
    expect(s.model.roomCategories[b]).toBeUndefined();
    p.click(`room-cat-delete-${a}`);
    expect(s.model.roomCategories[a]).toBeDefined();
    expect(p.text(`room-cat-delete-${a}-note`)).toBe('1 místnost zůstane bez funkce.');
    p.click(`room-cat-delete-${a}-keep`);
    p.click(`room-cat-delete-${a}`);
    p.click(`room-cat-delete-${a}-ok`);
    expect(s.model.roomCategories[a]).toBeUndefined();
    expect(must(s.model.rooms[id]).categoryId).toBeUndefined();
  });

  it(`${T}: hranice světlé výšky je jen u místnosti v podkroví a přepočítá plochu`, () => {
    const { s, id, p } = room();
    expect(p.show()).not.toContain('room-attic-limit');
    make(s, 'roof.create', {
      storeyId: s.storeyId,
      typeId: 'roof-type-tiles-240',
      rect: { a: pt(-300, -300), b: pt(10300, 6300) },
      shape: 'gable',
      slope: 40,
      refOffset: 1000,
    });
    const area = () => roomInfo(s.model, must(s.model.rooms[id])).area;
    const before = area();
    expect(p.show()).toContain('room-attic-limit');
    p.type('room-attic-limit', '1200');
    expect(s.model.project.roomArea?.atticLimit).toBe(1200);
    expect(area()).toBeGreaterThan(before);
  });
});

describe(`${T}: ploché střechy a střešní okna`, () => {
  function roof() {
    const s = sample('odvodneni');
    const slab = () => must(allSlabs(s.model).find((x) => x.slabFunction === 'roof' && x.drainage));
    return { s, slab, p: panel(() => <SlabDrainageSection s={s} slab={slab()} />) };
  }

  it(`${T}: smazání typu vpusti řekne, že vpusti zůstanou s jeho DN, a nový typ nedostane obsazené jméno`, () => {
    const { s, p } = roof();
    const type = must(
      Object.values(s.model.drainTypes).find((t) =>
        Object.values(s.model.drains).some((d) => d.typeId === t.id),
      ),
    );
    const mine = Object.values(s.model.drains).filter((d) => d.typeId === type.id);
    const button = `drain-type-delete-${type.name}`;
    p.click(button);
    expect(s.model.drainTypes[type.id]).toBeDefined();
    expect(p.text(`${button}-note`)).toContain(`bez typu s DN ${type.diameter}`);
    p.click(`${button}-ok`);
    expect(s.model.drainTypes[type.id]).toBeUndefined();
    for (const d of mine) expect(s.model.drains[d.id]).toMatchObject({ diameter: type.diameter });
    p.click('drain-type-new');
    p.click('drain-type-new');
    const names = Object.values(s.model.drainTypes).map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it(`${T}: mez spádu změní výsledek kontroly odvodnění, ostatní meze zůstanou`, () => {
    const { s, p } = roof();
    const slope = () => p.all().includes('je pod 5 %');
    expect(slope()).toBe(false);
    p.click('drainage-limits');
    p.type('drainage-limits-minSlope', '5');
    expect(slope()).toBe(true);
    expect(s.model.project.drainageRules).toMatchObject({ minSlope: 5, clearance: 1000 });
  });

  it(`${T}: mez spodní hrany střešního okna změní varování u okna`, () => {
    const s = sample('stresni-okna');
    const all = Object.values(s.model.slabOpenings).filter((o) => o.roofPlace);
    s.selection.only('slabOpeningIds', [must(all[0]).id]);
    const list = () => must(selectedPieces(s));
    const p = panel(() => pieceSection(s, list()).body);
    p.click('roof-window-limits');
    p.type('roof-window-limits-headMin', '3900');
    expect(s.model.project.roofWindowRules).toMatchObject({ headMin: 3900, gap: 100 });
    expect(list()[0]?.warnings.join()).toContain('pod 3900 mm');
  });
});
