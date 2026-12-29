// Revize 29. 12. 2026: spoje pracovní desky po smazání, rozšíření a vyjmutí skříňky; deska a digestoř v balíčcích.
import { describe, expect, it } from 'vitest';
import { asJson, errors, lib, project, save, type Project } from '../atyp-library/revize-testing.ts';
import { faceOf } from '../item/mount-types.ts';
import { worktopGeometry } from '../worktop/geometry.ts';

function kitchen(p: Project = project(0), full = false) {
  const row = { kind: 'kitchen', storeyId: p.storeyId, point: { x: 0, y: 0 }, width: 2400 };
  const made = p.run('assembly.createRow', row);
  const [asm, ...rest] = made as [string, ...string[]];
  const top = rest.at(-1)!;
  const cab = (i: number) => rest[i]!;
  const on = (template: string, cabinet: string) =>
    p.run('item.place', {
      template,
      mount: { kind: 'face', side: 'top', host: { worktop: top, cabinet }, u: 300, v: 280 },
    })[0]!;
  const sink = full ? on('sink', cab(1)) : '';
  const hob = full ? on('hob', cab(3)) : '';
  if (full) {
    p.run('appliance.placeHood', { hobId: hob });
    p.run('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId: cab(3) } });
  }
  /** Konce kusů desky zleva (mm). */
  const seams = (id = top) =>
    worktopGeometry(p.model, p.model.worktops[id]!)!
      .pieces.map((x) => Math.round(Math.max(...x.outline.flatMap((o) => o.outer.map((q) => q.x)))))
      .sort((a, b) => a - b);
  const joints = (list: number[]) => p.run('worktop.update', { worktopId: top, joints: list });
  const tops = () => Object.values(p.model.worktops);
  return { p, asm, top, cab, sink, hob, seams, joints, tops };
}

describe('základ 4 / spoj pracovní desky drží na svém místě', () => {
  it('základ 4: smazaná krajní levá skříňka spoj neposune, Zpět vrátí celou desku', () => {
    const k = kitchen();
    k.joints([1200]);
    expect(k.seams()).toEqual([1200, 2400]);
    k.p.run('selection.delete', { cabinetIds: [k.cab(0)] });
    expect(k.seams()).toEqual([1200, 2400]);
    k.p.editor.undo();
    expect(k.seams()).toEqual([1200, 2400]);
    expect(k.p.model.worktops[k.top]!.joints).toEqual([1200]);
  });

  it('základ 4: smazaná krajní pravá skříňka vezme spoj, který byl nad ní', () => {
    const k = kitchen();
    k.joints([600, 2000]);
    k.p.run('selection.delete', { cabinetIds: [k.cab(3)] });
    expect(k.seams()).toEqual([600, 1800]);
    expect(k.p.model.worktops[k.top]!.joints).toEqual([600]);
  });

  it('základ 4: spoj na hraně skříňky jde s hranou, když se skříňka rozšíří i zúží', () => {
    const k = kitchen();
    k.joints([1200]);
    k.p.run('assembly.setSize', { assemblyId: k.asm, memberId: k.cab(1), width: 800 });
    expect(k.seams()).toEqual([1400, 2600]);
    k.p.run('assembly.setSize', { assemblyId: k.asm, memberId: k.cab(1), width: 600 });
    expect(k.seams()).toEqual([1200, 2400]);
  });
});

describe('navrh-atyp-nabytek-2 3.11 / vyjmutí kusu z linky', () => {
  it('navrh-atyp-nabytek-2 3.11: deska se rozdělí, věci zůstanou nad svou skříňkou', () => {
    const k = kitchen(project(0), true);
    k.joints([600]);
    k.p.run('assembly.removeMember', { assemblyId: k.asm, memberIds: [k.cab(3)] });
    expect(errors(k.p.model)).toEqual([]);
    expect(k.tops()).toHaveLength(2);
    const own = k.tops().find((w) => w.id !== k.top)!;
    expect(own.cabinetIds).toEqual([k.cab(3)]);
    expect(own.mark).not.toBe(k.p.model.worktops[k.top]!.mark);
    expect([k.seams(), k.seams(own.id)]).toEqual([[600, 1800], [2400]]);
    const hosts = [k.sink, k.hob].map((id) => faceOf(k.p.model.items[id]!)!.host);
    expect(hosts).toMatchObject([{ worktop: k.top }, { worktop: own.id }]);
    k.p.editor.undo();
    expect(k.tops()).toHaveLength(1);
  });

  it('navrh-atyp-nabytek-2 3.11: přes skříňku vyjmutou zprostřed vede jedna deska dál, dřez na ní zůstane', () => {
    const k = kitchen(project(0), true);
    k.p.run('assembly.removeMember', { assemblyId: k.asm, memberIds: [k.cab(1)] });
    expect(errors(k.p.model)).toEqual([]);
    expect(k.tops()).toHaveLength(1);
    expect(k.seams()).toEqual([2400]);
    expect(faceOf(k.p.model.items[k.sink]!)!.host).toMatchObject({ worktop: k.top });
    // Výřezy dřezu i varné desky v desce zůstaly.
    expect(k.tops()[0]!.cutouts).toHaveLength(2);
  });
});

describe('kopie mezi projekty / kuchyňská linka celá', () => {
  it('kopie mezi projekty: balíček výběru skříněk linky nese desku, věci na ní, spotřebiče i digestoř', () => {
    const k = kitchen(project(0), true);
    const cabinetIds = k.p.model.furnitureAssemblies[k.asm]!.memberIds;
    const pkg = asJson(k.p.query('clipboard.pack', { cabinetIds }));
    const b = project(1);
    b.run('clipboard.paste', { package: pkg, storeyId: b.storeyId, vector: { x: 0, y: 0 } });
    expect(Object.keys(b.model.worktops)).toHaveLength(1);
    expect(Object.keys(b.model.items)).toHaveLength(4);
    expect(errors(b.model)).toEqual([]);
  });

  it('maketa-moje-atypy 9: linka v knihovně má digestoř; aktualizace ji nezdvojí', async () => {
    const k = kitchen(project(0), true);
    const store = lib();
    const entry = await save(k.p, store, k.asm, 'Linka');
    const b = project(1);
    const placed = b.run('atypLibrary.place', { entry, storeyId: b.storeyId, point: { x: 0, y: 0 } });
    const hoods = () => Object.values(b.model.items).filter((it) => !it.mount);
    expect(Object.keys(b.model.items)).toHaveLength(4);
    expect(hoods()).toHaveLength(1);
    const next = await save(k.p, store, k.asm, 'Linka', (entry as { id: string }).id);
    b.run('atypLibrary.update', { id: placed[0], entry: next });
    expect(Object.keys(b.model.items)).toHaveLength(4);
    expect(hoods()).toHaveLength(1);
    expect(errors(b.model)).toEqual([]);
  });
});
