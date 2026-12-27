// Dílce z obrysu, profil hrany a profilový dílec (navrh-atyp-nabytek-2 kap. 5 A3 body 2–4; akceptační list
// docs/STAV-nabytek-atyp.md A3b).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { boardOutlineEdges } from './board-edges.ts';
import { cabinetParts } from './parts.ts';
import { cabinetSolids } from './solids.ts';
import type { Board, Cabinet } from './types.ts';

const P = 'navrh-atyp-nabytek-2 / A3b';
const Q = Math.tan(Math.PI / 8);

/** Skříň 1 036 × 2 236 × 600, jedna police, bez soklu; levý bok a police. */
function cabinet() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1036, height: 2236, depth: 600, plinth: 0, shelves: 1, doors: 0 },
  });
  const cid = id as string;
  const c = () => f.model.cabinets[cid] as Cabinet;
  const side = () =>
    c().boards.find((b) => b.role === 'carcass' && b.orientation === 'side' && b.x < 1) as Board;
  const shelf = () => c().boards.find((b) => b.role.startsWith('shelf')) as Board;
  return { f, id: cid, c, side, shelf };
}

/** Bočnice s horním předním rohem seříznutým obloukem R 200. */
function roundedSide(l: number, w: number) {
  return {
    points: [
      { x: 0, y: 0 },
      { x: l, y: 0 },
      { x: l, y: w },
      { x: 200, y: w },
      { x: 0, y: w - 200 },
    ],
    bulges: [0, 0, 0, Q, 0],
  };
}

const vertices = (m: Parameters<typeof cabinetSolids>[0], c: Cabinet, boardId: string) =>
  cabinetSolids(m, c)
    .filter((s) => s.boardId === boardId)
    .flatMap((s) => s.faces.flat());

describe(`${P} – bočnice z obrysu`, () => {
  it(`${P} 1: oblouk R 200 na horním předním rohu – 3D bez rohu, výpis obalový rozměr a „tvar dle výkresu“`, () => {
    const { f, id, c, side } = cabinet();
    const b0 = side();
    f.run('cabinet.setBoardOutline', {
      cabinetId: id,
      boardId: b0.id,
      contour: roundedSide(b0.length, b0.width),
    });
    const b = side();
    expect(b.outline).toBeTruthy();
    expect([b.length, b.width]).toEqual([b0.length, b0.width]);
    const top = b.z + b.width;
    const pts = vertices(f.model, c(), b.id);
    // Roh (y = přední líc, z = horní hrana) v tělese chybí, bod oblouku ve 45° tam je.
    expect(pts.some((p) => Math.abs(p.y - b.y) < 0.5 && Math.abs(p.z - top) < 0.5)).toBe(false);
    const mid = { y: b.y + 200 - 200 * Math.SQRT1_2, z: top - 200 + 200 * Math.SQRT1_2 };
    expect(pts.some((p) => Math.hypot(p.y - mid.y, p.z - mid.z) < 2)).toBe(true);
    const row = cabinetParts(f.model, c()).find((r) => r.boardIds.includes(b.id));
    expect(row).toMatchObject({ length: b0.length, width: b0.width, note: 'tvar dle výkresu' });
    expect(b.locked).toBe(true);
  });

  it(`${P} 1: Upravit obrys založí blok Editoru 2D s obrysem, Hotovo uloží obrys z kresby`, () => {
    const { f, id, side } = cabinet();
    const [blockId] = f.run('cabinet.editBoardOutline', { cabinetId: id, boardId: side().id });
    expect(f.model.blocks[blockId as string]).toMatchObject({ purpose: 'boardOutline', units: 'model' });
    expect(side().outlineBlockId).toBe(blockId);
    const drafts = Object.values(f.model.drafts).filter(
      (d) => d.owner.kind === 'block' && d.owner.blockId === blockId,
    );
    expect(drafts).toHaveLength(1);
    const b = side();
    // Kresba nahrazená obrysem s obloukem (jako po Zaoblit) a Hotovo.
    f.run('draft.delete', { draftIds: drafts.map((d) => d.id) });
    const path = { ...roundedSide(b.length, b.width), closed: true };
    f.run('draft.create', {
      blockId,
      shape: { kind: 'polyline', path },
      pen: null,
      lineType: null,
      color: null,
    });
    f.run('cabinet.applyBoardOutline', { cabinetId: id, boardId: b.id });
    expect(side().outline?.points).toHaveLength(5);
    // Druhé otevření kresbu nechá (odpovídá dílci).
    expect(f.run('cabinet.editBoardOutline', { cabinetId: id, boardId: b.id })).toEqual([]);
  });

  it(`${P} 1: chyba obrysu (otevřená kresba) – Hotovo odmítne, dílec se nezmění`, () => {
    const { f, id, side } = cabinet();
    const [blockId] = f.run('cabinet.editBoardOutline', { cabinetId: id, boardId: side().id });
    const d = Object.values(f.model.drafts).filter(
      (x) => x.owner.kind === 'block' && x.owner.blockId === blockId,
    );
    f.run('draft.delete', { draftIds: d.map((x) => x.id) });
    f.run('draft.create', {
      blockId,
      shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 100, y: 0 } },
      pen: null,
      lineType: null,
      color: null,
    });
    const r = f.editor.execute('cabinet.applyBoardOutline', { cabinetId: id, boardId: side().id });
    expect(r.ok).toBe(false);
    expect(side().outline).toBeUndefined();
  });

  it(`${P} 1: tah hrany obrys protáhne (body za středem), blok obrysu nejde smazat samostatně`, () => {
    const { f, id, side } = cabinet();
    const b0 = side();
    f.run('cabinet.setBoardOutline', {
      cabinetId: id,
      boardId: b0.id,
      contour: roundedSide(b0.length, b0.width),
    });
    f.run('cabinet.setBoard', { cabinetId: id, boardId: b0.id, width: b0.width - 100 });
    const e = boardOutlineEdges(side());
    expect(e.some((x) => x.bulge && Math.abs(x.a.y - (b0.width - 100)) < 0.01)).toBe(true);
    const [blockId] = f.run('cabinet.editBoardOutline', { cabinetId: id, boardId: b0.id });
    expect(f.editor.execute('block.delete', { blockId }).ok).toBe(false);
  });
});

describe(`${P} – profil hrany R3`, () => {
  it(`${P} 2: R3 na přední hraně police – řez zaoblený, výpis „hrana: R3 (přední)“`, () => {
    const { f, id, c, shelf } = cabinet();
    const [pid] = f.run('profile.create', { template: 'hrana-r3' });
    const b = shelf();
    const front = boardOutlineEdges(b).find((e) => e.name === 'přední');
    expect(front?.index).toBe(0);
    f.run('cabinet.setEdgeProfile', { cabinetId: id, boardId: b.id, edge: 0, profileId: pid });
    const pts = vertices(f.model, c(), b.id);
    // Přední líc (y = b.y) jen mezi z + 3 a z + t − 3; roh líce a horní plochy chybí.
    const face = pts.filter((p) => Math.abs(p.y - b.y) < 0.01);
    expect(face.length).toBeGreaterThan(0);
    expect(Math.min(...face.map((p) => p.z))).toBeCloseTo(b.z + 3, 0);
    expect(Math.max(...face.map((p) => p.z))).toBeCloseTo(b.z + b.thickness - 3, 0);
    const row = cabinetParts(f.model, c()).find((r) => r.boardIds.includes(b.id));
    expect(row?.note).toBe(`hrana: R3 (přední) ${b.length} mm`);
    expect(f.editor.execute('profile.delete', { profileId: pid }).ok).toBe(false);
  });

  it(`${P} 2: oblouk dostane profil hrany samostatně; seříznutý roh profil na hraně ponechá`, () => {
    const { f, id, side } = cabinet();
    const [pid] = f.run('profile.create', { template: 'hrana-r3' });
    const b0 = side();
    f.run('cabinet.setEdgeProfile', { cabinetId: id, boardId: b0.id, edge: 2, profileId: pid });
    f.run('cabinet.setBoardOutline', {
      cabinetId: id,
      boardId: b0.id,
      contour: roundedSide(b0.length, b0.width),
    });
    // Horní hrana (2) zkrácená obloukem zůstává 2, oblouk je 3.
    expect(side().edgeProfiles).toEqual({ 2: pid });
    const r = f.editor.execute('cabinet.setEdgeProfile', {
      cabinetId: id,
      boardId: b0.id,
      edge: 3,
      profileId: pid,
    });
    expect(r.ok).toBe(true);
    expect(side().edgeProfiles).toEqual({ 2: pid, 3: pid });
  });
});

describe(`${P} – profilový dílec`, () => {
  it(`${P} 3: lišta „sokl tvarovaný“ po levém boku, čele a pravém boku – pokosy 45°, výpis po kusech`, () => {
    const { f, id, c } = cabinet();
    const [pid] = f.run('profile.create', { template: 'sokl-tvarovany' });
    const [partId] = f.run('cabinet.addProfilePart', {
      cabinetId: id,
      profileId: pid,
      sides: ['left', 'front', 'right'],
      name: 'sokl',
    });
    expect(partId).toBe('p1');
    const rows = cabinetParts(f.model, c()).filter((r) => r.boardIds[0]?.startsWith('prof:'));
    expect(rows.map((r) => [r.name, r.length, r.width, r.thickness, r.note])).toEqual([
      ['sokl 1', 622, 100, 22, 'profil Sokl tvarovaný; pokos 45°'],
      ['sokl 2', 1080, 100, 22, 'profil Sokl tvarovaný; pokos 45° / 45°'],
      ['sokl 3', 622, 100, 22, 'profil Sokl tvarovaný; pokos 45°'],
    ]);
    // Lišta je vně skříně: před čelem a vlevo od levého boku.
    const pts = cabinetSolids(f.model, c())
      .filter((s) => s.boardId.startsWith('prof:p1:'))
      .flatMap((s) => s.faces.flat());
    expect(Math.min(...pts.map((p) => p.y))).toBeCloseTo(-22, 3);
    expect(Math.min(...pts.map((p) => p.x))).toBeCloseTo(-22, 3);
    f.run('cabinet.deleteProfilePart', { cabinetId: id, partId: 'p1' });
    expect(c().profileParts).toBeUndefined();
  });
});
