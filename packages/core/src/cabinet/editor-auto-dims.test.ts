// Úpravy automatických kót skříně (připomínka uživatele – kóty 5): smazání jednotlivě i více najednou, smazaná
// zůstane smazaná po přestavbě (základ 16), přepsání čísla změní rozměr dílu, Obnovit vrátí výchozí stav.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { autoDimEdit, autoDimLength, editorAutoDims } from './editor-auto-dims.ts';
import { laidSpaces } from './spaces.ts';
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
  it(`${P}: smazání více kót najednou; po přestavbě (jiná šířka) zůstanou smazané, Obnovit je vrátí`, () => {
    const { f, id, c } = cab();
    const keys = () => editorAutoDims(f.model, c(), 'front').map((d) => d.key);
    const all = keys();
    const gone = all.filter((k) => k.includes(':čela-š/'));
    expect(gone.length).toBeGreaterThan(1);
    f.run('cabinet.hideAutoDims', { cabinetId: id, keys: gone });
    expect(keys().filter((k) => gone.includes(k))).toEqual([]);
    f.run('cabinet.setCorpus', { cabinetId: id, width: 1200 });
    expect(keys().filter((k) => gone.includes(k))).toEqual([]);
    f.run('cabinet.resetAutoDims', { cabinetId: id });
    expect(keys()).toEqual(all);
  });

  it(`${P} / kontrola: klíč kóty je podle dílců na koncích – po dalším dělení vlevo zůstane pravá světlost smazaná`, () => {
    const { f, id, c } = cab();
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    const lights = () =>
      editorAutoDims(f.model, c(), 'front')
        .filter((d) => d.key.includes(':dílce-š/'))
        .sort((a, b) => a.a.x - b.a.x);
    const right = lights()[1]!.key;
    f.run('cabinet.hideAutoDims', { cabinetId: id, keys: [right] });
    f.run('cabinet.splitSpace', { cabinetId: id, path: [0], dir: 'cols' });
    expect(lights()).toHaveLength(2);
    expect(lights().map((d) => d.key)).not.toContain(right);
    expect(() => f.run('cabinet.hideAutoDims', { cabinetId: id, keys: ['čelo:nesmysl/1'] })).toThrow();
  });

  it(`${P}: přepsání světlosti levého sloupce změní velikost přihrádky (jako kóta-políčko čela)`, () => {
    const { f, id, c } = cab();
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    const lights = editorAutoDims(f.model, c(), 'front').filter((d) => d.key.includes(':dílce-š/'));
    expect(lights.length).toBe(2);
    const left = lights[0]!;
    const cmd = autoDimEdit(f.model, c(), 'front', left.key, 400);
    expect(cmd?.name).toBe('cabinet.setSpaceSize');
    f.run(cmd!.name, cmd!.params);
    const sp = laidSpaces(c()).spaces[0]!;
    expect(Math.round(sp.rect.x1 - sp.rect.x0)).toBe(400);
    const again = editorAutoDims(f.model, c(), 'front').filter((d) => d.key.includes(':dílce-š/'));
    expect(autoDimLength(again[0]!)).toBe(400);
  });

  it(`${P}: celková hloubka v řezu změní hloubku korpusu; sokl přepsat nejde (null)`, () => {
    const { f, c } = cab();
    const depth = editorAutoDims(f.model, c(), 'section').find((d) => d.key.includes(':celková-š/'))!;
    const cmd = autoDimEdit(f.model, c(), 'section', depth.key, 650);
    f.run(cmd!.name, cmd!.params);
    expect(autoDimLength(editorAutoDims(f.model, c(), 'section').find((d) => d.key === depth.key)!)).toBe(
      650,
    );
    const plinth = editorAutoDims(f.model, c(), 'front').find((d) => d.key.includes(':dílce-v/kraj~'))!;
    expect(autoDimLength(plinth)).toBe(80);
    expect(autoDimEdit(f.model, c(), 'front', plinth.key, 100)).toBeNull();
  });
});
