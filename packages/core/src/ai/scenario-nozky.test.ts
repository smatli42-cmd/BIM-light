// AI scénář – sokl na nožkách (navrh-nozky 3.6, akceptační list 7): „dej celou kuchyňskou linku na nožky 120“
// jedním JSON voláním (= jeden krok Zpět); kontrola dotazem cabinet.legs, lišta cabinet.setPlinth, oprava nálezu.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Legs {
  cabinets: {
    id: string;
    points: { x: number; y: number }[];
    height: number;
    range: { min: number; max: number } | null;
    rail: { setback: number; length: number; thickness: number } | null;
    findings: { code: string; fix?: { command: string; params: Record<string, unknown> } }[];
  }[];
}

describe('AI scénář: navrh-nozky 3.6', () => {
  it('navrh-nozky 3.6: linka na nožky 120 jedním voláním, lišta 80 mm, nález nožky a jeho oprava', () => {
    const c = start();
    room(c);
    const box = (x: number) =>
      must(
        c.ai.call<string[]>('cabinet.create', {
          ...{ storeyId: c.storeyId, point: { x, y: 1500 }, width: 600, depth: 560, height: 820 },
          ...{ plinth: 100, doors: 1 },
        })[0],
      );
    const ids = [box(1000), box(1600), box(2200)];
    const id = must(c.ai.call<string[]>('assembly.create', { memberIds: ids, name: 'Linka' })[0]);
    const legs = () => c.ai.call<Legs>('cabinet.legs', {}).cabinets;
    expect(legs()).toHaveLength(0);

    c.ai.call('assembly.setPlinthStyle', { id, style: 'legs', height: 120 });
    expect(legs().map((x) => [x.points.length, x.height, x.range?.min, x.range?.max])).toEqual(
      ids.map(() => [4, 120, 115, 145]),
    );

    c.ai.call('cabinet.setPlinth', { cabinetId: ids[0], setback: 80 });
    const first = () => must(legs().find((x) => x.id === ids[0]));
    expect(first().rail).toEqual({ setback: 80, length: 600, thickness: 16 });
    // Přední nožky ustoupí za lištu samy; ručně zadané číslo před lištou je nález s opravou.
    expect(first().findings).toEqual([]);
    c.ai.call('cabinet.setCorpus', { cabinetId: ids[0], legs: { front: 40 } });
    const finding = must(first().findings[0]);
    expect(finding.code).toBe('leg-before-plinth');
    const fix = must(finding.fix);
    c.ai.call(fix.command, fix.params);
    expect(first().findings).toEqual([]);
  });

  it('navrh-nozky 6 / 1, 2, 4: linka do L s ostrůvkem – AI pozná řady, sokl se zalomí sám, vratky dokola', () => {
    const c = start();
    room(c);
    const box = (x: number, y: number, angle: number, width = 900) =>
      must(
        c.ai.call<string[]>('cabinet.create', {
          ...{ storeyId: c.storeyId, point: { x, y }, angle, width, depth: 560, height: 820 },
          ...{ plinth: 100, plinthStyle: 'legs', doors: 1 },
        })[0],
      );
    const make = (memberIds: string[], name: string) => {
      const id = must(c.ai.call<string[]>('assembly.create', { memberIds, name })[0]);
      const part = must(c.ai.call<string[]>('assembly.addSharedPart', { assemblyId: id, kind: 'plinth' })[0]);
      return { id, part };
    };
    interface Row {
      memberIds: string[];
      turn: number;
      corners: string[];
      backToBack: boolean;
    }
    const rows = (id: string) =>
      must(c.ai.call<{ rows: Row[] }[]>('assembly.list', { assemblyId: id })[0]).rows.map((r) => ({
        ...r,
        memberIds: r.memberIds.length,
      }));
    const keys = (id: string) =>
      c.ai.call<{ boards: { gen?: string }[] }>('cabinet.get', { cabinetId: id }).boards.map((b) => b.gen);
    const line = make([box(20000, 20000, 0), box(20900, 20000, 0), box(21240, 20000, 270)], 'Linka');
    expect(rows(line.id)).toEqual([
      { memberIds: 2, turn: 0, corners: ['right'], backToBack: false },
      { memberIds: 1, turn: 270, corners: ['left'], backToBack: false },
    ]);
    const isle = make([box(30000, 20000, 0), box(30900, 21120, 180)], 'Ostrůvek');
    expect(rows(isle.id).map((r) => r.backToBack)).toEqual([true, true]);
    const free = make([box(40000, 20000, 0)], 'Volná řada');
    c.ai.call('assembly.updateSharedPart', { id: free.part, returns: 'around' });
    expect(keys(line.part)).toHaveLength(4);
    expect(keys(isle.part)).toHaveLength(4);
    expect(keys(free.part)).toContain('shared:plinth-b');
  });

  it('navrh-nozky 6.1 / 1, 2, 4: AI přepne společný sokl z celé délky mezi krajní boky a v dílcích vidí výřez', () => {
    const c = start();
    const box = (x: number) =>
      must(
        c.ai.call<string[]>('cabinet.create', {
          ...{ storeyId: c.storeyId, point: { x, y: 0 }, width: 900, depth: 560, height: 820 },
          ...{ plinth: 100, plinthStyle: 'recessed', doors: 1 },
        })[0],
      );
    const memberIds = [box(50000), box(50900), box(51800)];
    const assemblyId = must(c.ai.call<string[]>('assembly.create', { memberIds, name: 'Skříň' })[0]);
    const part = must(c.ai.call<string[]>('assembly.addSharedPart', { assemblyId, kind: 'plinth' })[0]);
    interface Got {
      boards: { gen?: string; length: number; cutouts?: unknown[] }[];
    }
    const boards = (cabinetId: string) => c.ai.call<Got>('cabinet.get', { cabinetId }).boards;
    const notched = () =>
      memberIds.map((id) => boards(id).filter((b) => b.gen?.startsWith('side') && b.cutouts?.length).length);
    expect([boards(part)[0]?.length, notched()]).toEqual([2700, [2, 2, 2]]);
    c.ai.call('assembly.updateSharedPart', { id: part, ends: 'between' });
    expect([boards(part)[0]?.length, notched()]).toEqual([2664, [1, 2, 1]]);
  });
});
