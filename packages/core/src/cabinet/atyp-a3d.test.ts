// Ohýbaná deska a lamely po dráze (navrh-atyp-a3d kap. 7 akceptační list, STAV-nabytek-atyp A3d Rozhodl Code):
// pult recepce z ukázky a3d (deska z obrysu, čelo podle obrysu, lamely na filcu) a samostatné případy.
import { describe, expect, it } from 'vitest';
import { boardOutlineEdges } from './board-edges.ts';
import { bentPieces, bentWarnings } from './bent-board.ts';
import { cabinetParts } from './parts.ts';
import { slatLayoutOf, slatWarnings } from './slat-clad.ts';
import { cabinetSolids } from './solids.ts';
import { drawCabinets } from './draw-view.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import type { Cabinet } from './types.ts';

const P = 'navrh-atyp-a3d 7';
const Q = Math.tan(Math.PI / 8);

/** Pult recepce jako v ukázce a3d (deska L z obrysu, čelo podle obrysu, lamely). */
function counter(slats = true) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 3025, height: 750, depth: 1575, plinth: 0, shelves: 0, doors: 0 },
  });
  const cid = id as string;
  const c = () => f.model.cabinets[cid] as Cabinet;
  const top = [...c().boards].filter((b) => b.orientation === 'flat').sort((a, b) => b.z - a.z)[0]!;
  f.run('cabinet.deleteBoards', {
    cabinetId: cid,
    boardIds: c()
      .boards.filter((b) => b !== top)
      .map((b) => b.id),
  });
  const outline = (r: number) => ({
    cabinetId: cid,
    boardId: top.id,
    contour: {
      points: [
        vec(0, 1575),
        vec(0, r),
        vec(r, 0),
        vec(3025, 0),
        vec(3025, 600),
        vec(600, 600),
        vec(600, 1575),
      ],
      bulges: [0, Q, 0, 0, 0, 0, 0],
    },
  });
  f.run('cabinet.setBoardOutline', outline(1025));
  const board = c().boards.find((b) => b.id === top.id)!;
  const arc = boardOutlineEdges(board).findIndex((e) => e.bulge > 0);
  f.run('cabinet.addBentBoard', {
    cabinetId: cid,
    follow: { boardId: top.id, from: arc - 1, to: arc + 1, offset: 25 },
    ...{ z: 140, height: 585, thickness: 18, name: 'čelo' },
  });
  if (slats)
    f.run('cabinet.addSlats', {
      cabinetId: cid,
      host: { kind: 'bent', id: 'o1' },
      layout: { kind: 'pitch', value: 40, justify: 'center' },
      supply: { kind: 'panels', width: 600, length: 2400 },
    });
  const bent = () => c().bentBoards![0]!;
  return { f, id: cid, c, bent, top: top.id, outline };
}

describe(`${P} – ohýbaná deska (A3d-1)`, () => {
  it(`${P} bod 1: čelo podle obrysu desky, odsazení 25 – rovně 550, oblouk R 1 000, rovně 2 000; 3D i půdorys`, () => {
    const { f, c, bent } = counter(false);
    const pieces = bentPieces(c(), bent());
    expect(pieces.map((p) => [p.kind, Math.round(p.length)])).toEqual([
      ['straight', 550],
      ['bent', 1571],
      ['straight', 2000],
    ]);
    expect(pieces[1]).toMatchObject({ radius: 1000, angle: 90 });
    const solids = cabinetSolids(f.model, c()).filter((s) => s.boardId.startsWith('bent:o1:'));
    const zs = solids.flatMap((s) => s.faces.flat().map((p) => p.z));
    expect([Math.min(...zs), Math.max(...zs)]).toEqual([140, 725]);
    const view = Object.values(f.model.views).find((v) => v.storeyId === c().storeyId)!;
    const plan = drawCabinets(f.model, view).filter((p) =>
      (p.source.role ?? '').startsWith('ohýbaná deska o1:'),
    );
    expect(plan).toHaveLength(3);
  });

  it(`${P} bod 2: výpis – LTD rovně, flexi MDF 2 × 9 s R / úhlem / líci; celý pás ohýbaný = jeden kus 4 121`, () => {
    const { f, id, c } = counter(false);
    const rows = () => cabinetParts(f.model, c()).filter((r) => r.name.startsWith('čelo'));
    expect(rows().map((r) => r.material)).toEqual(['LTD dub dekor', 'Flexi MDF', 'LTD dub dekor']);
    expect(rows()[1]!.note).toBe(
      'flexi MDF 2 × 9; R 1000 / 90°; vnější líc 1570,8, vnitřní 1542,5; tvar dle výkresu',
    );
    f.run('cabinet.setBentBoard', { cabinetId: id, id: 'o1', split: 'none' });
    expect(rows().map((r) => Math.round(r.length))).toEqual([4121]);
    // Pás s rovnými kusy není jeden oblouk: poloměr a úhel by platily jen pro jeho část.
    expect(bentPieces(c(), c().bentBoards![0]!)).toMatchObject([{ radius: null, angle: null }]);
    // Rozhodl Code A3d 1: delší než formát desky = hláška; zadaný maxPiece rozdělí na stejné díly.
    expect(rows()[0]!.note).toContain('delší než formát desky 2800');
    f.run('cabinet.setBentBoard', { cabinetId: id, id: 'o1', maxPiece: 2800 });
    expect(rows().map((r) => Math.round(r.length))).toEqual([2060, 2060]);
  });

  it(`${P} bod 3: oblouk pracovní desky R 800 – čelo i lamely jdou s ním, jeden krok Zpět vrátí obojí`, () => {
    const { f, c, bent, outline } = counter();
    const before = slatLayoutOf(f.model, c(), c().slatClads![0]!)!.positions.length;
    f.run('cabinet.setBoardOutline', outline(825));
    expect(bentPieces(c(), bent())[1]!.radius).toBe(800);
    const after = slatLayoutOf(f.model, c(), c().slatClads![0]!)!.positions.length;
    // Menší oblouk prodlouží rovné úseky (750 + R 800 + 2 200) – lamel přibude.
    expect(bentPieces(c(), bent()).map((p) => Math.round(p.length))).toEqual([750, 1257, 2200]);
    expect(after).toBeGreaterThan(before);
    f.editor.undo();
    expect(bentPieces(c(), bent())[1]!.radius).toBe(1000);
    expect(slatLayoutOf(f.model, c(), c().slatClads![0]!)!.positions.length).toBe(before);
  });

  it(`${P} bod 4: R 60 u flexi MDF (mez 100) – hláška u dílce i ve výpisu, dílec zůstane`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      ...{ width: 600, height: 700, depth: 500, plinth: 0, shelves: 0, doors: 0 },
    });
    f.run('cabinet.addBentBoard', {
      cabinetId: id,
      path: [
        { x: 0, y: 120, z: 0 },
        { x: 0, y: 60, z: 0 },
        { x: 60, y: 0, z: 0 },
        { x: 300, y: 0, z: 0 },
      ],
      arcs: [null, Q, null],
      height: 500,
      bend: { kind: 'flexMdf', layers: 2 },
    });
    const c = f.model.cabinets[id as string]!;
    expect(c.bentBoards).toHaveLength(1);
    expect(bentWarnings(f.model, c)[0]).toMatch(/poloměr R 42 pod mezí materiálu \(flexi MDF R 100\)/);
    const row = cabinetParts(f.model, c).find((r) => r.note.includes('pod mezí'));
    expect(row?.material).toBe('Flexi MDF');
  });
});

describe(`${P} – drobnosti výpisu z testů nábytku`, () => {
  it(`${P}: bod na rovné čáře kus nerozdělí, zalomení ano; pozice výpisu jdou po sobě i s lištou`, () => {
    const { f, id, c } = counter(false);
    const pts = [vec(0, 0), vec(700, 0), vec(1500, 0), vec(1500, 900)];
    f.run('cabinet.addBentBoard', {
      cabinetId: id,
      path: pts.map((p) => ({ ...p, z: 0 })),
      height: 400,
      name: 'lem',
    });
    const b = c().bentBoards!.find((x) => x.name === 'lem')!;
    expect(bentPieces(c(), b).map((p) => [p.kind, p.length])).toEqual([
      ['straight', 1500],
      ['straight', 900],
    ]);
    const before = cabinetParts(f.model, c()).length;
    f.run('cabinet.addProfilePart', {
      cabinetId: id,
      template: 'sokl-tvarovany',
      path: [
        { x: 0, y: 0, z: 0 },
        { x: 1000, y: 0, z: 0 },
      ],
    });
    const rows = cabinetParts(f.model, c());
    expect(rows).toHaveLength(before + 1);
    expect(rows.map((r) => r.position)).toEqual(rows.map((_, i) => i + 1));
  });

  it(`${P}: lamely z vlastního materiálu (Dřevo) mají ve výpisu dekor Dřevo, ne dekor role`, () => {
    const { f, id, c } = counter(false);
    const wood =
      Object.values(f.model.materials).find((m) => m.name === 'Dřevo')?.id ??
      f.run('material.addFromLibrary', { key: 'drevo' })[0];
    f.run('cabinet.addSlats', {
      cabinetId: id,
      host: { kind: 'bent', id: 'o1' },
      materialId: wood as string,
    });
    const row = cabinetParts(f.model, c()).find((r) => r.name === 'lamely – lamela')!;
    expect(row.decor).toBe('Dřevo');
  });
  it(`${P}: nákup panelů – gramatika dílů a upozornění na velký zbytek panelu`, () => {
    const s = { kind: 'panels', width: 600, length: 2750 } as const;
    const { f, id, c } = counter(false);
    f.run('cabinet.addSlats', { cabinetId: id, host: { kind: 'bent', id: 'o1' }, height: 1880, supply: s });
    const note = cabinetParts(f.model, c()).find((r) => r.name === 'lamely – lamela')!.note;
    expect(note).toContain('1 díl z panelu');
    expect(note).toContain('zbytek panelu 870');
  });
});

describe('STAV-nabytek-atyp / mezery recepce 3, bod 2 – dekor ohýbané desky', () => {
  it('STAV-nabytek-atyp / mezery recepce 3 2: bílá ohýbaná deska má ve výpisu dekor bílá a hranu, ne dub role', () => {
    const { f, id, c } = counter(false);
    const white = c().roles.carcass!.materialId!;
    f.run('cabinet.setBentBoard', { cabinetId: id, id: 'o1', materialId: white });
    const rows = cabinetParts(f.model, c()).filter((r) => r.boardIds[0]?.startsWith('bent:'));
    expect(rows).toHaveLength(3);
    expect(rows.map((r) => [r.decor, r.edge])).toEqual(Array(3).fill(['bílá', 'ABS 2 mm bílá']));
  });
});

describe(`${P} – lamely po dráze (A3d-2)`, () => {
  it(`${P} bod 5: lamely 27 × 13 po 40 na střed, filc 9 – 103 lamel délky 585, bm, m², panely`, () => {
    const { f, c } = counter();
    const rows = cabinetParts(f.model, c());
    const lam = rows.find((r) => r.name === 'lamely – lamela')!;
    expect([lam.count, lam.length, lam.width, lam.thickness]).toEqual([103, 585, 27, 13]);
    expect(lam.note).toBe(
      'profil Lamela 27 × 13; rozteč 40; celkem 60,3 bm; panely 600 × 2400: 2 ks (7 dílů 600 × 585, 4 díly z panelu)',
    );
    const felt = rows.find((r) => r.name === 'lamely – podklad')!;
    expect([felt.material, Math.round(felt.length), felt.note]).toEqual([
      'Filc akustický černý',
      4121,
      'filc 2,41 m²',
    ]);
    // 3D: každá lamela těleso + pás filcu po tětivách.
    const solids = cabinetSolids(f.model, c()).filter((s) => s.boardId.startsWith('slat:l1:'));
    expect(new Set(solids.map((s) => s.boardId)).size).toBe(104);
  });

  it(`${P} bod 6: pevný počet 80 – skutečná rozteč; největší rozteč 45 – rovnoměrně, rozteč ≤ 45`, () => {
    const { f, id, c } = counter();
    const lay = () => slatLayoutOf(f.model, c(), c().slatClads![0]!)!;
    f.run('cabinet.setSlats', { cabinetId: id, id: 'l1', layout: { kind: 'count', value: 80 } });
    expect(lay().positions).toHaveLength(80);
    expect(lay().pitch).toBeCloseTo((4135.0 - 27) / 79, 0);
    f.run('cabinet.setSlats', { cabinetId: id, id: 'l1', layout: { kind: 'maxPitch', value: 45 } });
    expect(lay().pitch).toBeLessThanOrEqual(45);
    expect(lay().pitch).toBeGreaterThan(44);
  });

  it(`${P} bod 7: vydutý oblouk R 150 – při rozteči 29 hláška „dotýkají“, při 40 ne; lamely na líci dvířek`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      ...{ width: 600, height: 720, depth: 560, plinth: 0, shelves: 0, doors: 1 },
    });
    const cid = id as string;
    // Dráha s vydutým obloukem (střed na straně lamel = vpravo od směru): po směru hodin.
    f.run('cabinet.addSlats', {
      cabinetId: cid,
      host: {
        kind: 'path',
        path: [
          { x: 0, y: 0, z: 0 },
          { x: 300, y: 0, z: 0 },
        ],
        arcs: [-1],
      },
      height: 400,
      layout: { kind: 'pitch', value: 29 },
    });
    const c = () => f.model.cabinets[cid]!;
    expect(slatWarnings(f.model, c())).toEqual([
      'lamely: lamely se vpředu dotýkají (vydutý oblouk – zvětši rozteč)',
    ]);
    f.run('cabinet.setSlats', { cabinetId: cid, id: 'l1', layout: { kind: 'pitch', value: 40 } });
    expect(slatWarnings(f.model, c())).toEqual([]);
    const door = c().boards.find((b) => b.role === 'door')!;
    f.run('cabinet.addSlats', {
      cabinetId: cid,
      host: { kind: 'board', id: door.id, face: 'front' },
      layout: { kind: 'count', value: 12 },
      backing: null,
    });
    const r = slatLayoutOf(f.model, c(), c().slatClads![1]!)!;
    expect(r.positions).toHaveLength(12);
    expect(r.pitch).toBeCloseTo((door.length - 27) / 11, 1);
  });

  it(`${P}: smazání ohýbané desky smaže i lamely na ní (hláška)`, () => {
    const { f, id, c } = counter();
    const r = f.editor.execute('cabinet.deleteBentBoard', { cabinetId: id, id: 'o1' });
    expect(r.ok && r.notes).toEqual(['Smazány i lamely na desce: lamely']);
    expect(c().bentBoards).toBeUndefined();
    expect(c().slatClads).toBeUndefined();
  });
});
