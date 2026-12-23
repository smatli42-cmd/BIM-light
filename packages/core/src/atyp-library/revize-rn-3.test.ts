// Kopie přes odkladiště, výpis sestavy a půlkruhy v PDF (revize 2026-12-24 RN-30, RN-34, RN-39, RN-41).
import { describe, expect, it } from 'vitest';
import { cabinetFrame, toLocal } from '../cabinet/frame.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { cleanSheet } from '../ref-sheet/clean.ts';
import { bezierArcs, bezierArc, path, sheet, v } from '../ref-sheet/test-sheet.ts';
import { pack } from '../clipboard/testing.ts';
import { box, lib, project, save, type Id, type Project } from './revize-testing.ts';

const rel = (p: Project, topId: Id) => {
  const w = p.model.worktops[topId]!;
  const f = cabinetFrame(p.model, p.model.cabinets[w.cabinetIds[0]!]!);
  return (w.cutouts ?? []).map((c) => {
    const q = toLocal(f, c);
    return [Math.round(q.x), Math.round(q.y)];
  });
};
function kitchen(p: Project) {
  const ids = [box(p, 0), box(p, 600), box(p, 1200)];
  const [top] = p.run('worktop.create', { cabinetIds: ids });
  const [aid] = p.run('assembly.create', { memberIds: ids, name: 'Kuchyň' });
  p.run('cutout.add', { worktopId: top, shape: 'circle', x: 900, y: 300, width: 35 });
  return { ids, top: top as Id, aid: aid as Id };
}
const others = (p: Project, top: Id) => Object.keys(p.model.worktops).filter((x) => x !== top);

describe('revize 2026-12-24 – odkladiště a výřez desky', () => {
  it('STAV-nabytek A5b: kopie podlaží: výřez desky zůstane v desce', () => {
    const a = project(0);
    const k = kitchen(a);
    a.run('storey.duplicate', { storeyId: a.storeyId });
    expect(others(a, k.top).map((t) => rel(a, t))).toEqual([rel(a, k.top)]);
  });
  it('STAV-nabytek A5b: vložení ze schránky do jiného projektu: výřez desky zůstane v desce', () => {
    const a = project(0);
    const k = kitchen(a);
    const b = project(1);
    b.run('clipboard.paste', {
      package: pack(a, { ids: [...k.ids, k.top] }),
      storeyId: b.storeyId,
      vector: { x: 500, y: 0 },
    });
    expect(Object.keys(b.model.worktops).map((t) => rel(b, t))).toEqual([rel(a, k.top)]);
  });
  it('STAV-nabytek A5b: kopie skupiny na jiné podlaží: výřez desky zůstane v desce', () => {
    const a = project(0);
    const k = kitchen(a);
    const [gid] = a.run('group.create', { name: 'G', memberIds: [...k.ids, k.top] });
    const [s2] = a.run('storey.insert', { storeyId: a.storeyId, where: 'above' });
    a.run('group.copyToStoreys', { groupId: gid, storeyIds: [s2] });
    expect(others(a, k.top).map((t) => rel(a, t))).toEqual([rel(a, k.top)]);
  });
});

describe('revize 2026-12-24 – výpis a kóty sestavy', () => {
  it('STAV-nabytek A5b: výpis nábytku podle stavu ukáže společný díl, i když členové filtrem neprojdou', () => {
    const a = project(0);
    const k = kitchen(a);
    const [pl] = a.run('assembly.addSharedPart', { assemblyId: k.aid, kind: 'plinth' });
    for (const cabinetId of k.ids) a.run('cabinet.update', { cabinetId, status: 'existing' });
    expect(a.model.cabinets[pl!]!.status).toBe('new');
    const [sid] = a.run('schedule.create', { source: 'furniture', name: 'V', filter: { statuses: ['new'] } });
    const marks = computeSchedule(a.model, a.model.schedules[sid!]!).rows.map((r) => r.cells['mark']);
    expect(marks).toContain(a.model.cabinets[pl!]!.mark);
  });
  it('STAV-nabytek A5b: aktualizace sestavy ponechá kóty přidané v projektu', async () => {
    const a = project(0);
    const k = kitchen(a);
    const e = await save(a, lib(), k.aid, 'K');
    a.run('assembly.addDim', {
      assemblyId: k.aid,
      view: 'front',
      points: [
        { x: 0, y: 970 },
        { x: 600, y: 970 },
      ],
      offset: -200,
    });
    expect(a.model.furnitureAssemblies[k.aid]!.dims).toHaveLength(1);
    a.run('atypLibrary.update', { id: k.aid, entry: e });
    expect(a.model.furnitureAssemblies[k.aid]!.dims).toHaveLength(1);
  });
});

describe('revize 2026-12-24 – podkladový list', () => {
  it('STAV-nabytek A5b: kružnice ze dvou půlkruhů se nezkrátí na půlkruh', () => {
    const r = cleanSheet(
      sheet([path([[bezierArc(v(50, 50), 2, 0, 180)], [bezierArc(v(50, 50), 2, 180, 360)]])]),
    );
    expect([r.items.map((i) => i.kind), r.report]).toMatchObject([['circle'], { duplicates: 0 }]);
  });
  it('STAV-nabytek A5b: kružnice ze čtyř čtvrtin (kontrola)', () => {
    const r = cleanSheet(sheet([path([bezierArcs(v(50, 50), 20, 0, 360)])]));
    expect(r.items.map((i) => i.kind)).toEqual(['circle']);
  });
});
