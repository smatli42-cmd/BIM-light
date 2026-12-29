// Popiska nábytku v kolečku: chování s kusem, čitelnost a Popsat všechen nábytek (STAV-interier 1–8).
import { describe, expect, it } from 'vitest';
import { draftsAt } from '../drafting/pick.ts';
import { drawingToSvg } from '../drawing/svg.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { type Id } from '../ids/index.ts';
import { drawSection } from '../section/draw.ts';
import { MASK_COLOR, SYMBOL_MASK_ROLE } from '../symbol/types.ts';
import { fixture } from '../testing/fixture.ts';
import { cab, add, shape, center, change, move, drawn, radius } from '../testing/furniture-tag.ts';

const P = 'STAV-interier Popiska nábytku v kolečku';

describe(`${P}: chování s kusem`, () => {
  it(`${P} 5: popiska jde s kusem (posun, otočení, rozměr), text sleduje označení`, () => {
    const f = fixture();
    const a = cab(f, 0);
    const l = add(f, a);
    move(f, { cabinetIds: [a] }, 1000, 700);
    expect(shape(f, l).elbow).toEqual(center(f, a));
    f.run('cabinet.setCorpus', { cabinetId: a, width: 1400 });
    expect(shape(f, l).elbow.x).toBeCloseTo(center(f, a).x);
    move(f, { draftIds: [l] }, 0, -1500);
    f.run('selection.transform', { cabinetIds: [a], rotate: { center: vec(0, 0), angleDeg: 90 } });
    expect(shape(f, l).elbow.y - center(f, a).y).toBeCloseTo(-1500);
    f.run('furniture.setMark', { elementId: a, mark: 'K7' });
    expect(drawn(f, l).texts[0]!.text).toBe('K7');
  });

  it(`${P} 5: společný posun kusu i popisky ji neposune dvakrát`, () => {
    const f = fixture();
    const a = cab(f, 0);
    const l = add(f, a);
    move(f, { draftIds: [l] }, 0, -1500);
    move(f, { draftIds: [l], cabinetIds: [a] }, 1000, 0);
    expect(shape(f, l).elbow.x).toBeCloseTo(center(f, a).x);
    expect(shape(f, l).elbow.y - center(f, a).y).toBeCloseTo(-1500);
  });

  it(`${P} 5: stejné skříně mají v kolečku stejné označení`, () => {
    const f = fixture();
    const ls = [cab(f, 0), cab(f, 1500)].map((id) => add(f, id));
    expect(ls.map((l) => drawn(f, l).texts[0]!.text)).toEqual(['A01', 'A01']);
  });

  it(`${P} 6: kopie s kusem patří kopii kusu, Zpět vrátí posun kusu i popisky jedním krokem`, () => {
    const f = fixture();
    const a = cab(f, 0);
    const l = add(f, a);
    const made = f.run('selection.copy', { cabinetIds: [a], draftIds: [l], vector: { x: 3000, y: 0 } });
    const copy = made.find((id) => f.model.drafts[id])!;
    const piece = made.find((id) => f.model.cabinets[id])!;
    expect(shape(f, copy).link?.elementId).toBe(piece);
    expect(shape(f, copy).elbow).toEqual(center(f, piece));
    const before = shape(f, l);
    move(f, { cabinetIds: [a] }, 0, 900);
    expect(shape(f, l)).not.toEqual(before);
    f.editor.undo();
    expect(shape(f, l)).toEqual(before);
  });

  it(`${P} 6: klik do kolečka i na odkazovou čáru popisku vybere, prázdné místo mezi hrotem ne`, () => {
    const f = fixture();
    const a = cab(f, 0);
    const l = add(f, a);
    const c = center(f, a);
    const view = f.model.views[f.viewId]!;
    const hits = (p: Vec2) =>
      draftsAt(f.model, view, { kind: 'storey', storeyId: f.storeyId }, p, 20).map((h) => h.id);
    expect(hits(vec(c.x + 200, c.y))).toEqual([l]);
    move(f, { draftIds: [l] }, 0, -2000);
    expect(hits(vec(c.x, c.y - 900))).toEqual([l]);
    expect(hits(c)).toEqual([]);
    f.run('draft.update', { draftIds: [l], leader: false });
    expect(hits(vec(c.x, c.y - 900))).toEqual([]);
  });

  it(`${P} 6: smazaný kus nechá kolečko s posledním označením bez čáry`, () => {
    const f = fixture();
    const a = cab(f, 0);
    const l = add(f, a);
    move(f, { draftIds: [l] }, 0, -1500);
    f.run('selection.delete', { cabinetIds: [a] });
    const d = drawn(f, l);
    expect(d.texts.map((t) => t.text)).toEqual(['A01']);
    expect(d.leader).toBeUndefined();
  });

  it(`${P} 8: velikost kolečka je jeden údaj typu, který jde vyměnit`, () => {
    const f = fixture();
    const l = add(f, cab(f, 0));
    change(f, { size: 12 });
    const d = drawn(f, l);
    expect(radius(d.ring) / d.scale).toBeCloseTo(6);
    expect(d.ring.points).toHaveLength(32);
  });
});

describe(`${P}: čitelnost označení`, () => {
  it(`${P} 1: v pohledu maska kolečka zakryje úhlopříčky dvířek – kolečko se kreslí až po nich`, () => {
    const f = fixture();
    const a = cab(f, 1000, 2000);
    const [s] = f.run('section.create', {
      ...{ start: vec(0, 0), end: vec(4000, 0), direction: 'left', kind: 'elevation', name: 'P' },
    }) as [Id];
    const l = add(f, a, s);
    const prims = drawSection(f.model, s).primitives;
    const mask = prims.findIndex((p) => p.source.elementId === l && p.source.role === SYMBOL_MASK_ROLE);
    expect(mask).toBeGreaterThan(0);
    expect(prims.slice(0, mask).some((p) => p.source.elementId === a)).toBe(true);
    expect(prims.slice(mask).every((p) => p.source.elementId === l)).toBe(true);
    // Obrázek pro AI (SVG) stejně: výplň masky až za čarami skříně.
    const box = { min: { x: 0, y: -100 }, max: { x: 4000, y: 3000 } };
    const { svg } = drawingToSvg(
      { scale: 50, primitives: prims },
      { pens: f.model.display.penTable, box, widthPx: 800 },
    );
    expect(svg.lastIndexOf(`fill="${MASK_COLOR}"`)).toBeGreaterThan(svg.indexOf('stroke-dasharray'));
  });
});

describe(`${P}: Popsat všechen nábytek`, () => {
  it(`${P} 1: každý výkres zvlášť – popiska v půdorysu nebrání popisce v pohledu a naopak`, () => {
    const f = fixture();
    const a = cab(f, 1000, 2000);
    cab(f, 2500, 2000);
    cab(f, 1000, -3000);
    const [s] = f.run('section.create', {
      ...{ start: vec(0, 0), end: vec(4000, 0), direction: 'left', kind: 'elevation', name: 'P' },
    }) as [Id];
    add(f, a);
    // Skříň za zády pozorovatele v pohledu vidět není.
    expect(f.run('label.addAll', { sectionId: s })).toHaveLength(2);
    expect(f.run('label.addAll', { sectionId: s })).toHaveLength(0);
    expect(f.run('label.addAll', { storeyId: f.storeyId })).toHaveLength(2);
    expect(() => f.run('label.addAll', {})).toThrow(/storeyId/);
    expect(() => f.run('label.addAll', { sectionId: 'x' })).toThrow(/neexistuje/);
  });
});
