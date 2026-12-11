// Zdvojená deska (připomínka uživatele – 7): dělení dvojitou deskou svisle i vodorovně, zdvojení existující
// příčky, mezera mezi deskami; kresba, legenda a kóty počítají obě desky.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { barOfBoard } from './double.ts';
import { editorAutoDims } from './editor-auto-dims.ts';
import { cabinetParts } from './parts.ts';
import type { Cabinet } from './types.ts';

const P = 'připomínka uživatele (zdvojená deska 7)';

function cab() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1000, height: 2000, depth: 600, plinth: 80 },
  });
  const c = () => f.model.cabinets?.[id as string] as Cabinet;
  const named = (s: string) => c().boards.filter((b) => b.name.includes(s));
  return { f, id: id as string, c, named };
}

describe('zdvojená deska', () => {
  it(`${P}: svisle dvojitou deskou – dvě příčky těsně vedle sebe (nulová spára) uprostřed skříně`, () => {
    const { f, id, named } = cab();
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols', double: true });
    const [a, b] = named('příčka zdvojená').sort((p, q) => p.x - q.x);
    expect(a && b).toBeTruthy();
    expect(b!.x - (a!.x + a!.thickness)).toBe(0);
    expect((a!.x + b!.x + b!.thickness) / 2).toBe(500);
  });

  it(`${P}: vodorovně dvojitou deskou s mezerou 10 mm – dvě pevné police, mezi nimi 10`, () => {
    const { f, id, named } = cab();
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'rows', double: true, gap: 10 });
    const [lo, hi] = named('police pevná zdvojená').sort((p, q) => p.z - q.z);
    expect(hi!.z - (lo!.z + lo!.thickness)).toBe(10);
  });

  it(`${P}: zdvojit existující příčku a zpět; legenda a kóty počítají obě desky`, () => {
    const { f, id, c, named } = cab();
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    const bar = named('příčka')[0]!;
    const at = barOfBoard(c(), bar.id)!;
    expect(at.gap).toBeNull();
    f.run('cabinet.doubleBar', { cabinetId: id, path: at.path, double: true });
    // Jméno první desky zůstane (uživatel ho mohl přejmenovat); desky dělení podle klíče gen.
    const bars = () => c().boards.filter((b) => b.gen?.startsWith('bar:'));
    expect(bars()).toHaveLength(2);
    expect(barOfBoard(c(), bars()[0]!.id)?.gap).toBe(0);
    // Legenda: korpus = 2 boky + dno + strop + 2 příčky (dílce stejného rozměru se sčítají).
    const carcass = cabinetParts(f.model, c()).filter((p) => p.role === 'carcass');
    expect(carcass.reduce((a, p) => a + p.count, 0)).toBe(6);
    // Kóty: světlosti obou skříní, tloušťky desek ne.
    const lights = editorAutoDims(f.model, c(), 'front').filter((d) => d.key.includes(':dílce-š/'));
    expect(lights).toHaveLength(2);
    f.run('cabinet.doubleBar', { cabinetId: id, path: at.path, double: false });
    expect(bars()).toHaveLength(1);
  });

  it(`${P} / kontrola: zdvojení je uložená vlastnost – po změně tloušťky korpusu 18 → 25 dvě desky po 25`, () => {
    const { f, id, c } = cab();
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols', double: true });
    f.run('cabinet.setRole', { cabinetId: id, role: 'carcass', thickness: 25 });
    f.run('cabinet.setCorpus', { cabinetId: id, width: 1000 });
    const bars = c()
      .boards.filter((b) => b.gen?.startsWith('bar:'))
      .sort((a, b) => a.x - b.x);
    expect(bars.map((b) => b.thickness)).toEqual([25, 25]);
    expect(bars[1]!.x - (bars[0]!.x + 25)).toBe(0);
    expect(barOfBoard(c(), bars[0]!.id)?.gap).toBe(0);
  });
});
