// Kóty k hranám dílců skříně v řezu a pohledu (STAV-interier 1).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { levelTargets } from '../level-dim/targets.ts';
import { sectionDimValue } from '../section-dim/points.ts';
import { sideTargets } from '../section-dim/value.ts';
import { fixture } from '../testing/fixture.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { FURNITURE_DISPLAY } from './furniture-display.ts';

const P = 'STAV-interier 1';

function scene() {
  const f = fixture();
  const [cid] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 1000,
    height: 2000,
    depth: 600,
    plinth: 100,
    shelves: 2,
    doors: 2,
  });
  // Pohled na čelo (rovina před skříní, díváme se k +y).
  const [sid] = f.run('section.create', {
    start: vec(-500, -1000),
    end: vec(1500, -1000),
    direction: 'left',
    kind: 'elevation',
  });
  return { f, cid: cid as string, sid: sid as string };
}

/** Dílce korpusu: boky (svislé, nejvíc vlevo / vpravo) a strop (nejvýš). */
function carcass(f: ReturnType<typeof fixture>, cid: string) {
  const bs = f.model.cabinets[cid]!.boards.filter((b) => b.role === 'carcass');
  const left = bs.reduce((a, b) => (b.x < a.x ? b : a));
  const right = bs.reduce((a, b) => (b.x > a.x ? b : a));
  const top = bs.reduce((a, b) => (b.z > a.z ? b : a));
  return { left, right, top };
}

describe(`${P} – kóta k hranám dílců skříně`, () => {
  it(`${P}: v pohledu jsou cíle kóty na levé / pravé hraně boků a na horní / spodní hraně dílců`, () => {
    const { f, cid, sid } = scene();
    const s = f.model.sections[sid]!;
    const sides = sideTargets(f.model, s).filter((t) => t.ref.boardId);
    expect(sides.length).toBeGreaterThan(0);
    const levels = levelTargets(f.model, sid).filter((t) => t.ref.kind === 'board');
    expect(levels.some((t) => t.ref.kind === 'board' && t.ref.cabinetId === cid)).toBe(true);
  });

  it(`${P}: vodorovná kóta mezi vnějšími hranami boků = šířka skříně; po změně šířky se přepočítá`, () => {
    const { f, cid, sid } = scene();
    const { left, right } = carcass(f, cid);
    // Pohled zepředu: levý bok je vlevo na výkrese.
    const [id] = f.run('sectionDim.create', {
      sectionId: sid,
      a: { kind: 'side', elementId: cid, side: 'left', boardId: left.id },
      b: { kind: 'side', elementId: cid, side: 'right', boardId: right.id },
      offset: 2300,
    });
    const value = () => sectionDimValue(f.model, f.model.sections[sid]!, f.model.sectionDims[id as string]!);
    expect(value()).toBeCloseTo(1000, 0);
    f.run('cabinet.setCorpus', { cabinetId: cid, width: 1200 });
    expect(value()).toBeCloseTo(1200, 0);
  });

  it(`${P}: výšková a svislá kóta k horní hraně dílce (horní hrana stropu = výška skříně)`, () => {
    const { f, cid, sid } = scene();
    const { top } = carcass(f, cid);
    const floor = f.model.storeys[f.storeyId]!.elevation;
    const [id] = f.run('sectionDim.create', {
      sectionId: sid,
      a: { kind: 'storey', storeyId: f.storeyId },
      b: { kind: 'board', cabinetId: cid, boardId: top.id, edge: 'top' },
      offset: -300,
    });
    const v = sectionDimValue(f.model, f.model.sections[sid]!, f.model.sectionDims[id as string]!);
    expect(v).toBeCloseTo(2000, 0);
    expect(floor).toBe(0);
    f.run('levelDim.create', {
      sectionId: sid,
      ref: { kind: 'board', cabinetId: cid, boardId: top.id, edge: 'top' },
      at: 500,
    });
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it(`${P} / Rozhodl Code 1: smazaná skříň smaže i kóty k jejím dílcům (celistvost bez chyb)`, () => {
    const { f, cid, sid } = scene();
    const { top } = carcass(f, cid);
    f.run('levelDim.create', {
      sectionId: sid,
      ref: { kind: 'board', cabinetId: cid, boardId: top.id, edge: 'top' },
      at: 500,
    });
    expect(Object.keys(f.model.levelDims)).toHaveLength(1);
    f.run('selection.delete', { cabinetIds: [cid] });
    expect(Object.keys(f.model.levelDims)).toHaveLength(0);
  });

  it(`${P} / STAV-interier 5: kóta v řezu sady Nábytek padne do skupiny anotací nábytku (je vidět)`, () => {
    const { f, cid, sid } = scene();
    f.run('section.update', { sectionId: sid, styleId: FURNITURE_DISPLAY.style });
    const { top } = carcass(f, cid);
    const [id] = f.run('levelDim.create', {
      sectionId: sid,
      ref: { kind: 'board', cabinetId: cid, boardId: top.id, edge: 'top' },
      at: 500,
    });
    expect(f.model.levelDims[id as string]!.annotationLayerId).toBe(FURNITURE_DISPLAY.annotations);
  });
  it(`${P} / kontrola rozdílu: celistvost najde výškovou kótu k neexistujícímu dílci skříně`, () => {
    const { f, cid, sid } = scene();
    const { top } = carcass(f, cid);
    f.run('levelDim.create', {
      sectionId: sid,
      ref: { kind: 'board', cabinetId: cid, boardId: top.id, edge: 'top' },
      at: 500,
    });
    const [id, d] = Object.entries(f.model.levelDims)[0]!;
    const broken = { ...d, ref: { ...d.ref, boardId: 'nic' } };
    const m = { ...f.model, levelDims: { ...f.model.levelDims, [id]: broken } };
    expect(checkIntegrity(m).map((x) => x.field)).toContain('ref.boardId');
  });
});
