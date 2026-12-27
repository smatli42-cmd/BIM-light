// AI scénář – dílce z obrysu, profil hrany a profilový dílec (navrh-atyp-nabytek-2 kap. 5 A3 body 2–4 a 8):
// jen JSON voláními skříň s bočnicí seříznutou obloukem R 200 (cabinet.setBoardOutline), police s hranou R3
// (profile.create hrana-r3, cabinet.boardEdges, cabinet.setEdgeProfile), tvarovaný sokl kolem skříně
// (cabinet.addProfilePart) a kontrola výpisem cabinet.parts.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'navrh-atyp-nabytek-2 A3b';

interface Edges {
  boards: {
    id: string;
    name: string;
    orientation: string;
    size: { length: number; width: number };
    edges: { index: number; name: string; arc: boolean; profile?: string }[];
    corners: { index: number; name: string; radius: number; max: number }[];
  }[];
  profileParts: { id: string; segments: { length: number; cuts: number[]; curved: boolean }[] }[];
}
interface Parts {
  parts: { name: string; length: number; width: number; note: string; boardIds: string[] }[];
}

describe(`AI scénář: ${P}`, () => {
  it(`${P} 8: tvarovaná bočnice, police s R3 a tvarovaný sokl jen příkazy z registru`, () => {
    const c = start();
    const [left] = room(c);
    const id = must(
      c.ai.call<string[]>('cabinet.create', {
        wallId: left,
        point: { x: 200, y: 1200 },
        ...{ width: 900, height: 2000, depth: 580, plinth: 0, shelves: 2, doors: 0 },
      })[0],
    );
    const edges = () => c.ai.call<Edges>('cabinet.boardEdges', { cabinetId: id });
    const side = must(edges().boards.find((b) => b.orientation === 'side' && b.name.includes('lev')));
    const { length: l, width: w } = side.size;
    c.ai.call('cabinet.setBoardOutline', {
      cabinetId: id,
      boardId: side.id,
      contour: {
        points: [
          { x: 0, y: 0 },
          { x: l, y: 0 },
          { x: l, y: w },
          { x: 200, y: w },
          { x: 0, y: w - 200 },
        ],
        bulges: [0, 0, 0, 0.4142, 0],
      },
    });
    expect(must(edges().boards.find((b) => b.id === side.id)).edges.map((e) => e.name)).toEqual([
      'dolní',
      'zadní',
      'horní',
      'oblouk',
      'přední',
    ]);
    // Police: přední hrana z dotazu, profil R3 ze šablony.
    const [r3] = c.ai.call<string[]>('profile.create', { template: 'hrana-r3' });
    const shelf = must(edges().boards.find((b) => b.orientation === 'flat' && b.name.includes('polic')));
    const front = must(shelf.edges.find((e) => e.name === 'přední'));
    c.ai.call('cabinet.setEdgeProfile', {
      cabinetId: id,
      boardId: shelf.id,
      edge: front.index,
      profileId: r3,
    });
    // Zaoblené přední rohy police číslem (průchod nábytkem 3).
    const corners = () => must(edges().boards.find((b) => b.id === shelf.id)).corners;
    const front2 = corners().filter((x) => x.name.includes('přední'));
    c.ai.call('cabinet.roundCorners', {
      ...{ cabinetId: id, boardId: shelf.id, radius: 40, corners: front2.map((x) => x.index) },
    });
    expect(corners().map((x) => x.radius)).toEqual(
      corners().map((x) => (x.name.includes('přední') ? 40 : 0)),
    );
    c.ai.call('cabinet.roundCorners', { cabinetId: id, boardId: shelf.id, radius: 0 });
    // Tvarovaný sokl po levém boku, čele a pravém boku.
    const [sokl] = c.ai.call<string[]>('profile.create', { template: 'sokl-tvarovany' });
    c.ai.call('cabinet.addProfilePart', {
      cabinetId: id,
      profileId: sokl,
      sides: ['left', 'front', 'right'],
      name: 'sokl',
    });
    expect(must(edges().profileParts[0]).segments.map((s) => s.cuts)).toEqual([
      [0, 45],
      [45, 45],
      [45, 0],
    ]);
    const parts = must(c.ai.call<Parts[]>('cabinet.parts', { cabinetId: id })[0]).parts;
    expect(must(parts.find((r) => r.boardIds.includes(side.id))).note).toBe('tvar dle výkresu');
    expect(must(parts.find((r) => r.boardIds.includes(shelf.id))).note).toMatch(
      /^hrana: R3 \(přední\) \d+ mm$/,
    );
    expect(parts.filter((r) => r.name.startsWith('sokl')).map((r) => r.length)).toEqual([602, 944, 602]);
  });

  it(`${P} dráha: ozdobná lišta po oblouku před čelem recepce a dráha z kresby bloku jen příkazy`, () => {
    const c = start();
    const [left] = room(c);
    const id = must(
      c.ai.call<string[]>('cabinet.create', {
        wallId: left,
        point: { x: 200, y: 1200 },
        ...{ width: 1600, height: 1100, depth: 600, plinth: 0, shelves: 0, doors: 0 },
      })[0],
    );
    const edges = () => c.ai.call<Edges>('cabinet.boardEdges', { cabinetId: id });
    // Oblouk v půdorysu pod deskou: zleva doprava po čele, vyboulený dopředu o 200 mm.
    c.ai.call('cabinet.addProfilePart', {
      cabinetId: id,
      template: 'sokl-tvarovany',
      path: [
        { x: 0, y: 0, z: 1000 },
        { x: 1600, y: 0, z: 1000 },
      ],
      arcs: [0.25],
      name: 'ozdobná lišta',
      role: 'cover',
    });
    expect(must(edges().profileParts[0]).segments).toMatchObject([{ curved: true, cuts: [0, 0] }]);
    // Totéž z kresby: blok Dráha lišty, čára a oblouk, Hotovo = cabinet.applyProfilePath.
    const [blockId] = c.ai.call<string[]>('cabinet.editProfilePath', { cabinetId: id, partId: 'p1' });
    c.ai.call('draft.create', {
      blockId,
      shape: { kind: 'line', a: { x: 1600, y: 0 }, b: { x: 1600, y: 400 } },
      pen: null,
      lineType: null,
      color: null,
    });
    c.ai.call('cabinet.applyProfilePath', { cabinetId: id, partId: 'p1' });
    // Oblouk a ostrý lom na pravém boku = dva kusy, mezi nimi pokos.
    const segs = must(edges().profileParts[0]).segments;
    expect(segs.map((s) => s.curved)).toEqual([true, false]);
    const parts = must(c.ai.call<Parts[]>('cabinet.parts', { cabinetId: id })[0]).parts;
    expect(parts.find((r) => r.name === 'ozdobná lišta 1')?.note).toMatch(/tvar dle výkresu/);
  });
});
