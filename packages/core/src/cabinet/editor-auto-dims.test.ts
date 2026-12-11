// Úpravy automatických kót skříně (připomínka uživatele – kóty 5): smazání jednotlivě i více najednou, smazaná
// zůstane smazaná po přestavbě (základ 16), přepsání čísla změní rozměr dílu, Obnovit vrátí výchozí stav.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { autoDimEdit, autoDimLength, editorAutoDims } from './editor-auto-dims.ts';
import type { Cabinet } from './types.ts';

const P = 'připomínka uživatele (kóty 5)';

function cab() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1000, height: 2000, depth: 600, plinth: 80, shelves: 2, doors: 2 },
  });
  const c = () => f.model.cabinets?.[id as string] as Cabinet;
  return { f, id: id as string, c };
}

describe('úpravy automatických kót skříně', () => {
  it(`${P} / rozhodnutí uživatele 2026-12-11 – 5: smazaná hloubka v řezu zůstane smazaná po přestavbě, Obnovit ji vrátí; neznámý klíč se odmítne`, () => {
    const { f, id, c } = cab();
    const keys = () => editorAutoDims(f.model, c(), 'section').map((d) => d.key);
    const all = keys();
    expect(all).toHaveLength(1);
    f.run('cabinet.hideAutoDims', { cabinetId: id, keys: all });
    f.run('cabinet.setCorpus', { cabinetId: id, width: 1200 });
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    expect(keys()).toEqual([]);
    f.run('cabinet.resetAutoDims', { cabinetId: id });
    expect(keys()).toEqual(all);
    expect(() => f.run('cabinet.hideAutoDims', { cabinetId: id, keys: ['čelo:nesmysl/1'] })).toThrow();
  });

  it(`${P}: celková hloubka v řezu změní hloubku korpusu; čelo nemá automatické kóty`, () => {
    const { f, c } = cab();
    const depth = editorAutoDims(f.model, c(), 'section').find((d) => d.key.includes(':celková-š/'))!;
    const cmd = autoDimEdit(f.model, c(), 'section', depth.key, 650);
    f.run(cmd!.name, cmd!.params);
    expect(autoDimLength(editorAutoDims(f.model, c(), 'section')[0]!)).toBe(650);
    expect(editorAutoDims(f.model, c(), 'front')).toEqual([]);
  });
});
