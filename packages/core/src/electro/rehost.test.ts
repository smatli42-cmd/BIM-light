// Revize 39-1: náhradní hostitel elektro prvku se hledá mezi všemi stěnami podlaží (nové mají přednost);
// když pod prvkem žádná stěna nezbyde, prvek zanikne a příkaz to ohlásí.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { removeElements } from '../model/update.ts';
import { followElectro } from './follow.ts';
import { electroFixture, T } from './test-helpers.ts';

interface Row {
  id: string;
  host: { kind: string; wallId?: string; side?: string };
  position: { x: number; y: number } | null;
}

function setup(offset = 5000) {
  const f = electroFixture();
  const [id] = f.run('electro.create', { typeId: T('socket'), wallId: f.wallId, offset, side: 'ref' });
  const row = (): Row | undefined => {
    const r = f.editor.query('electro.list', {});
    return r.ok ? (r.data as Row[]).find((x) => x.id === id) : undefined;
  };
  return { f, id: id ?? '', row };
}
/** Druhá stěna v téže přímce, která se s první překrývá od x = 4000. */
const overlap = (f: ReturnType<typeof electroFixture>) =>
  f.line(vec(4000, 0), vec(9000, 0), { referenceLine: 'axis' });

describe('revize 39-1: elektro prvek při zániku nebo zkrácení hostitele', () => {
  it('revize 39-1: zkrácená stěna – zásuvka za koncem přejde na stěnu, která tam už stála', () => {
    const { f, row } = setup();
    const other = overlap(f);
    const r = f.editor.execute('wall.moveEndpoint', { wallId: f.wallId, end: 'end', point: vec(4000, 0) });
    expect(r.ok ? '' : r.error.message).toBe('');
    expect(row()?.host.wallId).toBe(other);
    expect(row()?.host.side).toBe('ref');
    expect(row()?.position).toEqual({ x: 5000, y: -150 });
    expect(r.ok && r.notes).toBeFalsy();
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 39-1: zkrácená stěna a za koncem žádná – zásuvka zanikne a příkaz to ohlásí; Zpět ji vrátí', () => {
    const { f, id } = setup();
    const r = f.editor.execute('wall.moveEndpoint', { wallId: f.wallId, end: 'end', point: vec(3000, 0) });
    expect(r.ok ? '' : r.error.message).toBe('');
    expect(f.model.electroElements[id]).toBeUndefined();
    expect(r.ok && r.notes).toEqual(['Se stěnou zanikl 1 elektro prvek (Zpět ho vrátí).']);
    expect(checkIntegrity(f.model)).toEqual([]);
    f.editor.undo();
    expect(f.model.electroElements[id]).toBeDefined();
  });

  it('revize 39-1: stěna zanikla bez kaskády a na místě stojí jiná, už existující – prvek na ni přejde', () => {
    const { f, id } = setup();
    const other = overlap(f);
    const notes: string[] = [];
    const after = followElectro(f.model, removeElements(f.model, [f.wallId]), notes);
    const el = after.electroElements[id];
    expect(el?.host).toMatchObject({ kind: 'wall', wallId: other, side: 'ref' });
    expect(notes).toEqual([]);
    expect(checkIntegrity(after)).toEqual([]);
  });

  it('revize 39-1: stěna zanikla a pod prvky žádná není – zaniknou a počet se ohlásí', () => {
    const { f, id } = setup();
    f.run('electro.create', { typeId: T('socket'), wallId: f.wallId, offset: 1000, side: 'opp' });
    const notes: string[] = [];
    const after = followElectro(f.model, removeElements(f.model, [f.wallId]), notes);
    expect(after.electroElements[id]).toBeUndefined();
    expect(Object.keys(after.electroElements)).toHaveLength(0);
    expect(notes).toEqual(['Se stěnou zanikly 2 elektro prvky (Zpět je vrátí).']);
  });

  it('revize 39-1: nová stěna má přednost před starou (rozdělení)', () => {
    const { f, row } = setup(4500);
    const other = overlap(f);
    f.run('wall.split', { wallId: f.wallId, point: vec(3000, 0) });
    const host = row()?.host.wallId;
    expect(host).not.toBe(f.wallId);
    expect(host).not.toBe(other);
    expect(row()?.position).toEqual({ x: 4500, y: -150 });
  });

  it('fronta K8-2 / revize 39-1: zrcadlení stěny s nahrazením – zásuvka nezůstane bez hostitele', () => {
    const { f } = setup();
    const mirror = { kind: 'mirror', a: vec(0, 3000), b: vec(6000, 3000) };
    f.run('wall.copy', { wallIds: [f.wallId], transforms: [mirror], replace: true });
    expect(f.model.elements[f.wallId]).toBeUndefined();
    // Zásuvka patří smazané stěně a zanikne s ní (rules/delete.ts); wall.copy elektro nekopíruje.
    expect(Object.keys(f.model.electroElements)).toEqual([]);
    expect(checkIntegrity(f.model)).toEqual([]);
  });
});
