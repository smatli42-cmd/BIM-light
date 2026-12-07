// Dotazy na schodiště (S1): spočítané stupně, ramena, podesty a kontroly ČSN (stejná data jako sekce
// Kontrola ČSN 73 4130 v info boxu, S2), řešitel variant a typy / sady pravidel – AI vidí totéž co UI.
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { stairSteps, stepsLabel } from '../stair/calc.ts';
import { stairChecks } from '../stair/checks.ts';
import { allStairs, stairGeometry, type StairGeometry } from '../stair/geometry.ts';
import { stairSolids } from '../stair/solids.ts';
import { startFootingOf, supportParts, type SupportFooting } from '../stair/supports.ts';
import type { Stair } from '../stair/types.ts';
import { stairTypeUsage } from '../stair/library.ts';
import { stairHoles } from '../stair/opening.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;
const pt1 = (p: { x: number; y: number }) => ({ x: r1(p.x), y: r1(p.y) });

/** Spočítané sloupky a patky (S5a): profil, spodek, vršek, délka, patka; startFootingAt = blok pod nástupem. */
function supportInfo(m: Model, s: Stair, g: StairGeometry) {
  const block = (f: SupportFooting | null) =>
    f && { outline: f.outline, bottom: r1(f.bottom), top: r1(f.top) };
  return {
    supportParts: supportParts(m, s, g, stairSolids(g)).map((x) => ({
      index: x.index,
      point: x.point,
      profile: x.label,
      bottom: r1(x.bottom),
      top: x.top === null ? null : r1(x.top),
      length: x.top === null ? null : r1(x.top - x.bottom),
      footing: block(x.footing),
    })),
    startFootingAt: block(startFootingOf(s, g)),
  };
}

export const stairList = defineQuery<{ stairId?: string; storeyId?: string }, unknown>({
  name: 'stair.list',
  label: 'Schodiště',
  description:
    'Schodiště: id, podlaží, typ, footprintFrom (line = stopa z čáry, zones = po zónách; stopu a kostru vrací stair.get), division, čára points a lineAt, šířka, zalomení, stav; spočítané bottom / top (mm nad ' +
    '±0), height H, risers n, riser h (mm, přesně), tread b, slope (°), label „16 × 172,5/280“, ramena runs ' +
    '(počet výšek a nášlapů, nástup z, winders = se zabíhavými stupni, narrowest = nejužší zabíhavý stupeň na ' +
    'vnitřním okraji v mm), treads = spočítané stupně (číslo, rameno, obrys), winderMethod = vyrovnání ' +
    'zabíhavých stupňů, podesty landings (obrys, z), checks = kontroly ČSN 73 4130 (ok, text ' +
    's mezí, zdroj), ok = všechny kontroly prošly, supportParts = spočítané sloupky (profil, bottom, top, ' +
    'length; top null = sloupek neleží pod schodištěm; footing = patka), startFootingAt = patka pod nástupem, holes = otvory ve stropě vyříznuté schodištěm (locked = ručně upravený). error = proč nejde spočítat.',
  group: 'Schodiště',
  params: S.object({ stairId: S.id, storeyId: S.id }, []),
  run: (m: Model, p) =>
    allStairs(m)
      .filter((s) => (!p.stairId || s.id === p.stairId) && (!p.storeyId || s.storeyId === p.storeyId))
      .map((s) => {
        const base = {
          id: s.id,
          storeyId: s.storeyId,
          typeId: s.typeId,
          footprintFrom: s.footprintFrom,
          division: s.division,
          points: s.points,
          lineAt: s.lineAt,
          width: s.width,
          corners: s.corners,
          winderMethod: s.winderMethod,
          landingDepth: s.landingDepth,
          height: s.height,
          railings: s.railings,
          supports: s.supports,
          startFooting: s.startFooting,
          holes: stairHoles(m, s.id).map((o) => ({
            id: o.id,
            storeyId: o.storeyId,
            locked: !!o.generator?.locked,
          })),
          status: s.status,
        };
        const g = stairGeometry(m, s);
        if (typeof g === 'string') return { ...base, error: g };
        const checks = stairChecks(m, s, g);
        const st = g.steps;
        return {
          ...base,
          bottom: g.bottom,
          top: g.top,
          H: r1(st.height),
          risers: st.risers,
          riser: r1(st.riser),
          tread: st.tread,
          slope: r1(st.slope),
          label: stepsLabel(st.risers, st.riser, st.tread),
          runs: g.layout.runs.map((x) => ({
            risers: x.risers,
            treads: x.treads,
            zStart: r1(x.zStart),
            winders: x.winders,
            narrowest: x.narrowest === null ? null : r1(x.narrowest),
          })),
          treads: g.layout.treads.map((t) => ({
            number: t.number,
            run: t.run + 1,
            outline: t.outline.map(pt1),
          })),
          landings: g.layout.landings.map((l) => ({ outline: l.outline, z: r1(l.z) })),
          ...supportInfo(m, s, g),
          checks,
          ok: checks.every((c) => c.ok),
        };
      }),
});

export const stairSolve = defineQuery<{ height: number; typeId?: string; variants?: number }, unknown>({
  name: 'stair.solve',
  label: 'Návrh stupňů schodiště',
  description:
    'Řešitel bez zápisu (Archicad Solver): pro konstrukční výšku height (mm) a typ typeId (chybí = první typ, ' +
    'jinak 170/290) vrátí varianty počtu stupňů od nejmenšího vyhovujícího: risers n, riser h, tread b, slope, ' +
    'step 2h + b, label, délka rovného ramene length = (n − 1) × b a délky ramen dvouramenného split.',
  group: 'Schodiště',
  params: S.object(
    {
      height: S.number('konstrukční výška (mm)', { exclusiveMinimum: 0 }),
      typeId: S.id,
      variants: S.number('počet variant (výchozí 3)', { minimum: 1, maximum: 8 }),
    },
    ['height'],
  ),
  run(m: Model, p) {
    const t = (p.typeId && m.stairTypes?.[p.typeId]) || Object.values(m.stairTypes ?? {})[0];
    const riserMax = t?.riserMax ?? 170;
    const treadMin = t?.treadMin ?? 290;
    const first = stairSteps(p.height, riserMax, treadMin).risers;
    return Array.from({ length: p.variants ?? 3 }, (_, i) => {
      const st = stairSteps(p.height, riserMax, treadMin, 630, first + i);
      const r = Math.ceil(st.risers / 2);
      return {
        risers: st.risers,
        riser: r1(st.riser),
        tread: st.tread,
        slope: r1(st.slope),
        step: r1(2 * st.riser + st.tread),
        label: stepsLabel(st.risers, st.riser, st.tread),
        length: (st.risers - 1) * st.tread,
        split: [(r - 1) * st.tread, (st.risers - r - 1) * st.tread],
      };
    });
  },
});

export const stairTypeList = defineQuery<{ typeId?: string }, unknown>({
  name: 'stairType.list',
  label: 'Typy schodišť',
  description:
    'Typy schodišť: id, název, značka, riserMax, treadMin, konstrukce structure, tloušťka desky, materiál, ' +
    'sada pravidel rulesId, zobrazení v půdorysu plan a počet schodišť used. Prázdný seznam = výchozí typ ' +
    '„Schodiště 170/290“ se zkopíruje s prvním schodištěm.',
  group: 'Schodiště',
  examples: [{}],
  params: S.object({ typeId: S.id }, []),
  run: (m: Model, p) =>
    Object.values(m.stairTypes ?? {})
      .filter((t) => !p.typeId || t.id === p.typeId)
      .map((t) => ({ ...t, used: stairTypeUsage(m, t.id) })),
});

export const stairRulesList = defineQuery<Record<string, never>, unknown>({
  name: 'stairRules.list',
  label: 'Pravidla schodišť',
  description:
    'Sady normových pravidel schodišť (ČSN 73 4130 – rodinný dům a byt, bytový dům, vedlejší a do podkroví): ' +
    'meze kroku 2h + b, výšky a šířky stupně, sklonu, stupňů v rameni, šířky ramene, podchodné výšky; ' +
    'verified = ověřeno uživatelem v textu normy.',
  group: 'Schodiště',
  examples: [{}],
  params: S.object({}, []),
  run: (m: Model) => Object.values(m.stairRules ?? {}),
});
