import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { sectionFrame } from '../section/frame.ts';
import { fixture } from '../testing/fixture.ts';
import { fillElevation, type FillViewOptions } from './section-proj.ts';

function setup(template = 'okno-1k') {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(5000, 0));
  const [o] = f.run('window.place', { wallId: w, template, offset: 2000, openSide: 'ref' });
  const op = () => f.model.openings[o as string]!;
  return { f, op };
}

/** Pohledy na okno z obou stran stěny (značky v každém). */
function views(f: ReturnType<typeof fixture>, op: ReturnType<typeof setup>['op'], opt: FillViewOptions) {
  const out: { marks: NonNullable<ReturnType<typeof fillElevation>>['marks'] }[] = [];
  for (const y of [-3000, 3000])
    for (const direction of ['left', 'right'] as const) {
      const fr = sectionFrame({ points: [vec(-1000, y), vec(6000, y)], direction, depth: null });
      const e = fillElevation(f.model, op(), fr, opt);
      if (e) out.push({ marks: e.marks });
    }
  return out;
}

const ALL: FillViewOptions = { opening: true, hardware: true, rosette: true, lock: false, sills: true };
/** Výchozí položky podle podrobnosti (Studie = hrubá: bez rozety). */
const BY_DETAIL = { coarse: { rosette: false }, medium: { rosette: true } } as const;

describe('pokyn uživatele 2026-11-30 / ČSN 01 3420: směr otevírání a kování v pohledu', () => {
  it('otvírání k pozorovateli plně, od něj (zvenku) čárkovaně; okenní klika jen ze strany otvírání', () => {
    const { f, op } = setup();
    const vs = views(f, op, ALL);
    expect(vs).toHaveLength(2);
    const dashedSides = vs.map((v) => v.marks.filter((m) => m.role === 'otvírání').every((m) => m.dashed));
    expect(dashedSides.sort()).toEqual([false, true]);
    for (const v of vs) {
      const dashed = v.marks.filter((m) => m.role === 'otvírání').every((m) => m.dashed);
      const hw = v.marks.filter((m) => m.role === 'kování').length;
      expect(hw > 0).toBe(!dashed);
    }
  });

  it('STAV-okna-dvere 43: Studie (hrubá) jako Projekt, jen hlavní směr až volbou mainOnly; vypnuté položky = žádné značky', () => {
    const { f, op } = setup();
    const count = (detail: keyof typeof BY_DETAIL, mainOnly = false) =>
      Math.max(
        ...views(f, op, { ...ALL, ...BY_DETAIL[detail], mainOnly }).map(
          (v) => v.marks.filter((m) => m.role === 'otvírání').length,
        ),
      );
    expect(count('coarse')).toBe(count('medium'));
    expect(count('medium')).toBe(2 * count('coarse', true));
    const none = views(f, op, { ...ALL, opening: false, hardware: false });
    expect(none.every((v) => v.marks.length === 0)).toBe(true);
  });

  it('kování ve třech podrobnostech: hrubá jen páka, střední s rozetou', () => {
    const { f, op } = setup();
    const hw = (detail: keyof typeof BY_DETAIL) =>
      Math.max(
        ...views(f, op, { ...ALL, ...BY_DETAIL[detail] }).map(
          (v) => v.marks.filter((m) => m.role === 'kování').length,
        ),
      );
    expect(hw('coarse')).toBe(1);
    expect(hw('medium')).toBe(2);
  });
});
