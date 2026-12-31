// Zkouška zkoušky: poškozený model a špatný výstup zátěžová zkouška opravdu pozná (docs/zatezova-zkouska.md).
import { describe, expect, it } from 'vitest';
import { ceilingIssues } from '../../ceiling/check.ts';
import { solvedCeiling } from '../../ceiling/solve.ts';
import { vec } from '../../geometry/index.ts';
import type { Model } from '../../model/types.ts';
import { fixture } from '../fixture.ts';
import { freezer, integrityOf, outputProblems, sameData, signature, soundness } from './checks.ts';
import { stressRun } from './run.ts';

const P = 'zatezova-zkouska / Co se kontroluje';

function house() {
  const f = fixture();
  f.line(vec(0, 0), vec(5000, 0));
  const wall = Object.values(f.model.elements)[0];
  if (!wall) throw new Error('stěna chybí');
  return { model: f.model, wall };
}

const withWall = (m: Model, patch: object): Model => {
  const w = Object.values(m.elements)[0];
  return { ...m, elements: { [w?.id ?? '']: { ...w, ...patch } } } as unknown as Model;
};

describe(P, () => {
  it(`${P}: odkaz do prázdna a nečíslo jsou porušení, zdravý model ne`, () => {
    const { model } = house();
    const before = integrityOf(model);
    expect(soundness(before, model).problem).toBeNull();
    expect(soundness(before, withWall(model, { storeyId: 'neexistuje' })).problem?.kind).toBe('celistvost');
    const path = { kind: 'line', start: vec(NaN, 0), end: vec(5000, 0) };
    // Uložení nečíslo odmítne výjimkou; průběh ji zapíše jako pád kroku.
    expect(() => soundness(before, withWall(model, { path }))).toThrow(/Neplatné číslo/);
  });

  it(`${P}: co se uložením ztratí, je nález`, () => {
    const { model } = house();
    const lost = { ...model, project: { ...model.project, name: () => 'funkce se do JSON neuloží' } };
    expect(soundness(integrityOf(model), lost as unknown as Model).problem?.kind).toBe('uložení');
    expect(sameData({ a: 1 }, { a: 1, b: undefined })).toBe(true);
    expect(sameData({ a: [1, 2] }, { a: [2, 1] })).toBe(false);
  });

  it(`${P}: změna modelu na místě spadne`, () => {
    const { model } = house();
    freezer()(model);
    expect(() => Object.assign(model.project, { name: 'jinak' })).toThrow(TypeError);
  });

  it(`${P}: pád, nečíslo a vynechaný prvek ve výstupu jsou nálezy`, () => {
    const { model } = house();
    const kinds = (run: (m: Model) => unknown) => outputProblems(model, [['X', run]]).map((p) => p.message);
    expect(kinds(() => ({ ok: 1 }))).toEqual([]);
    expect(kinds(() => ({ x: NaN }))).toHaveLength(1);
    expect(kinds(() => ({ skipped: [{ kind: 'wall', reason: 'vada' }] }))).toHaveLength(1);
    expect(kinds(() => (null as unknown as { x: number }).x)).toHaveLength(1);
  });

  it(`${P}: základ přesunutý celý do jiného export vynechá schválně, jiný vynechaný základ je nález`, () => {
    const f = fixture();
    const line = (y: number) => ({ kind: 'line', start: vec(0, y), end: vec(5000, y) });
    const strip = { storeyId: f.storeyId, width: 600, top: { at: 'level', offset: -800 }, bottom: -1200 };
    f.run('footing.create', { ...strip, path: line(0) });
    const [id = ''] = f.run('footing.create', { ...strip, path: line(3000) }) as string[];
    const skipped = [{ kind: 'footing', id, reason: 'nemá vlastní tvar' }];
    const found = () => outputProblems(f.model, [['IFC', () => ({ skipped })]]);
    expect(found()).toHaveLength(1);
    f.run('selection.move', { footingIds: [id], vector: vec(0, -3000) });
    expect(found()).toEqual([]);
  });

  it(`${P}: základ bez výšky hlásí kontrola modelu (VO2612-1), export ho vynechá; jiný vynechaný je nález`, () => {
    const f = fixture();
    const path = { kind: 'line', start: vec(0, 0), end: vec(5000, 0) };
    const strip = { storeyId: f.storeyId, path, width: 600, bottom: -1200 };
    const [ok = ''] = f.run('footing.create', { ...strip, top: { at: 'level', offset: -800 } }) as string[];
    const found = (id: string) =>
      outputProblems(f.model, [['IFC', () => ({ skipped: [{ kind: 'footing', id, reason: 'nemá tvar' }] })]]);
    expect(found(ok)).toHaveLength(1);
    const flat = {
      ...f.model,
      footings: { ...f.model.footings, [ok]: { ...f.model.footings[ok]!, bottom: -800 } },
    };
    const skipped = [{ kind: 'footing', id: ok, reason: 'nemá tvar' }];
    expect(outputProblems(flat, [['IFC', () => ({ skipped })]])).toEqual([]);
  });

  it(`${P}: podhled celý nad střechou hlásí kontrola modelu, export ho vynechá; jiný vynechaný je nález`, () => {
    const f = fixture();
    f.run('storey.create', { name: '2.NP', elevation: 9000, height: 3000 });
    const points = [vec(3000, 1000), vec(5000, 1000), vec(5000, 2500), vec(3000, 2500)];
    const [id = ''] = f.run('ceiling.create', {
      storeyId: f.storeyId,
      points,
      clearHeight: 8800,
    }) as string[];
    const skipped = [{ kind: 'ceiling', id, reason: 'nemá plochu' }];
    const found = () => outputProblems(f.model, [['IFC', () => ({ skipped })]]);
    expect(found()).toHaveLength(1);
    const rect = { a: vec(0, 0), b: vec(9000, 6000) };
    f.run('roof.create', { storeyId: f.storeyId, typeId: 'roof-type-tiles-240', rect });
    const s = solvedCeiling(f.model, id)!;
    expect(ceilingIssues(f.model, s).map((i) => [i.kind, i.message])).toEqual([
      ['noShape', expect.stringContaining('nad střechou')],
    ]);
    expect(found()).toEqual([]);
  });

  it(`${P}: stejné semínko dá stejný průběh, otisk nálezu nezávisí na id`, () => {
    // Jen příkazy stěn a podlaží: nový příkaz jinde v registru by posloupnost posunul třeba na drahý výpočet.
    const only = (name: string) => /^(wall|storey)\./.test(name);
    const run = () => stressRun({ base: house().model, corpus: new Map(), seed: 7, steps: 15, only });
    expect(run().steps).toEqual(run().steps);
    const a = signature({ kind: 'x', message: 'Stěna 020000000000007m000001: 12,5 mm' });
    expect(a).toBe(signature({ kind: 'x', message: 'Stěna 020000000000003G000004: 7,1 mm' }));
  });
});
