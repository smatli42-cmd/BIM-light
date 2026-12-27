// Nálezy z kontrol rozdílu u skříní (docs/fronta-nalezu-2.md: Označení po druzích, Dočasné kóty nábytku, SP-2;
// docs/fronta-nalezu.md: P5-1).
import { describe, expect, it } from 'vitest';
import { followSlots } from '../appliance/host.ts';
import { slopeFromRoof } from '../cabinet/slope.ts';
import { dimPiece, pieceObstacles, previewObstacles } from '../furniture-dims/index.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { labelTypeUsage } from '../label/usage.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import { scheduleTable } from '../schedule/table.ts';
import { house } from '../section-label/testing.ts';
import { pieceGaps } from '../temp-dims/gaps.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';

const O = 'fronta Označení po druzích';
const cab = (f: Fixture, x: number, y = 900, extra: object = {}) =>
  f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: vec(x, y), width: 900, height: 2000, depth: 500, shelves: 2 },
    ...extra,
  })[0] as Id;
const mark = (f: Fixture, id: Id) => f.model.cabinets[id]!.mark;

/** Práce, kterou `run` udělal. */
function workDone(run: () => unknown) {
  const since = workCounts();
  run();
  return workSince(since);
}

describe(O, () => {
  it(`${O}: materiál a tloušťka role, kterou skříň nemá, stejné skříně nerozliší; použitá role ano`, () => {
    const f = fixture();
    const [a, b] = [cab(f, 0), cab(f, 2000)];
    f.run('cabinet.setRole', { cabinetId: b, role: 'glass', thickness: 6 });
    expect(mark(f, b)).toBe(mark(f, a));
    f.run('cabinet.setRole', { cabinetId: b, role: 'shelfAdjustable', decor: 'dub' });
    expect(mark(f, b)).not.toBe(mark(f, a));
  });

  it(`${O}: sklo se rozliší, jakmile ho skleněná dvířka použijí`, () => {
    const f = fixture();
    const [styleId] = f.run('frontStyle.create', { template: 'ramove-dub', kind: 'glass' });
    const [a, b] = [cab(f, 0), cab(f, 2000)];
    for (const cabinetId of [a, b]) {
      f.run('cabinet.setSpace', { cabinetId, path: [], front: 'door' });
      f.run('cabinet.setFrontStyle', { cabinetId, path: [], styleId });
    }
    expect(mark(f, b)).toBe(mark(f, a));
    f.run('cabinet.setRole', { cabinetId: b, role: 'glass', decor: 'mléčné' });
    expect(mark(f, b)).not.toBe(mark(f, a));
  });

  it(`${O}: list výkresu jde po přečíslování za kusem, vlastní název listu zůstane`, () => {
    const f = fixture();
    cab(f, 0);
    const b = cab(f, 2000);
    const [d] = f.run('pieceDrawing.create', { targetId: b });
    const [sheetId] = f.run('pieceDrawing.place', { drawingId: d }) as Id[];
    const name = () => f.model.sheets[sheetId!]!.name;
    expect(name()).toBe('A01 Skříň');
    f.run('cabinet.setCorpus', { cabinetId: b, width: 700 });
    expect(name()).toBe('A02 Skříň');
    f.run('sheet.update', { sheetId, name: 'Pro truhláře' });
    f.run('cabinet.setCorpus', { cabinetId: b, width: 900 });
    expect(name()).toBe('Pro truhláře');
  });

  it(`${O}: dvě stejné sestavy mají ve výpisu jeden nadpis s počtem, kus po kusu dva bez něj`, () => {
    const f = fixture();
    for (const y of [900, 4000])
      f.run('assembly.create', { memberIds: [cab(f, 0, y), cab(f, 900, y)], name: 'Linka' });
    const [id] = f.run('schedule.create', { source: 'furniture', name: 'Výpis' }) as Id[];
    const heads = () =>
      scheduleTable(f.model, id!)!.rows.flatMap((r) =>
        String(r.cells['name']).startsWith('Linka') ? [r.cells['name']] : [],
      );
    expect(heads()).toEqual(['Linka (2×)']);
    f.run('schedule.update', { scheduleId: id, itemize: true });
    expect(heads()).toEqual(['Linka', 'Linka']);
  });

  it(`${O}: při tažení se šikmina podle střechy počítá jen tažené skříni, po změně střechy všem`, () => {
    const f = fixture();
    const ids = [0, 1000, 2000, 3000].map((x) => cab(f, x, 900, { height: 2400 }));
    const typeId = Object.values(f.model.roofTypes)[0]!.id;
    const rect = { a: vec(-500, 0), b: vec(5000, 6000) };
    const [roofId] = f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId, rect, shape: 'gable', slope: 35 },
    }) as Id[];
    for (const id of ids) slopeFromRoof(f.model, f.model.cabinets[id]!);
    const moved = workDone(() =>
      f.editor.preview('selection.move', { cabinetIds: [ids[0]], vector: { x: 50, y: 0, z: 0 } }),
    );
    expect(moved.roofSlope).toBeLessThanOrEqual(1);
    const roof = workDone(() => f.run('roof.update', { roofIds: [roofId], refOffset: 300 }));
    expect(roof.roofSlope).toBeGreaterThanOrEqual(ids.length);
  });
});

describe('fronta Dočasné kóty nábytku', () => {
  it('fronta Dočasné kóty nábytku: odstup taženého kusu sestavy se měří k nové poloze společného boku', () => {
    const f = fixture();
    const [a, b] = [cab(f, 0), cab(f, 900)];
    const [asm] = f.run('assembly.create', { memberIds: [a, b] });
    f.run('assembly.addSharedPart', { assemblyId: asm, kind: 'sideCover' });
    const was = f.model;
    const pairs = [a, b].flatMap((id) =>
      [vec(300, 0), vec(-300, 0), vec(0, 400), vec(0, -400)].map((v) => {
        const m = f.editor.preview('selection.move', { cabinetIds: [id], vector: { ...v, z: 0 } })!;
        const p = dimPiece(m, id)!;
        const gaps = (list: Parameters<typeof pieceGaps>[1]) =>
          pieceGaps(p, list).map((g) => [g.side, Math.round(g.value), g.other.id]);
        const stale = pieceObstacles(was, p);
        return {
          live: gaps(previewObstacles(was, m, p, stale)),
          after: gaps(pieceObstacles(m, p)),
          stale: gaps(stale),
        };
      }),
    );
    expect(pairs.map((x) => x.live)).toEqual(pairs.map((x) => x.after));
    expect(pairs.map((x) => x.stale)).not.toEqual(pairs.map((x) => x.after));
  });
});

describe('fronta SP-2', () => {
  it('fronta SP-2: spotřebič nezměněné skříně se po příkazu nepřepočítává, posunutá skříň ho vezme s sebou', () => {
    const f = fixture();
    const c = cab(f, 0, 0, { height: 870, shelves: 0 });
    const [id] = f.run('item.place', {
      ...{ template: 'oven', mount: { kind: 'slot', cabinetId: c, path: [] } },
    }) as Id[];
    const x = f.model.items[id!]!;
    // Poloha rozešlá se skříní by se při přepočtu srovnala – beze změny skříně se na ni nesahá.
    const off = { ...f.model, items: { ...f.model.items, [id!]: { ...x, elevation: x.elevation + 7 } } };
    expect(followSlots(off, off)).toBe(off);
    f.run('selection.move', { cabinetIds: [c], vector: { x: 500, y: 0, z: 0 } });
    expect(f.model.items[id!]!.point.x).toBeCloseTo(x.point.x + 500, 3);
  });
});

describe('fronta P5-1', () => {
  it('fronta P5-1: popiska skříně zakryté v řezu se nepočítá mezi použité, ale mezi skryté', () => {
    const { f } = house();
    const piece = cab(f, 1700, 3500, { width: 800, height: 2100, depth: 600 });
    const [look] = f.run('section.create', {
      ...{ kind: 'section', name: 'Řez B', direction: 'left' },
      ...{ start: vec(-1000, 2000), end: vec(7000, 2000) },
    }) as Id[];
    const [typeId] = f.run('labelType.create', {
      target: 'furniture',
      name: 'Vlastní',
      shape: 'rect',
    }) as Id[];
    f.run('label.add', { elementIds: [piece], sectionId: look });
    f.run('label.setType', { elementIds: [piece], typeId });
    const use = () => {
      const u = labelTypeUsage(f.model, typeId!);
      return [u.count, u.hidden, u.places.map((p) => p.name)];
    };
    expect(use()).toEqual([1, 0, ['Řez B']]);
    f.line(vec(1000, 2600), vec(3000, 2600));
    expect(use()).toEqual([0, 1, []]);
  });
});
