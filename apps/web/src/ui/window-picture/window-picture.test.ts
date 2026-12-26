import {
  DEFAULT_LINTEL,
  buildSample,
  findSample,
  panel,
  sequentialIds,
  type Sample,
  type WindowType,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { NUM_IDS, numDef, viewOf, type NumId } from '../type-editor/window-types/fields.ts';
import { hasSolidLeaf } from '../type-editor/window-types/options.ts';
import { axonometry } from './axo.ts';
import { elevation } from './elev.ts';
import { plan } from './plan.ts';
import { roofSection } from './roof-section.ts';
import { section } from './section.ts';
import { revealStrip, wallDepths } from './wall-edge.ts';

const M = 'maketa-editor-typu';
const model = buildSample(findSample('editor-typu-okna') as Sample, sequentialIds());
const types = Object.values(model.windowTypes);
const byMark = (mark: string) => types.find((t) => t.mark === mark) as WindowType;

const draw = (t: WindowType, v: string, outside = false): string => {
  if (v === 'el') return elevation(t, undefined, outside);
  if (v === 'pl') return plan(t);
  if (v === 'd3') return axonometry(t, undefined, outside);
  return t.roof ? roofSection(t) : section(t);
};
/** Klíče dílů a kót obrázku. */
const keysOf = (svg: string) =>
  new Set([...svg.matchAll(/data-d="([^"]*)"/g)].flatMap((m) => (m[1] ?? '').split(' ')));
/** Text kóty s posledním klíčem `k` (mezery a tenké mezery pryč). */
const dimText = (svg: string, k: string) => {
  const g = [...svg.matchAll(/<g class="d[^"]*"[^>]*data-d="([^"]*)"[^>]*>(.*?)<\/g>/g)];
  const hit = g.find((m) => (m[1] ?? '').split(' ').includes(k));
  return hit?.[2]?.replace(/<[^>]*>/g, '').replace(/\s/g, '');
};

/** Pole, která se u typu ukazují jen podle volby (pravidlo 4). */
function shownNums(t: WindowType): NumId[] {
  const roofOnly: NumId[] = ['seat', 'flashingW', 'slopeMin', 'slopeMax', 'liningT'];
  const wallOnly: NumId[] = [
    ...(['offset', 'overlap', 'revExW', 'revExD', 'revInW', 'revInD', 'lintelH', 'lintelBear'] as const),
    ...(['sillInOver', 'sillInSide', 'sillInTh', 'sillOutOver', 'sillOutSide', 'railing'] as const),
  ];
  wallOnly.push('overlapTop', 'insReveal', 'insRevealTop');
  // Rám v líci zateplení: tloušťka v ostění se neuplatní, říká to věta pod polem.
  const deep = !t.roof && wallDepths(t).front > wallDepths(t).c0 + 1 && wallDepths(t).insulation > 0;
  const off: Partial<Record<NumId, boolean>> = {
    rise: !('rise' in t.shape),
    // Míra, kterou typ nepoužívá – pod polem je věta proč (sec-size, sec-hardware).
    leaf: t.kind !== 'door' || !hasSolidLeaf(t.grid),
    threshold: t.kind !== 'door',
    sash: t.frame.sash === 0 || ['O5', 'O8'].includes(t.mark),
    joint: t.joint === 0,
    overlap: t.kind === 'door',
    overlapTop: t.kind === 'door',
    insReveal: !deep,
    insRevealTop: !deep,
    handleH: t.hardware.handle === 'none' || !!t.roof,
    hinges: !!t.roof || ['O5', 'O8', 'D5', 'D7'].includes(t.mark),
    revExW: t.reveals.exterior.kind === 'straight',
    revExD: t.reveals.exterior.kind !== 'rebate',
    revInW: t.reveals.interior.kind === 'straight',
    revInD: t.reveals.interior.kind !== 'rebate',
    railing: t.railing === 0,
  };
  const sills: NumId[] = ['sillInOver', 'sillInSide', 'sillInTh', 'sillOutOver', 'sillOutSide'];
  return NUM_IDS.filter(
    (id) =>
      !off[id] &&
      !(t.roof ? wallOnly : roofOnly).includes(id) &&
      !(sills.includes(id) && !t.sills[id.startsWith('sillIn') ? 'inner' : 'outer'].on),
  );
}

describe(`${M}: kresby z dat typu`, () => {
  it(`${M} / 5.1: každé číselné pole má svou míru v pohledu, na který přepne`, () => {
    const reveals = {
      exterior: { ...byMark('O2').reveals.exterior, kind: 'rebate' as const, width: 60, depth: 80 },
      interior: { ...byMark('O2').reveals.interior, kind: 'splay' as const, width: 100 },
    };
    // Zapuštěný rám: pruh zateplení v ostění má svou tloušťku na stranách i nahoře.
    const place = { ref: 'core' as const, offset: 80 };
    const deep = { ...byMark('O2'), placement: place, insulationReveal: 20, insulationRevealTop: 25 };
    const missing = [...types, { ...byMark('O2'), reveals }, deep].flatMap((t) =>
      shownNums(t)
        .filter((id) => !keysOf(draw(t, viewOf(id, t))).has(numDef(id).k.split(' ').at(-1) ?? ''))
        .map((id) => `${t.mark} ${id} (${viewOf(id, t)})`),
    );
    expect(missing).toEqual([]);
  });

  it(`${M} / 3: kóty ukazují hodnoty typu a jdou z týchž dat jako pole`, () => {
    const t = byMark('O2');
    expect(dimText(draw(t, 'el'), 'w')).toBe('1500');
    expect(dimText(draw({ ...t, width: 1730 }, 'el'), 'w')).toBe('1730');
    expect(dimText(draw(t, 'pl'), 'overlap')).toBe('30');
    expect(dimText(draw(byMark('D1'), 'sc'), 'thr')).toBe('20');
    expect(dimText(draw(byMark('O9'), 'sc'), 'seat')).toBe('49');
  });

  it(`${M} / 3: každý typ ukázky se nakreslí ve všech pohledech zevnitř i zvenku`, () => {
    for (const t of types)
      for (const v of t.roof ? ['el', 'sc', 'd3'] : ['el', 'pl', 'sc', 'd3'])
        for (const out of [false, true]) {
          const svg = draw(t, v, out);
          expect(svg, `${t.mark} ${v}`).toMatch(/^<svg/);
          expect(svg, `${t.mark} ${v}`).not.toMatch(/NaN|undefined|Infinity/);
        }
  });

  it(`${M} / 3: zvenku je pohled zrcadlově a bez okenní kliky`, () => {
    const t = byMark('O2');
    expect(draw(t, 'el', true)).not.toBe(draw(t, 'el'));
    expect(keysOf(draw(t, 'el')).has('handle')).toBe(true);
    expect(keysOf(draw(t, 'el', true)).has('handle')).toBe(false);
  });

  it('pokyn uživatele 2026-12-26 (kličky ve 3D) 5: 3D náhled má kličku zevnitř, dveře z obou stran, pevné okno ne', () => {
    const has = (t: WindowType, out = false) => keysOf(draw(t, 'd3', out)).has('handle');
    for (const t of types) {
      const fixed = t.grid.kind === 'panel' && ['fixed', 'fixed-sash'].includes(t.grid.op);
      expect([t.mark, has(t)]).toEqual([t.mark, !fixed && t.hardware.handle !== 'none']);
    }
    const tilt = { ...byMark('O2'), grid: panel('tilt') };
    expect(has(tilt)).toBe(true);
  });

  it(`${M} / 1: parapet, překlad a zábradlí jsou v řezu jen zapnuté`, () => {
    const t = byMark('O2');
    const bare = { ...t, sills: byMark('O6').sills, lintel: { ...DEFAULT_LINTEL, on: false } };
    expect(['sin', 'sout', 'lin'].map((k) => keysOf(draw(t, 'sc')).has(k))).toEqual([true, true, true]);
    expect(['sin', 'sout', 'lin'].map((k) => keysOf(draw(bare, 'sc')).has(k))).toEqual([false, false, false]);
    expect(keysOf(draw(byMark('O6'), 'sc')).has('rail')).toBe(true);
  });
});

describe('navrh-nastaveni-zobrazeni / O1: zateplení v ostění v náhledu typu', () => {
  it('navrh-nastaveni-zobrazeni / O1: rám hlouběji než zateplení ukáže pruh v ostění, „nezalamovat“ ho skryje', () => {
    const t: WindowType = { ...byMark('O2'), placement: { ref: 'core', offset: 80 }, insulationReveal: 60 };
    const width = (x: WindowType) => {
      const us = (revealStrip(x, wallDepths(x), 'left') ?? []).map(([u]) => u);
      return us.length ? Math.max(...us) - Math.min(...us) : 0;
    };
    expect(width(t)).toBe(60);
    expect(width({ ...t, insulationReveal: 0 })).toBe(t.joint + 30);
    expect(width({ ...t, placement: { ref: 'core', offset: 0 } })).toBe(0);
    expect(width({ ...t, revealWrap: { exterior: 'none' } })).toBe(0);
    expect(draw({ ...t, insulationReveal: 0 }, 'pl')).not.toBe(draw(t, 'pl'));
  });

  it('navrh-nastaveni-zobrazeni / O1 nahoře: horní míra mění jen řez a má v něm svou kótu; kulaté okno ji nemá', () => {
    const same = (x: WindowType, v: string) => draw(x, v).replace(/wp\d+/g, 'wp');
    const t: WindowType = { ...byMark('O2'), placement: { ref: 'core', offset: 0 } };
    const top = { ...t, insulationOverlapTop: 70 };
    expect(same(top, 'pl')).toBe(same(t, 'pl'));
    expect(same(top, 'sc')).not.toBe(same(t, 'sc'));
    expect(same({ ...t, insulationOverlapTop: 30 }, 'sc')).toBe(same(t, 'sc'));
    expect(keysOf(draw(top, 'sc')).has('overlaptop')).toBe(true);
    expect(keysOf(draw(top, 'pl')).has('overlap')).toBe(true);
    const deep = { ...t, placement: { ref: 'core', offset: 80 }, insulationRevealTop: 60 } as const;
    expect(keysOf(draw(deep, 'sc')).has('insrevealtop')).toBe(true);
    const round: WindowType = { ...t, shape: { kind: 'round' } };
    expect(same({ ...round, insulationOverlapTop: 70 }, 'sc')).toBe(same(round, 'sc'));
  });
});
