// AI scénář – kolo 8 oprav z revize (2026-12-04): AI projde cesty, kde příkazy dřív potichu rozbíjely model
// (rozdělení stěny, zánik elektro se stěnou, přenos změny skupin, zábradlí na hraně desky, plocha desky
// s otvorem, vložení stěn ze schránky) a přečte upozornění příkazu (`notes`).
import { describe, expect, it } from 'vitest';
import { must, room, start, type DimRow } from './scenario-helpers.ts';

interface Integrity {
  ok: boolean;
  errors: number;
}
interface ElectroRow {
  id: string;
  host: { kind: string; wallId?: string };
  position: { x: number; y: number } | null;
}
interface GroupRow {
  id: string;
  memberIds: string[];
}
interface SlabRow {
  id: string;
  netArea: number;
}
interface RailingRow {
  id: string;
  segments: { kind: string; from?: number; to?: number }[];
  ends: unknown;
}
interface Named {
  id: string;
  name: string;
  key?: string;
}

const P = (x: number, y: number) => ({ x, y });

describe('AI scénář: opravy příkazů z revize (kolo 8)', () => {
  it('revize 09-3, 39-1, 08-2: rozdělení stěny drží kóty, elektro a skupinu; co zanikne, řekne `notes`', () => {
    const c = start();
    const clean = () =>
      expect(c.ai.call<Integrity>('model.integrity')).toMatchObject({ ok: true, errors: 0 });
    const [, , , bottom] = room(c);
    const wall = must(bottom);
    c.ai.call('dimension.create', {
      kind: 'linear',
      refs: [
        { wallId: wall, face: 'ref' },
        { wallId: must(room2(c)), face: 'ref' },
      ],
      viewId: c.viewId,
    });
    const socket = must(c.ai.call<Named[]>('electroType.list').find((t) => t.name.includes('Zásuvka')));
    const [el] = c.ai.call<string[]>('electro.create', {
      typeId: socket.id,
      wallId: wall,
      point: P(1000, 200),
    });
    const values = () =>
      c.ai
        .call<DimRow[]>('dimension.list')
        .map((d) => Math.round(d.value))
        .sort();
    const before = { values: values(), at: electro(c, must(el)).position };
    // Stěna vede z (6000, 0) do (0, 0): zásuvka v x = 1000 leží za bodem rozdělení, na nové části.
    const split = c.ai.raw('wall.split', { wallId: wall, point: P(3000, 0) });
    expect(split).toMatchObject({ ok: true });
    expect(split.notes).toBeUndefined();
    const [part] = split.result as string[];
    expect(values()).toEqual(before.values);
    expect(electro(c, must(el))).toMatchObject({ host: { wallId: part }, position: before.at });
    clean();

    // 39-1: smazání části se zásuvkou – zásuvka zanikne se stěnou a odpověď to řekne.
    const del = c.ai.raw('selection.delete', { wallIds: [part] });
    expect(del.notes).toEqual(['Se stěnou zanikl 1 elektro prvek (Zpět ho vrátí).']);
    clean();

    // 09-3 + 08-2: rozdělení člena propojené skupiny se přenese celé; smazanou značku typu příkaz ohlásí.
    const [p1] = c.ai.call<string[]>('wall.create', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      path: { kind: 'line', start: P(0, 8000), end: P(4000, 8000) },
    });
    const [g1] = c.ai.call<string[]>('group.create', { memberIds: [p1], name: 'Příčka P1' });
    const [g2] = c.ai.call<string[]>('group.copy', { groupId: g1, vector: P(0, 2000), linked: true });
    const group = (id: string) => must(c.ai.call<GroupRow[]>('group.list').find((g) => g.id === id));
    c.ai.call('wallTag.create', { wallIds: group(must(g2)).memberIds, viewId: c.viewId });
    const r = c.ai.raw('wall.split', { wallId: p1, point: P(1500, 8000) });
    expect(r.notes).toEqual([
      'Přenos změny do propojených skupin smazal 1 kótu nebo značku, která nebyla součástí skupiny (Zpět je vrátí).',
    ]);
    expect(group(must(g1)).memberIds).toHaveLength(2);
    expect(group(must(g2)).memberIds).toHaveLength(2);
    clean();
  });

  it('revize 25-1, 18-1, 09-1: zábradlí drží hrany desky, otvor přes okraj se odečte jen částí, schránka hlídá tvar', () => {
    const c = start();
    const type = must(c.ai.call<Named[]>('slabType.list').find((t) => t.name === 'ŽB strop 250'));
    const outline = [P(0, 0), P(3000, 0), P(3000, 1500), P(0, 1500)];
    const [slab] = c.ai.call<string[]>('slab.create', { storeyId: c.storeyId, typeId: type.id, outline });
    const [railing] = c.ai.call<string[]>('railing.create', {
      segments: [{ kind: 'slab-edge', slabId: slab, from: 1, to: 3 }],
    });
    const rail = () => must(c.ai.call<RailingRow[]>('railing.list', { railingId: railing })[0]);
    const ends = rail().ends;
    // Bod přidaný do první hrany (před úsek zábradlí): čísla bodů se posunou, zábradlí zůstane na místě.
    c.ai.call('slab.setOutline', { slabId: slab, outline: [P(0, 0), P(1500, 0), ...outline.slice(1)] });
    expect(rail().segments[0]).toMatchObject({ from: 2, to: 4 });
    expect(rail().ends).toEqual(ends);

    // 18-1: otvor 2 × 1 m, který z desky z poloviny vyčnívá, ubere jen 1 m².
    c.ai.call('slabOpening.create', { storeyId: c.storeyId, rect: { a: P(2000, 250), b: P(4000, 1250) } });
    const net = must(c.ai.call<SlabRow[]>('slab.list').find((s) => s.id === slab)).netArea;
    expect(net).toBeCloseTo(4.5 - 1, 2);

    // 09-1: popis stěny pro schránku s nesmyslnou výškou příkaz odmítne celý (dřív vznikla rozbitá stěna).
    const bad = c.ai.raw('wall.paste', {
      storeyId: c.storeyId,
      walls: [{ typeId: c.typeId, path: { kind: 'line', start: P(0, 5000), end: P(3000, 5000) }, height: 5 }],
      vector: P(0, 0),
    });
    expect(bad.ok).toBe(false);
    expect(c.ai.call<Integrity>('model.integrity')).toMatchObject({ ok: true, errors: 0 });
  });
});

/** Horní stěna místnosti (rovnoběžná se spodní) – druhý odkaz příčné kóty. */
function room2(c: ReturnType<typeof start>): string | undefined {
  const rows = c.ai.call<{ id: string; path?: { start: { y: number }; end: { y: number } } }[]>('wall.list');
  return rows.find((w) => w.path?.start.y === 4000 && w.path.end.y === 4000)?.id;
}
function electro(c: ReturnType<typeof start>, id: string): ElectroRow {
  return must(c.ai.call<ElectroRow[]>('electro.list').find((e) => e.id === id));
}
