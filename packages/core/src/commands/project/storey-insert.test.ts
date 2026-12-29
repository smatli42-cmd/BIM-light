import { describe, expect, it } from 'vitest';
import { resolveHeight } from '../../model/height.ts';
import { renameStorey } from '../../model/storey-names.ts';
import { storeysOf } from '../../model/storeys.ts';
import type { Model } from '../../model/types.ts';
import { vec } from '../../geometry/index.ts';
import { fixture } from '../../testing/fixture.ts';

const stack = (m: Model) =>
  storeysOf(m, Object.keys(m.buildings)[0] ?? '').map((s) => `${s.name} ${s.elevation}/${s.height}`);

/** Dům se dvěma podlažími: 1.NP (±0, 3000) a 2.NP (+3000, 3000). */
function house() {
  const f = fixture();
  f.run('storey.update', { storeyId: f.storeyId, name: '1.NP', elevation: 0, height: 3000 });
  const [s2] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  return { f, s1: f.storeyId as string, s2: s2 as string };
}

describe('správa podlaží: vložit nad / pod (Archicad Nastavení podlaží)', () => {
  it('správa podlaží 1: vložit nad 1.NP posune 2.NP nahoru a přečísluje automatické názvy', () => {
    const { f, s1, s2 } = house();
    const [id, viewId] = f.run('storey.insert', { storeyId: s1, where: 'above', height: 2800 });
    expect(stack(f.model)).toEqual(['1.NP 0/3000', '2.NP 3000/2800', '3.NP 5800/3000']);
    expect(f.model.storeys[s2]?.name).toBe('3.NP');
    expect(f.model.views[viewId as string]?.storeyId).toBe(id);
    expect(f.model.views[viewId as string]?.name).toMatch(/^2\.NP – /);
  });

  it('správa podlaží 1: vložit pod 1.NP na ±0,000 = 1.PP dolů, nic nad ním se nehne', () => {
    const { f, s1 } = house();
    f.run('storey.insert', { storeyId: s1, where: 'below' });
    expect(stack(f.model)).toEqual(['1.PP -3000/3000', '1.NP 0/3000', '2.NP 3000/3000']);
    const [pp] = storeysOf(f.model, f.model.storeys[s1]?.buildingId ?? '');
    f.run('storey.insert', { storeyId: pp?.id, where: 'below', height: 2600 });
    expect(stack(f.model)[0]).toBe('2.PP -5600/2600');
    expect(stack(f.model)[1]).toBe('1.PP -3000/3000');
  });

  it('zkušební stavby 6-1: změna výšky nebo úrovně suterénu nehne s ±0,000, posune podlahu a podlaží pod ní', () => {
    const { f, s1 } = house();
    const [pp1] = f.run('storey.insert', { storeyId: s1, where: 'below' });
    f.run('storey.insert', { storeyId: pp1, where: 'below' });
    f.run('storey.update', { storeyId: pp1, height: 2800 });
    expect(stack(f.model)).toEqual(['2.PP -5800/3000', '1.PP -2800/2800', '1.NP 0/3000', '2.NP 3000/3000']);
    f.run('storey.update', { storeyId: pp1, elevation: -2600 });
    expect(stack(f.model)).toEqual(['2.PP -5600/3000', '1.PP -2600/2600', '1.NP 0/3000', '2.NP 3000/3000']);
  });

  it('správa podlaží 1: vložit pod 2.NP (nad ±0,000) zvedne 2.NP i podlaží nad ním', () => {
    const { f, s2 } = house();
    f.run('storey.insert', { storeyId: s2, where: 'below', height: 2500 });
    expect(stack(f.model)).toEqual(['1.NP 0/3000', '2.NP 3000/2500', '3.NP 5500/3000']);
  });

  it('správa podlaží 2: ručně pojmenované podlaží si název nechá, automatické se přečíslují', () => {
    const { f, s1, s2 } = house();
    f.run('storey.update', { storeyId: s2, name: 'Podkroví' });
    f.run('storey.insert', { storeyId: s1, where: 'above' });
    expect(stack(f.model).map((x) => x.split(' ')[0])).toEqual(['1.NP', '2.NP', 'Podkroví']);
    const view = Object.values(f.model.views).find((v) => v.storeyId === s2 && !v.saved);
    expect(view?.name).toMatch(/^Podkroví – /);
  });

  it('správa podlaží 3: stěna 1.NP s vrškem k 2.NP zůstane 3000; stěna přes dvě podlaží se prodlouží o nové', () => {
    const { f, s1 } = house();
    const one = f.line({ x: 0, y: 0 }, { x: 5000, y: 0 });
    const two = f.line(
      { x: 0, y: 3000 },
      { x: 5000, y: 3000 },
      {
        height: { baseStoreyId: s1, baseOffset: 0, top: { kind: 'storey', storeys: 2, offset: 0 } },
      },
    );
    f.run('storey.insert', { storeyId: s1, where: 'above', height: 2800 });
    const h = (id: string) => {
      const w = f.model.elements[id];
      if (w?.category !== 'wall') throw new Error('stěna');
      const r = resolveHeight(f.model, w.height);
      return r.top - r.bottom;
    };
    expect(h(one)).toBe(3000);
    expect(h(two)).toBe(8800);
  });

  it('správa podlaží 3: Ctrl+Z vrátí vložení jedním krokem', () => {
    const { f, s1 } = house();
    const before = stack(f.model);
    f.run('storey.insert', { storeyId: s1, where: 'above' });
    f.editor.undo();
    expect(stack(f.model)).toEqual(before);
  });
});

describe('správa podlaží: smazání a přejmenování', () => {
  it('správa podlaží 4: smazání prázdného 2.NP stáhne 3.NP dolů a přečísluje ho na 2.NP', () => {
    const { f, s1, s2 } = house();
    const [mid] = f.run('storey.insert', { storeyId: s1, where: 'above', height: 2800 });
    f.run('storey.delete', { storeyId: mid });
    expect(stack(f.model)).toEqual(['1.NP 0/3000', '2.NP 3000/3000']);
    expect(f.model.storeys[s2]?.name).toBe('2.NP');
  });

  it('správa podlaží 4: smazání 1.PP pod ±0,000 vytáhne 2.PP nahoru', () => {
    const { f, s1 } = house();
    const [pp1] = f.run('storey.insert', { storeyId: s1, where: 'below' });
    f.run('storey.insert', { storeyId: pp1, where: 'below' });
    f.run('storey.delete', { storeyId: pp1 });
    expect(stack(f.model)[0]).toBe('1.PP -3000/3000');
  });

  it('správa podlaží 4: podlaží s trámem (ne jen se stěnou) smazat nejde', () => {
    const { f, s2 } = house();
    f.run('beam.create', {
      storeyId: s2,
      role: 'beam',
      start: { x: 0, y: 0, z: 2500 },
      end: { x: 4000, y: 0, z: 2500 },
    });
    expect(f.editor.execute('storey.delete', { storeyId: s2 }).ok).toBe(false);
  });

  it('správa podlaží 5: přejmenování přejmenuje i pracovní okno; prázdný název se odmítne', () => {
    const { f, s1 } = house();
    f.run('storey.update', { storeyId: s1, name: 'Přízemí' });
    expect(f.model.storeys[s1]?.name).toBe('Přízemí');
    const view = Object.values(f.model.views).find((v) => v.storeyId === s1 && !v.saved);
    expect(view?.name).toMatch(/^Přízemí – /);
    expect(f.editor.execute('storey.update', { storeyId: s1, name: '  ' }).ok).toBe(false);
  });
});

describe('základ 12 / fronta 01-12: vložení podlaží a schodiště', () => {
  it('základ 12 / fronta 01-12: vršek schodiště „podlaží + N“ míří dál na stejné podlaží', () => {
    const { f, s1, s2 } = house();
    f.run('storey.create', { name: '3.NP', elevation: 6000, height: 3000 });
    const [id] = f.run('stair.create', {
      storeyId: s1,
      points: [
        { x: 0, y: 0 },
        { x: 5000, y: 0 },
      ],
    });
    f.run('stair.update', { stairId: id, topStoreys: 2 });
    const top = () => f.model.stairs[id as string]?.height.top;
    f.run('storey.insert', { storeyId: s2, where: 'below', height: 2500 });
    expect(top()).toMatchObject({ storeys: 3 });
  });
});

describe('správa podlaží / fronta 01-14: přejmenování podlaží a jeho okna', () => {
  it('správa podlaží / fronta 01-14: s podlažím se přejmenují i uložená okna pojmenovaná po něm', () => {
    const { f, s1 } = house();
    const own = Object.values(f.model.views).find((v) => v.storeyId === s1)!;
    const views = { ...f.model.views, ulozene: { ...own, id: 'ulozene', name: '1.NP – tisk', saved: true } };
    const m = renameStorey({ ...f.model, views }, s1, 'Přízemí');
    expect(m.views['ulozene']?.name).toBe('Přízemí – tisk');
  });

  it('navrh-podhledy P5: pohled na strop se přečísluje s podlažím a nový podhled založí vlastní', () => {
    const { f, s1, s2 } = house();
    const names = () => Object.values(f.model.views).flatMap((v) => (v.kind === 'ceiling' ? [v.name] : []));
    const ceiling = (storeyId: string) =>
      f.run('ceiling.create', { storeyId, points: [vec(0, 0), vec(3000, 0), vec(3000, 3000)] });
    ceiling(s1);
    f.run('storey.update', { storeyId: s1, name: 'Přízemí' });
    expect(names()).toEqual(['Podhledy Přízemí']);
    // Pod patrem: 2.NP se přečísluje na 3.NP a nové podlaží je 2.NP.
    ceiling(s2);
    const [low] = f.run('storey.insert', { storeyId: s2, where: 'below', height: 3000 });
    ceiling(low as string);
    expect(names().sort()).toEqual(['Podhledy 2.NP', 'Podhledy 3.NP', 'Podhledy Přízemí']);
  });
});
