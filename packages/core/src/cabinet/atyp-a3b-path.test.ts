// Profilový dílec po křivce (A3b rozšíření, STAV-nabytek-atyp A3b Rozhodl Code 10–13): dráha s oblouky
// v půdorysu i ve svislé rovině, z okna Editoru 2D, kusy jen v ostrých lomech, výpis rozvinutou délkou.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetParts } from './parts.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

const P = 'navrh-atyp-nabytek-2 / A3b dráha';
const Q = Math.tan(Math.PI / 8);

function cabinet() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1000, height: 900, depth: 600, plinth: 0, shelves: 0, doors: 0 },
  });
  const cid = id as string;
  const c = () => f.model.cabinets[cid] as Cabinet;
  const rows = () => cabinetParts(f.model, c()).filter((r) => r.boardIds[0]?.startsWith('prof:'));
  const pts = (part = 'p1') =>
    cabinetSolids(f.model, c())
      .filter((s) => s.boardId.startsWith(`prof:${part}:`))
      .flatMap((s) => s.faces.flat());
  return { f, id: cid, c, rows, pts };
}

describe(`${P} – oblouky a křivky`, () => {
  it(`${P} 10: půlkruh před čelem v půdorysu – jeden kus, rozvinutá délka, „tvar dle výkresu“`, () => {
    const { f, id, rows, pts } = cabinet();
    // Půlkruh R 500 od levého k pravému rohu čela, vyboulený dopředu (záporné y).
    f.run('cabinet.addProfilePart', {
      cabinetId: id,
      template: 'sokl-tvarovany',
      path: [
        { x: 0, y: 0, z: 0 },
        { x: 1000, y: 0, z: 0 },
      ],
      arcs: [1],
      name: 'oblouk',
    });
    const r = rows();
    expect(r).toHaveLength(1);
    // Profil 22 mm vně (vpravo od směru = ven z oblouku): dlouhá strana π · 522.
    expect(r[0]?.length).toBeCloseTo(Math.PI * 522, -1);
    expect(r[0]?.note).toBe('profil Sokl tvarovaný; tvar dle výkresu');
    const p = pts();
    expect(Math.min(...p.map((q) => q.y))).toBeCloseTo(-522, 0);
  });

  it(`${P} 10: úsečka s tečným obloukem plynule (jeden kus), ostrý lom = dva kusy s pokosem`, () => {
    const { f, id, rows } = cabinet();
    const base = { cabinetId: id, template: 'sokl-tvarovany' };
    const p3 = (x: number, y: number) => ({ x, y, z: 0 });
    // Úsečka po čele a čtvrtkruh R 200 dozadu napravo – tečně navazuje.
    f.run('cabinet.addProfilePart', {
      ...base,
      path: [p3(0, 0), p3(800, 0), p3(1000, 200)],
      arcs: [null, Q],
    });
    expect(rows()).toHaveLength(1);
    // Totéž s ostrým lomem (úsečka místo oblouku) = dva kusy s pokosem 22,5°.
    f.run('cabinet.setProfilePart', {
      cabinetId: id,
      partId: 'p1',
      path: [p3(0, 0), p3(800, 0), p3(1000, 200)],
    });
    expect(rows().map((r) => r.note)).toEqual([
      'profil Sokl tvarovaný; pokos 22,5°',
      'profil Sokl tvarovaný; pokos 22,5°',
    ]);
  });

  it(`${P} 10: uzavřená kružnice – prstenec bez pokosu, „uzavřená“`, () => {
    const { f, id, rows } = cabinet();
    f.run('cabinet.addProfilePart', {
      cabinetId: id,
      template: 'sokl-tvarovany',
      path: [
        { x: 300, y: 300, z: 900 },
        { x: 700, y: 300, z: 900 },
      ],
      arcs: [1, 1],
      closed: true,
    });
    expect(rows().map((r) => r.note)).toEqual(['profil Sokl tvarovaný; uzavřená; tvar dle výkresu']);
  });

  it(`${P} 11: dráha v rovině čela – profil vystupuje dopředu z líce čela`, () => {
    const { f, id, pts } = cabinet();
    // Oblouk na čele: zleva doprava ve výšce 400, vyboulený nahoru (v pohledu zepředu proti směru hodin = dolů,
    // proto záporné vyboulení).
    f.run('cabinet.addProfilePart', {
      cabinetId: id,
      template: 'sokl-tvarovany',
      plane: 'front',
      path: [
        { x: 100, y: 0, z: 400 },
        { x: 900, y: 0, z: 400 },
      ],
      arcs: [-0.3],
    });
    const p = pts();
    // Nahoru profilu = k divákovi čela (−y): sokl 22 × 100 vystoupí výškou 100 mm před líc.
    expect(Math.min(...p.map((q) => q.y))).toBeCloseTo(-100, 3);
    expect(Math.max(...p.map((q) => q.y))).toBeCloseTo(0, 3);
    expect(Math.max(...p.map((q) => q.z))).toBeGreaterThan(500);
  });
});

describe(`${P} – kreslení v okně Editoru 2D`, () => {
  it(`${P} 12: Nakreslit dráhu založí blok Dráha lišty, Hotovo uloží úsečku s obloukem`, () => {
    const { f, id, c, rows } = cabinet();
    f.run('cabinet.addProfilePart', { cabinetId: id, template: 'sokl-tvarovany', sides: ['front'] });
    const [blockId] = f.run('cabinet.editProfilePath', { cabinetId: id, partId: 'p1' });
    expect(f.model.blocks[blockId as string]).toMatchObject({ purpose: 'profilePath', units: 'model' });
    const drafts = () =>
      Object.values(f.model.drafts).filter((d) => d.owner.kind === 'block' && d.owner.blockId === blockId);
    expect(drafts()).toHaveLength(1);
    // Kresba nahrazená čarou a obloukem (tečně navazují).
    f.run('draft.delete', { draftIds: drafts().map((d) => d.id) });
    const shape = (kind: string, rest: object) => ({
      blockId,
      shape: { kind, ...rest },
      pen: null,
      lineType: null,
      color: null,
    });
    f.run('draft.create', shape('line', { a: { x: 0, y: 0 }, b: { x: 800, y: 0 } }));
    f.run(
      'draft.create',
      shape('arc', { center: { x: 800, y: 200 }, radius: 200, start: -Math.PI / 2, end: 0 }),
    );
    f.run('cabinet.applyProfilePath', { cabinetId: id, partId: 'p1' });
    const part = c().profileParts?.[0];
    expect(part?.arcs?.some((k) => k && Math.abs(k - Q) < 1e-6)).toBe(true);
    expect(rows()).toHaveLength(1);
    // Druhé otevření kresbu nechá (odpovídá liště).
    expect(f.run('cabinet.editProfilePath', { cabinetId: id, partId: 'p1' })).toEqual([]);
  });

  it(`${P} 12: dva nenavazující tahy – Hotovo odmítne, lišta se nezmění; blok nejde smazat samostatně`, () => {
    const { f, id, c } = cabinet();
    f.run('cabinet.addProfilePart', { cabinetId: id, template: 'sokl-tvarovany', sides: ['front'] });
    const [blockId] = f.run('cabinet.editProfilePath', { cabinetId: id, partId: 'p1' });
    const before = c().profileParts?.[0]?.path;
    f.run('draft.create', {
      blockId,
      shape: { kind: 'line', a: { x: 0, y: 300 }, b: { x: 100, y: 300 } },
      pen: null,
      lineType: null,
      color: null,
    });
    const r = f.editor.execute('cabinet.applyProfilePath', { cabinetId: id, partId: 'p1' });
    expect(r.ok).toBe(false);
    expect(r.ok ? '' : r.error.message).toMatch(/jeden navazující tah/);
    expect(c().profileParts?.[0]?.path).toEqual(before);
    expect(f.editor.execute('block.delete', { blockId }).ok).toBe(false);
  });

  it(`${P} 13: jiná rovina – výchozí vodorovná dráha po čele, Editor 2D v souřadnicích čela`, () => {
    const { f, id, c } = cabinet();
    f.run('cabinet.addProfilePart', { cabinetId: id, template: 'sokl-tvarovany', sides: ['front'] });
    f.run('cabinet.editProfilePath', { cabinetId: id, partId: 'p1', plane: 'front' });
    const part = c().profileParts?.[0];
    expect(part?.plane).toBe('front');
    expect(part?.path.map((q) => q.z)).toEqual([450, 450]);
  });

  it(`${P} 13: nové body bez plane – lišta zůstane v rovině, kde byla (kontrola rozdílu)`, () => {
    const { f, id, c } = cabinet();
    f.run('cabinet.addProfilePart', { cabinetId: id, template: 'sokl-tvarovany', sides: ['front'] });
    f.run('cabinet.setProfilePart', { cabinetId: id, partId: 'p1', plane: 'front' });
    f.run('cabinet.setProfilePart', {
      cabinetId: id,
      partId: 'p1',
      path: [
        { x: 0, y: 0, z: 300 },
        { x: 1000, y: 0, z: 300 },
      ],
      arcs: [-0.2],
    });
    expect(c().profileParts?.[0]?.plane).toBe('front');
  });
});
