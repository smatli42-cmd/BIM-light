// AI scénář – knihovna nábytku A5b-2 (docs/maketa-moje-atypy.md body 6–9): AI vloží skříň z knihovny, přečte
// stav kopie (atypLibrary.linkState), po úpravě v projektu pozná „upraveno“, zjistí co změní nová verze
// (atypLibrary.diff), aktualizuje obě kopie najednou (atypLibrary.update ids), odpojí smazanou položku
// (atypLibrary.unlink) a naplánuje import souboru knihovny (atypLibrary.import).
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const P = 'maketa-moje-atypy 6–9 / A5b-2';

interface Pack {
  kind: string;
  package: unknown;
}
const entry = (p: Pack, version: number) => ({
  format: 'bim-light-atyp',
  id: 'spodni-600',
  name: 'Spodní 600',
  kind: p.kind,
  version,
  savedAt: '2026-12-21T10:00:00.000Z',
  package: p.package,
});

describe(`AI scénář: ${P}`, () => {
  it(`${P}: place → linkState ok / edited / newer → diff → update ids → unlink → import plán`, () => {
    const a = start();
    const [src] = a.ai.call<string[]>('cabinet.create', {
      storeyId: a.storeyId,
      point: { x: 0, y: 0 },
      ...{ width: 600, height: 870, depth: 600, plinth: 100 },
    });
    const p1 = a.ai.call<Pack>('atypLibrary.pack', { id: must(src) });

    const b = start();
    const put = (x: number) =>
      must(
        b.ai.call<string[]>('atypLibrary.place', {
          entry: entry(p1, 1),
          storeyId: b.storeyId,
          point: { x, y: 0 },
        })[0],
      );
    const [c1, c2] = [put(0), put(1000)];
    const state = (id: string, version?: number) =>
      b.ai.call<{ state: string }>('atypLibrary.linkState', { id, ...(version && { version }) }).state;
    expect(state(c1, 1)).toBe('ok');
    b.ai.call('cabinet.setCorpus', { cabinetId: c1, width: 700 });
    expect(state(c1, 1)).toBe('edited');

    a.ai.call('cabinet.setCorpus', { cabinetId: must(src), width: 900 });
    const p2 = a.ai.call<Pack>('atypLibrary.pack', { id: must(src) });
    expect(state(c1, 2)).toBe('both');
    expect(state(c2, 2)).toBe('newer');
    const diff = b.ai.call<{ changes: { kind: string; text: string }[] }>('atypLibrary.diff', {
      id: c2,
      entry: entry(p2, 2),
    });
    expect(diff.changes.some((c) => c.kind === 'warn' && c.text.includes('600 → 900'))).toBe(true);

    b.ai.call('atypLibrary.update', { ids: [c1, c2], entry: entry(p2, 2) });
    expect([state(c1, 2), state(c2, 2)]).toEqual(['ok', 'ok']);
    expect(
      b.ai.call<{ version: number }[]>('atypLibrary.copies', { itemId: 'spodni-600' }).map((c) => c.version),
    ).toEqual([2, 2]);

    expect(state(c2)).toBe('gone');
    b.ai.call('atypLibrary.unlink', { id: c2 });
    expect(b.ai.call('atypLibrary.linkState', { id: c2 })).toBeNull();

    const plan = b.ai.call<{ rows: { status: string; choice: string }[] }>('atypLibrary.import', {
      library: [entry(p1, 1)],
      incoming: [entry(p2, 2)],
    });
    expect(plan.rows.map((r) => [r.status, r.choice])).toEqual([['newer', 'replace']]);
  });
});
