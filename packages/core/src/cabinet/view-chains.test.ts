// Řetězové kóty skříně po dílcích jako volba pohledu (STAV-nabytek 82 N2a bod 3; výchozí vypnuto).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { effectiveFrame } from '../section/frame.ts';
import { fixture } from '../testing/fixture.ts';
import { pieceViewIds } from '../piece-drawing/names.ts';
import { cabinetAutoDims } from './section-dims.ts';
import type { Cabinet } from './types.ts';

const P = 'STAV-nabytek 82 (N2a)';

function setup() {
  const f = fixture();
  f.line(vec(-1000, 900), vec(2000, 900));
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 300),
    ...{ width: 820, height: 1500, depth: 280, plinth: 80, doors: 2 },
  });
  f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(1500, 300),
    width: 600,
    height: 800,
    depth: 500,
  });
  const c = () => f.model.cabinets?.[id as string] as Cabinet;
  return { f, id: id as string, c };
}

describe('výkres kusu – řetězové kóty (volba pohledu)', () => {
  const dims = (f: ReturnType<typeof setup>['f'], c: Cabinet, sid: string) => {
    const s = f.model.sections[sid]!;
    return cabinetAutoDims(f.model, c, effectiveFrame(f.model.sectionPresets, s), s.scale, s.cabinetChains);
  };

  it(`${P} 3: vypnutá volba = jen hlavní kóty; ve výkresu kusu je zapnutá: řetěz po dílcích a čela s „1/2“`, () => {
    const { f, id, c } = setup();
    f.run('pieceDrawing.create', { targetId: id });
    const sid = pieceViewIds(f.model, id).front!;
    f.run('cabinet.setViewChains', { sectionId: sid, chains: false });
    expect(f.model.sections[sid]!.cabinetChains).toBeUndefined();
    expect(dims(f, c(), sid).map((d) => d.key.split('/')[0])).toEqual(['čelo:celková-š', 'čelo:celková-v']);
    f.run('cabinet.setViewChains', { sectionId: sid, chains: true });
    const all = dims(f, c(), sid);
    const keys = new Set(all.map((d) => d.key.split('/')[0]));
    expect(keys).toEqual(
      new Set([
        'čelo:dílce-š',
        'čelo:dílce-v',
        'čelo:čela-š',
        'čelo:čela-v',
        'čelo:celková-š',
        'čelo:celková-v',
      ]),
    );
    // Dva stejné křídla vedle sebe = „1/2“ na obou.
    expect(all.filter((d) => d.key.startsWith('čelo:čela-š') && d.text === '1/2')).toHaveLength(2);
    // Boky 18 mm v řetězu dílců.
    const widths = all.filter((d) => d.key.startsWith('čelo:dílce-š')).map((d) => Math.round(d.b.x - d.a.x));
    expect(widths[0]).toBe(18);
    expect(widths.at(-1)).toBe(18);
  });
});
