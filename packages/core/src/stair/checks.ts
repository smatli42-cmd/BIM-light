// Kontroly podle ČSN 73 4130 (katalog-schodiste 15, Ardit „Kontrola ČSN 73 4130“ nahoře v info boxu):
// každé pravidlo má stav a mez v závorce ze sady pravidel typu. Upozorní, nebrání (rozhodnutí 7).
import type { Vec2 } from '../geometry/index.ts';
import { stairRailings } from '../railing/geometry.ts';
import type { Model } from '../model/types.ts';
import { isSquareTurn, segmentDirs } from './path.ts';
import { requiredHeadroom } from './calc.ts';
import type { StairGeometry } from './geometry.ts';
import { stairHeadroom } from './headroom.ts';
import { stairSolids } from './solids.ts';
import { supportParts } from './supports.ts';
import { CANTILEVER_REACH, cantileverWall } from './wall.ts';
import type { Stair, StairRules } from './types.ts';

export type StairCheckKey =
  | 'step'
  | 'riser'
  | 'tread'
  | 'slope'
  | 'risersPerRun'
  | 'width'
  | 'landing'
  | 'headroom'
  | 'fit'
  | 'railing'
  | 'wall'
  | 'support'
  | 'winders';

export interface StairCheck {
  readonly key: StairCheckKey;
  readonly ok: boolean;
  /** Text jako v Arditu: „2h + b = 630 mm (600–650, ideál 630)“. */
  readonly text: string;
  /** Zdroj meze (norma, sada pravidel). */
  readonly source: string;
}

const mm = (v: number) => (Math.round(v * 10) / 10).toString().replace('.', ',');

function basic(g: StairGeometry, s: Stair, r: StairRules, src: string): StairCheck[] {
  const { riser: h, tread: b, slope } = g.steps;
  const step = 2 * h + b;
  const runs = g.layout.runs.map((x) => x.risers);
  const most = Math.max(...runs);
  const least = Math.min(...runs);
  return [
    {
      key: 'step',
      ok: step >= r.stepMin - 0.5 && step <= r.stepMax + 0.5,
      text: `2h + b = ${mm(step)} mm (${r.stepMin}–${r.stepMax}, ideál ${r.stepTarget})`,
      source: src,
    },
    {
      key: 'riser',
      ok: h <= r.riserMax + 1e-6,
      text: `výška stupně ${mm(h)} mm (nejvýš ${r.riserMax})`,
      source: src,
    },
    {
      key: 'tread',
      ok: b >= r.treadMin,
      text: `šířka stupně ${mm(b)} mm (nejméně ${r.treadMin})`,
      source: src,
    },
    {
      key: 'slope',
      ok: slope <= r.slopeMax + 1e-6,
      text: `sklon ${mm(slope)}° (nejvýš ${r.slopeMax}°)`,
      source: src,
    },
    {
      key: 'risersPerRun',
      ok: least >= r.risersMin && most <= r.risersMax,
      text: `stupňů v rameni ${runs.join(' + ')} (${r.risersMin}–${r.risersMax})`,
      source: src,
    },
    {
      key: 'width',
      ok: s.width >= r.widthMin,
      text: `šířka ramene ${mm(s.width)} mm (nejméně ${r.widthMin})`,
      source: src,
    },
  ];
}

/** Doplňkové kontroly: mezipodesta, podchodná výška, délka čáry, zabíhavé stupně. */
function extra(model: Model, g: StairGeometry, s: Stair, r: StairRules, src: string): StairCheck[] {
  const out: StairCheck[] = [];
  const dirs = segmentDirs(g.center);
  const straight = dirs
    .slice(1)
    .some((d, i) => s.corners[i] !== 'winders' && !isSquareTurn(dirs[i] as Vec2, d));
  if (straight && s.landingDepth < s.width)
    out.push({
      key: 'landing',
      ok: false,
      text: `hloubka mezipodesty ${mm(s.landingDepth)} mm (nejméně šířka ramene ${mm(s.width)})`,
      source: src,
    });
  const need = Math.max(r.headroomMin, requiredHeadroom(g.steps.slope));
  const hr = stairHeadroom(model, g.layout);
  out.push({
    key: 'headroom',
    ok: hr.min === null || hr.min >= need - 0.5,
    text:
      hr.min === null
        ? `podchodná výška volná (nejméně ${Math.round(need)})`
        : `podchodná výška ${Math.round(hr.min)} mm nad stupněm ${hr.at} (nejméně ${Math.round(need)})`,
    source: `${src}; 1500 + 750 / cos α`,
  });
  if (g.layout.overflow > 0)
    out.push({
      key: 'fit',
      ok: false,
      text: `čára je krátká o ${Math.round(g.layout.overflow * g.steps.tread)} mm (poslední rameno se prodlouží)`,
      source: 'BIM-light',
    });
  if (g.type.structure === 'cantilever') {
    const w = s.wallId ? cantileverWall(model, s, g, s.wallId) : null;
    out.push({
      key: 'wall',
      ok: !!w,
      text: !s.wallId
        ? 'konzolové schodiště nemá stěnu pro vetknutí stupňů (stair.update › wallId)'
        : w
          ? `stupně vetknuté do stěny (${w.side === 'left' ? 'vlevo' : 'vpravo'}, mezera ${Math.round(Math.abs(w.gap))} mm)`
          : `stěna je dál než ${CANTILEVER_REACH} mm od okraje ramene`,
      source: 'BIM-light – konzolové schodiště (Revit / Archicad)',
    });
  }
  if (s.supports.length)
    for (const sp of supportParts(model, s, g, stairSolids(g, s.width)))
      if (sp.top === null)
        out.push({
          key: 'support',
          ok: false,
          text: `sloupek ${sp.index + 1} neleží pod schodištěm (stair.updateSupport › point)`,
          source: 'BIM-light – podpory ocelového schodiště',
        });
  if (!stairRailings(model, s.id).length)
    out.push({
      key: 'railing',
      ok: false,
      text: 'schodiště nemá zábradlí ani madlo (Zábradlí po nakreslení, railing.createOnStair)',
      source: 'ČSN 73 4130 – madlo aspoň po jedné straně',
    });
  const narrow = g.layout.runs.flatMap((x) => (x.narrowest === null ? [] : [x.narrowest]));
  if (narrow.length) {
    const least = Math.min(...narrow);
    out.push({
      key: 'winders',
      ok: least >= r.winderMin - 0.5,
      text: `nejužší zabíhavý stupeň ${Math.round(least)} mm (nejméně ${r.winderMin})`,
      source: `${src}; kosé stupně v nejužším místě`,
    });
  }
  return out;
}

/** Všechny kontroly schodiště (bez sady pravidel jen délka čáry a zabíhavé stupně). */
export function stairChecks(model: Model, s: Stair, g: StairGeometry): StairCheck[] {
  const r = g.rules;
  if (!r)
    return extra(model, g, s, NO_RULES, 'bez kontrol').filter((c) => c.key === 'fit' || c.key === 'winders');
  const src = r.verified ? r.source : `${r.name} – hodnoty k ověření`;
  return [...basic(g, s, r, src), ...extra(model, g, s, r, src)];
}

const NO_RULES: StairRules = {
  id: '',
  name: '',
  source: '',
  verified: false,
  stepTarget: 630,
  stepMin: 0,
  stepMax: Infinity,
  riserMax: Infinity,
  treadMin: 0,
  slopeMax: 90,
  risersMin: 0,
  risersMax: Infinity,
  widthMin: 0,
  headroomMin: 0,
  winderMin: 0,
};
