// Výběr nohou, lubů, sloupu, vlastní podnože a lišt klikem v editoru (připomínka uživatele 2026-12-26: „na nohy nejde
// kliknout“): čelo, řez, půdorys; ve 3D rozhoduje převod tělesa na výběr.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { editorBoardsAt } from './editor-pick.ts';
import { editorBoardRects } from './editor-view.ts';
import { cabinetFrame, toPlan } from './frame.ts';
import { partPickId, pickedPartBox, pickedProfilePart, partSolidIds } from './part-pick.ts';
import { viewMap } from './user-dims.ts';
import type { Cabinet } from './types.ts';

const P = 'nohy stolu 1';

function table(more: object = {}) {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: vec(2000, 1000), angle: 30 };
  const [id] = f.run('cabinet.createTable', { ...at, width: 1600, depth: 800, height: 750, ...more });
  const c = () => f.model.cabinets[id as string] as Cabinet;
  const part = (gen: string) => `prof:${c().profileParts!.find((p) => p.gen === gen)!.id}`;
  /** Díly pod bodem vlastní soustavy pohledu. */
  const at2 = (view: 'front' | 'section' | 'plan', x: number, y: number) =>
    editorBoardsAt(f.model, c(), view, viewMap(f.model, c(), view).to({ x, y }), 1);
  return { f, id: id as string, c, part, at: at2 };
}

describe(P, () => {
  it(`${P}: noha a lub v čele, řezu a půdorysu; pod nohou v půdorysu je další klik deska`, () => {
    const t = table();
    expect(t.at('front', 70, 300)[0]).toBe(t.part('table:leg:fl'));
    expect(t.at('front', 800, 700)[0]).toBe(t.part('table:rail:front'));
    expect(t.at('front', 800, 300)).toEqual([]);
    // Řez uprostřed se dívá doprava: přední pravá noha.
    expect(t.at('section', 70, 300)[0]).toBe(t.part('table:leg:fr'));
    const top = t.c().boards[0]!.id;
    expect(t.at('plan', 1530, 730)).toEqual([t.part('table:leg:br'), top]);
    expect(t.at('plan', 800, 400)).toEqual([top]);
  });

  it(`${P}: sloup, patka i vlastní podnož; mimo obrys rámu X se podnož nevybere`, () => {
    const col = table({ base: 'pedestal' });
    expect(col.at('front', 800, 400)[0]).toBe(col.part('table:column'));
    expect(col.at('front', 700, 2)[0]).toBe(col.c().boards.find((b) => b.gen === 'table:foot')!.id);
    const x = table({ basePart: { template: 'x-frame' } });
    // Řez uprostřed se dívá na druhou podnož: rám je X, dole uprostřed je prázdno.
    const box = pickedPartBox(x.f.model, x.c(), 'base:2')!;
    expect(box.dy).toBeGreaterThan(500);
    expect(x.at('section', box.y + box.dy / 2, box.dz / 2)[0]).toBe('base:2');
    expect(x.at('section', box.y + box.dy / 2, box.dz * 0.15)).toEqual([]);
    expect(x.at('front', 90, 300)[0]).toBe('base:1');
    const ring = editorBoardRects(x.f.model, x.c(), 'front').find((r) => r.boardId === 'base:1');
    expect(ring?.ring).toHaveLength(4);
  });

  it(`${P}: lišta skříně se vybere celá, i když má víc kusů, a uvnitř jejího obalu nepřekáží`, () => {
    const f = fixture();
    const at = { storeyId: f.storeyId, point: vec(0, 0), width: 600, height: 720, depth: 500 };
    const [id] = f.run('cabinet.create', at);
    const sides = ['left', 'front', 'right'];
    f.run('cabinet.addProfilePart', { cabinetId: id, template: 'sokl-tvarovany', sides, z: 0 });
    const c = f.model.cabinets[id as string] as Cabinet;
    const own = `prof:${c.profileParts![0]!.id}`;
    const pick = (view: 'front' | 'plan', x: number, y: number) =>
      editorBoardsAt(f.model, c, view, viewMap(f.model, c, view).to({ x, y }), 0);
    expect(pick('front', 300, 20)[0]).toBe(own);
    expect(pick('plan', 300, 250)).not.toContain(own);
    expect(pick('plan', -5, 250)).toContain(own);
    expect(partSolidIds(f.model, c, own)).toHaveLength(3);
  });

  it(`${P}: převod tělesa na výběr a zpět, smazaný díl ve výběru nezůstane`, () => {
    const t = table();
    const leg = t.part('table:leg:fl');
    expect(partPickId(`${leg}:0`)).toBe(leg);
    expect(partPickId('d1')).toBeNull();
    expect(partSolidIds(t.f.model, t.c(), leg)).toEqual([`${leg}:0`]);
    expect(pickedProfilePart(t.c(), leg)?.gen).toBe('table:leg:fl');
    expect(pickedPartBox(t.f.model, t.c(), leg)).toMatchObject({ dx: 40, dy: 40, dz: 725 });
    expect(pickedPartBox(t.f.model, t.c(), 'prof:p99')).toBeNull();
    expect(toPlan(cabinetFrame(t.f.model, t.c()), 0, 0)).toEqual({ x: 2000, y: 1000 });
  });
});
