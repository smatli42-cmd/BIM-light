// Sestava a skříň na jiném podlaží, výkres kopie a sokl v líci čel (revize 2026-12-24 RN-6, RN-7, RN-11).
import { describe, expect, it } from 'vitest';
import { dragPlinthSetback, plinthSetbackGrip } from './shared-setback.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { fixture } from '../testing/fixture.ts';

const BOX = { width: 600, height: 870, depth: 560, plinth: 100 };
const cabAt = (f: ReturnType<typeof fixture>, x: number, y = 0, extra: object = {}) =>
  f.run('cabinet.create', { storeyId: f.storeyId, ...BOX, point: { x, y }, ...extra })[0] as string;

describe('navrh-atyp-nabytek-2 3.11: kopie na podlaží a výkres kopie', () => {
  it('základ 4: upravená kopie skříně dostane vlastní výkres kusu', () => {
    const f = fixture();
    const id = cabAt(f, 0);
    f.run('pieceDrawing.create', { targetId: id });
    const [copy] = f.run('selection.copy', { cabinetIds: [id], vector: { x: 9000, y: 0 } });
    f.run('cabinet.setCorpus', { cabinetId: copy, width: 700 });
    f.run('pieceDrawing.create', { targetId: copy });
    expect(Object.values(f.model.pieceDrawings).map((d) => d.targetId)).toEqual([id, copy]);
  });
  it('základ 4: sokl tažený na líc čel se zapíše', () => {
    const f = fixture();
    const ids = [0, 600].map((x) => cabAt(f, x, 0, { doors: 1 }));
    const [aid] = f.run('assembly.create', { memberIds: ids });
    const [pl] = f.run('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth' }) as [string];
    const g = plinthSetbackGrip(f.model, pl);
    let hit = null;
    for (let y = (g?.y ?? 0) - 60; y < (g?.y ?? 0) + 60 && hit?.snap?.label !== 'líc čel'; y++)
      hit = dragPlinthSetback(f.model, pl, y, { tol: 1 });
    expect(hit?.snap?.label).toBe('líc čel');
    expect(hit?.error).toBeNull();
    const r = f.editor.execute('assembly.updateSharedPart', hit?.params);
    expect(r.ok ? 'zapsáno' : `${hit?.overhang}: ${r.error.message}`).toBe('zapsáno');
  });
  it('základ 4: po smazání originálu a jeho podlaží zůstane kopie sestavy celá', () => {
    const f = fixture();
    const ids = [cabAt(f, 0), cabAt(f, 600)];
    f.run('assembly.create', { memberIds: ids });
    const [sid] = f.run('storey.duplicate', { storeyId: f.storeyId });
    f.run('selection.delete', { cabinetIds: ids });
    const r = f.editor.execute('storey.delete', { storeyId: f.storeyId });
    expect(r.ok ? 'smazáno' : r.error.message).toBe('smazáno');
    const a = Object.values(f.model.furnitureAssemblies)[0];
    expect(checkIntegrity(f.model, { errorsOnly: true })).toEqual([]);
    expect(a?.storeyId).toBe(sid);
  });
  it('základ 4: společný díl přidaný kopii sestavy na jiném podlaží leží na jejím podlaží', () => {
    const f = fixture();
    const ids = [0, 600].map(
      (x) =>
        f.run('cabinet.create', {
          storeyId: f.storeyId,
          point: { x, y: 0 },
          ...{ width: 600, height: 870, depth: 560, plinth: 100 },
        })[0] as string,
    );
    const [aid] = f.run('assembly.create', { memberIds: ids });
    const [sid] = f.run('storey.duplicate', { storeyId: f.storeyId });
    const copy = Object.keys(f.model.furnitureAssemblies).find((x) => x !== aid);
    const [top] = f.run('assembly.addSharedPart', { assemblyId: copy, kind: 'topCover' }) as [string];
    expect(f.model.cabinets[top]?.storeyId).toBe(sid);
  });
});
