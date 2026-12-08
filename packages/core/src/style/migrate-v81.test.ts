// navrh-schodiste-materialy-rez (MS1): migrace 81 → 82 – schodiště v řezu se šrafou materiálu dílů.
import { describe, expect, it } from 'vitest';
import { CATEGORY_GRAPHICS } from './presets/defaults.ts';
import { projectV81toV82 } from './migrate-v81.ts';

type Obj = Record<string, unknown>;
const cats = (d: Obj) => ((d['display'] as Obj)['categoryGraphics'] as Obj)['stair'];

describe('navrh-schodiste-materialy-rez MS1: migrace 81 → 82', () => {
  it('navrh-schodiste-materialy-rez MS1: kategorie Schodiště dostane šrafu materiálu jako nový projekt', () => {
    const d = projectV81toV82({ display: { categoryGraphics: { wall: { cutPen: 6 } } } });
    expect(cats(d)).toEqual(CATEGORY_GRAPHICS.stair);
  });

  it('navrh-schodiste-materialy-rez MS1: vlastní nastavení schodiště zůstane (i šrafa „bez šrafy“)', () => {
    const d = projectV81toV82({ display: { categoryGraphics: { stair: { hatch: 'none', cutPen: 4 } } } });
    expect(cats(d)).toEqual({ hatch: 'none', cutPen: 4 });
    const e = projectV81toV82({ display: { categoryGraphics: { stair: { cutPen: 4 } } } });
    expect(cats(e)).toEqual({ hatch: 'material', cutPen: 4 });
  });

  it('navrh-schodiste-materialy-rez MS1: poškozená data projdou beze změny', () => {
    expect(projectV81toV82({})).toEqual({});
  });
});
