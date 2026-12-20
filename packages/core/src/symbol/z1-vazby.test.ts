// Značky 2D Z1 – vazby značky na vlastníka a blok (pravidla jádra: nová vazba patří do celistvosti a mazání).
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../integrity/check.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';

const N = 'navrh-znacky-2d / Z1 vazby';

function north(f: Fixture): string {
  const [b] = f.run('block.create', { name: 'Sever', purpose: 'symbol', units: 'paper' });
  f.run('draft.create', {
    blockId: b,
    shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 0, y: 20 } },
    pen: 3,
  });
  return b as string;
}

describe(`${N}: mazání vlastníka a celistvost`, () => {
  it(`${N}: smazání řezu smaže i jeho značky; model zůstane celistvý`, () => {
    const f = fixture();
    const b = north(f);
    const [sec] = f.run('section.create', { start: { x: -5000, y: 0 }, end: { x: 5000, y: 0 } });
    const [s] = f.run('symbol.place', { sectionId: sec, blockId: b, at: { x: 0, y: 0 } });
    f.run('section.delete', { sectionId: sec });
    expect(f.model.symbols[s as string]).toBeUndefined();
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it(`${N}: smazání výkresu smaže i jeho značky; model zůstane celistvý`, () => {
    const f = fixture();
    const b = north(f);
    const [sh] = f.run('sheet.create', { name: 'Výkres' });
    const [s] = f.run('symbol.place', { sheetId: sh, blockId: b, at: { x: 10, y: 10 } });
    f.run('sheet.delete', { sheetId: sh });
    expect(f.model.symbols[s as string]).toBeUndefined();
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it(`${N}: kontrola celistvosti najde značku s neexistujícím blokem a vlastníkem`, () => {
    const f = fixture();
    const [s] = f.run('symbol.place', { storeyId: f.storeyId, blockId: north(f), at: { x: 0, y: 0 } });
    const one = f.model.symbols[s as string];
    if (!one) throw new Error('chybí značka');
    const broken = {
      ...f.model,
      symbols: { [one.id]: { ...one, blockId: 'nic', owner: { kind: 'storey' as const, storeyId: 'nic' } } },
    };
    const paths = checkIntegrity(broken).map((i) => JSON.stringify(i));
    expect(paths.some((p) => p.includes('blockId'))).toBe(true);
    expect(paths.some((p) => p.includes('owner.storeyId'))).toBe(true);
  });

  it(`${N}: blok vložený jako značka nejde přepnout na jiný účel`, () => {
    const f = fixture();
    const b = north(f);
    f.run('symbol.place', { storeyId: f.storeyId, blockId: b, at: { x: 0, y: 0 } });
    expect(f.editor.execute('block.update', { blockId: b, purpose: 'detail' }).ok).toBe(false);
  });
});
