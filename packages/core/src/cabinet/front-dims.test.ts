// Čitelnost kót a skrytých hran na čele kusu (průchod výkresem kusu 27. 12. 2026): komoda se zásuvkami, pult, stůl.
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import { vec } from '../geometry/index.ts';
import { pieceViewIds } from '../piece-drawing/names.ts';
import { pieceSheetBox } from '../piece-drawing/sheet-box.ts';
import { drawSection } from '../section/draw.ts';
import { effectiveFrame } from '../section/frame.ts';
import { numberClashes } from '../testing/dim-numbers.ts';
import { fixture } from '../testing/fixture.ts';
import { sceneEditor } from '../testing/scene-editor.ts';
import { drawCabinetSectionDims, viewAutoDims } from './section-dims.ts';

const T = 'výkres kusu 27. 12. 2026';
type F = ReturnType<typeof fixture>;

/** Kóty pohledu: klíč řady → délky v pořadí po výkrese. */
function rows(f: F, sid: Id) {
  const s = f.model.sections[sid]!;
  const out: Record<string, (number | string)[]> = {};
  for (const d of viewAutoDims(f.model, s, effectiveFrame(f.model.sectionPresets, s)))
    (out[d.key.split('/')[0]!] ??= []).push(d.text ?? Math.round(d.vertical ? d.b.y - d.a.y : d.b.x - d.a.x));
  return out;
}

const views = (f: F, id: Id) => {
  f.run('pieceDrawing.create', { targetId: id });
  return pieceViewIds(f.model, id);
};

function chest(drawers: [number, number] = [3, 4]) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: vec(0, 0), doors: 0, shelves: 0 },
    ...{ width: 1800, height: 450, depth: 400 },
  }) as [Id];
  f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols', count: 3 });
  f.run('cabinet.setSpace', { cabinetId: id, path: [0], front: 'drawers', drawers: drawers[0] });
  f.run('cabinet.setSpace', { cabinetId: id, path: [2], front: 'drawers', drawers: drawers[1] });
  return { f, id };
}

const hiddenIds = (f: F, sid: Id) =>
  new Set(
    drawSection(f.model, sid).primitives.flatMap((p) =>
      p.source.role?.startsWith('skrytý dílec ') ? [p.source.role.slice('skrytý dílec '.length)] : [],
    ),
  );

describe(`${T} – komoda se zásuvkami`, () => {
  it(`${T} / 1: čelo kótuje jen čela zásuvek a korpus, ne vnitřek zásuvek ani spáry; každý sloupec zásuvek má svou řadu`, () => {
    const { f, id } = chest();
    const r = rows(f, views(f, id).front!);
    expect(r['čelo:dílce-š']).toEqual([18, 576, 18, 576, 18, 576, 18]);
    expect(r['čelo:dílce-v']).toEqual([18, 414, 18]);
    expect(r['čelo:čela-v']?.map(Number).filter((x) => x < 90)).toEqual([]);
    expect(r['čelo:čela-v']).toHaveLength(7);
    expect(r['čelo:celková-š']).toEqual([1800]);
    expect(r['čelo:celková-v']).toEqual([450]);
  });

  it(`${T} / 1: stejně dělené sloupce mají řadu jednou; „1/n“ jen když čela vyplní celou šířku`, () => {
    const { f, id } = chest([3, 3]);
    const r = rows(f, views(f, id).front!);
    expect(r['čelo:čela-v']).toHaveLength(3);
    expect(r['čelo:čela-š']?.every((x) => typeof x === 'number')).toBe(true);
  });

  it(`${T} / 1: skříňka celá za zásuvkami má svisle jen čela, sokl a celek`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      ...{ storeyId: f.storeyId, point: vec(0, 0), doors: 0, shelves: 0, plinth: 80 },
      ...{ width: 800, height: 800, depth: 400 },
    }) as [Id];
    f.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'drawers', drawers: 3 });
    const r = rows(f, views(f, id).front!);
    expect(r['čelo:dílce-v']).toBeUndefined();
    expect(r['čelo:čela-v']).toHaveLength(4);
    expect(r['čelo:čela-v']?.[0]).toBe(80);
  });

  it.each([10, 20, 25])(`${T} / 1: čísla se v žádném pohledu ani řezu komody nekryjí, 1 : %i`, (scale) => {
    const { f, id } = chest();
    for (const sid of Object.values(views(f, id)).filter((x) => x && f.model.sections[x]) as Id[]) {
      const s = { ...f.model.sections[sid]!, scale };
      const ps = drawCabinetSectionDims(f.model, s, effectiveFrame(f.model.sectionPresets, s));
      expect([s.name, numberClashes(ps, scale)]).toEqual([s.name, []]);
    }
  });

  it(`${T} / 1: kóta, kterou uživatel smazal, zůstane smazaná (stejný klíč úseku jako dřív)`, () => {
    const { f, id } = chest();
    const sid = views(f, id).front!;
    f.run('cabinet.hideAutoDims', { cabinetId: id, keys: ['čelo:dílce-š/0'] });
    expect(rows(f, sid)['čelo:dílce-š']).toEqual([576, 18, 576, 18, 576, 18]);
  });
});

describe(`${T} – pult`, () => {
  function counter(face: 'front' | 'back') {
    const f = fixture();
    const [id] = f.run('cabinet.createFromTemplate', {
      ...{ storeyId: f.storeyId, point: vec(0, 0), template: 'counter' },
    }) as [Id];
    const board = f.model.cabinets[id]!.boards.find((b) => b.name === 'čelní deska')!;
    f.run('cabinet.addSlats', { cabinetId: id, host: { kind: 'board', id: board.id, face } });
    return { f, id };
  }

  it(`${T} / 2: lamely za čelní deskou ani zásuvky za čely se na čele nekreslí čárkovaně`, () => {
    const { f, id } = counter('back');
    const v = views(f, id);
    const c = f.model.cabinets[id]!;
    const boxes = new Set(c.boards.filter((b) => b.role === 'drawerBox').map((b) => b.id));
    const seen = [...hiddenIds(f, v.front!)];
    expect(seen.filter((x) => x.startsWith('slat:') || boxes.has(x))).toEqual([]);
  });

  it(`${T} / 2: čelo pultu má šířky přihrádek 450 a 1296`, () => {
    const { f, id } = counter('front');
    expect(rows(f, views(f, id).front!)['čelo:dílce-š']).toEqual([18, 450, 18, 1296, 18]);
  });

  it(`STAV-nabytek 112 / 2: police za dvířky zůstává na čele čárkovaně`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      ...{ storeyId: f.storeyId, point: vec(0, 0), doors: 2, shelves: 2 },
      ...{ width: 800, height: 1500, depth: 400 },
    }) as [Id];
    const shelf = f.model.cabinets[id]!.boards.find((b) => b.role === 'shelfAdjustable')!;
    expect(hiddenIds(f, views(f, id).front!)).toContain(shelf.id);
  });
});

describe(`${T} – stůl`, () => {
  it(`${T} / 3: čelo stolu má šířku, výšku, nohu a přesah desky; celková míra leží pod stolem`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.createTable', {
      ...{ storeyId: f.storeyId, point: vec(0, 0), shape: 'rect', base: 'legs' },
      ...{ width: 1400, depth: 800, height: 750, template: 'rhs-60x30' },
    }) as [Id];
    const sid = views(f, id).front!;
    const r = rows(f, sid);
    expect(r['čelo:celková-š']).toEqual([1400]);
    expect(r['čelo:celková-v']).toEqual([750]);
    expect(r['čelo:dílce-v']).toEqual([725, 25]);
    const w = r['čelo:dílce-š'] as number[];
    expect(w).toHaveLength(5);
    expect(w.reduce((a, b) => a + b, 0)).toBe(1400);
    expect([w[0], w[1]]).toEqual([w[4], w[3]]);
    const s = f.model.sections[sid]!;
    const across = viewAutoDims(f.model, s, effectiveFrame(f.model.sectionPresets, s)).filter(
      (d) => !d.vertical,
    );
    expect(across.every((d) => d.a.y < 0)).toBe(true);
  });

  it(`${T} / 3: celkové kóty kusu z volných dílů (pult knihovny s ohýbanou deskou) leží vně kresby`, () => {
    const m = sceneEditor('pult-knihovna').editor.model;
    const s = Object.values(m.sections).find((x) => x.name.endsWith('řez B'))!;
    const f = effectiveFrame(m.sectionPresets, s);
    const box = pieceSheetBox(m, s, f)!;
    const flat = viewAutoDims(m, s, f).filter((d) => !d.vertical);
    expect(flat.length).toBeGreaterThan(0);
    for (const d of flat) expect(d.a.y).toBeLessThan(box.z0);
  });
});
