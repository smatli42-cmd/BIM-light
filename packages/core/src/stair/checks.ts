// Kontroly podle ČSN 73 4130 (katalog-schodiste 15, Ardit „Kontrola ČSN 73 4130“ nahoře v info boxu):
// každé pravidlo má stav a mez v závorce ze sady pravidel typu. Upozorní, nebrání (rozhodnutí 7).
import { arcFixes } from './fixes-arc.ts';
import { dot, type Vec2 } from '../geometry/index.ts';
import { stairRailings } from '../railing/geometry.ts';
import type { Model } from '../model/types.ts';
import { requiredHeadroom } from './calc.ts';
import { mm, stepChecks, type StairCheck } from './checks-steps.ts';
import { winderFixes } from './fixes-winders.ts';
import { clashChecks } from './clash-checks.ts';
import { floorChecks } from './floors-checks.ts';
import { stairGeometry, type StairGeometry } from './geometry.ts';
import { selfHeadroom, spindleChecks, spindleOf } from './checks-spindle.ts';
import { stairHeadroom } from './headroom.ts';
import { stairSolids } from './solids.ts';
import { supportParts } from './supports.ts';
import { CANTILEVER_REACH, cantileverWall } from './wall.ts';
import type { Stair, StairRules } from './types.ts';
/** Doplňkové kontroly: mezipodesta, podchodná výška, délka čáry, zabíhavé stupně. */
function extra(model: Model, g: StairGeometry, s: Stair, r: StairRules, src: string): StairCheck[] {
  const out: StairCheck[] = [];
  const shallow = shallowLanding(g);
  if (shallow)
    out.push({
      key: 'landing',
      ok: false,
      text: `hloubka mezipodesty ${mm(shallow.depth)} mm (nejméně šířka ramene ${mm(shallow.width)})`,
      source: src,
    });
  const need = Math.max(r.headroomMin, requiredHeadroom(g.steps.slope));
  const slab = stairHeadroom(model, g.layout, s.status);
  const self = selfHeadroom(g);
  const hr = self && (slab.min === null || self.min < slab.min) ? self : slab;
  out.push({
    key: 'headroom',
    ok: hr.min === null || hr.min >= need - 0.5,
    text:
      hr.min === null
        ? `podchodná výška volná (nejméně ${Math.round(need)})`
        : `podchodná výška ${Math.round(hr.min)} mm nad stupněm ${hr.at} (nejméně ${Math.round(need)})`,
    source: `${src}; 1500 + 750 / cos α`,
  });
  if (g.layout.overflow > 0) {
    // Přesah je v násobcích b posledního ramene (skeleton-layout.ts).
    const b = g.layout.runs[g.layout.runs.length - 1]?.going ?? g.steps.tread;
    out.push({
      key: 'fit',
      ok: false,
      text: `čára je krátká o ${Math.round(g.layout.overflow * b)} mm (poslední rameno se prodlouží)`,
      source: 'BIM-light',
    });
  }
  out.push(...spindleChecks(g, s));
  // Vřetenové: stupně nese vřeteno, ne stěna (konzolová kontrola stěny se nepoužije).
  if (g.type.structure === 'cantilever' && !spindleOf(g.type)) {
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
    for (const sp of supportParts(model, s, g, stairSolids(g)))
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
  // Vřetenové: stupně se u vřetena sbíhají ze své podstaty – posuzuje se b na výstupní čáře (Rozhodl Code 133).
  const spindle = !!spindleOf(g.type);
  const narrow = g.layout.runs
    .filter((x) => !(spindle && x.arc))
    .flatMap((x) => (x.narrowest === null ? [] : [x.narrowest]));
  if (narrow.length) {
    const least = Math.min(...narrow);
    const ok = least >= r.winderMin - 0.5;
    // Po oblouku (K4) je nejužší místo tětiva stupně na vnitřním okraji (u zrcadla / vřetena).
    const arc = g.layout.runs.some((x) => x.arc && x.narrowest !== null && x.narrowest <= least + 0.01);
    out.push({
      key: 'winders',
      ok,
      text: `${arc ? 'nejužší stupeň u vnitřního okraje' : 'nejužší zabíhavý stupeň'} ${Math.round(least)} mm (nejméně ${r.winderMin})`,
      source: `${src}; kosé stupně v nejužším místě`,
      ...(ok
        ? {}
        : {
            fixes: [
              ...arcFixes(model, s, g, r.winderMin, stairGeometry),
              ...winderFixes(model, s, r.winderMin, stairGeometry),
            ],
          }),
    });
  }
  return out;
}

/** Mezipodesta mezi rameny stejného směru mělčí než šířka ramene (z kostry), nebo null. */
function shallowLanding(g: StairGeometry): { depth: number; width: number } | null {
  const fl = g.skeleton.flights;
  for (let i = 1; i < fl.length; i++) {
    const [a, b] = [fl[i - 1] as (typeof fl)[number], fl[i] as (typeof fl)[number]];
    if (a.winders || b.winders || dot(a.dir, b.dir) < 0.999) continue;
    const pts = g.skeleton.landings.filter((l) => Math.abs(l.z - b.zStart) < 0.01).flatMap((l) => l.outline);
    if (!pts.length) continue;
    const us = pts.map((p: Vec2) => dot(p, a.dir));
    const depth = Math.max(...us) - Math.min(...us);
    if (depth < a.width - 0.5) return { depth, width: a.width };
  }
  return null;
}

/**
 * Všechny kontroly schodiště (bez sady pravidel jen délka čáry a zabíhavé stupně). Kontrola nikdy nebrání
 * příkazu, jen vrací nálezy (rozhodnutí C2); sada pravidel „Stávající schodiště“ (`silent`) nehlásí nic.
 */
export function stairChecks(model: Model, s: Stair, g: StairGeometry): StairCheck[] {
  // Model i schodiště jsou neměnné: stejná dvojice = stejné kontroly (info box, souhrny AI – kontrola K3a).
  let byStair = CACHE.get(model);
  if (!byStair) CACHE.set(model, (byStair = new WeakMap()));
  const hit = byStair.get(s);
  if (hit) return hit;
  const out = computeChecks(model, s, g);
  byStair.set(s, out);
  return out;
}

const CACHE = new WeakMap<Model, WeakMap<Stair, StairCheck[]>>();

function computeChecks(model: Model, s: Stair, g: StairGeometry): StairCheck[] {
  const r = g.rules;
  if (r?.silent) return [];
  // Kolize se stěnami a dveřmi (K3) hlídají i opravy ostatních nálezů: stopa nesmí vést za líc stěny (K0-1).
  const clash = clashChecks(model, s, g, r);
  const guarded = (list: StairCheck[]) =>
    list.map((c) => (c.fixes?.length ? { ...c, fixes: clash.guard(c.fixes) } : c));
  if (!r)
    return [
      ...guarded(
        extra(model, g, s, NO_RULES, 'bez kontrol').filter((c) => c.key === 'fit' || c.key === 'winders'),
      ),
      ...floorChecks(s, g),
    ];
  const src = r.verified ? r.source : `${r.name} – hodnoty k ověření`;
  return [
    ...guarded([...stepChecks(g, s, r, src), ...extra(model, g, s, r, src)]),
    ...clash.checks,
    ...floorChecks(s, g),
  ];
}

/** Jen nálezy (co neprošlo) – pro dotaz `stair.check` a seznam schodišť s nálezy (doplněk E15). */
export const stairFindings = (model: Model, s: Stair, g: StairGeometry): StairCheck[] =>
  stairChecks(model, s, g).filter((c) => !c.ok);

export type { StairCheck, StairCheckKey } from './checks-steps.ts';
export type { StairFix } from './fixes.ts';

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
  silent: false,
};
