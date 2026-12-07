// Dotazy na zábradlí (S3): trasa, výška (zadaná / podle ČSN 74 3305), volná hloubka, délky, sloupky, plocha
// výplně a kontroly – stejná data jako info box. AI vidí totéž co UI (základ 15).
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { railingChecks } from '../railing/checks.ts';
import { allRailings, railingGeometry, type RailingGeometry } from '../railing/geometry.ts';
import { railingTypeUsage } from '../railing/library.ts';
import { POST_PROFILES, RAIL_PROFILES } from '../railing/profiles.ts';
import { defineQuery } from './types.ts';

const r0 = (v: number) => Math.round(v);
const m2 = (v: number) => Math.round(v / 1e4) / 100;

/** Plocha výplně (m²): délka po sklonu × výška pole (bez sloupků). */
function infillArea(g: RailingGeometry): number {
  const f = g.type.infill;
  if (f.kind === 'none') return 0;
  const posts = g.type.posts.width > 0 ? g.parts.posts.length * g.type.posts.width : 0;
  return Math.max(0, g.lengths.real - posts) * Math.max(0, g.height - g.type.topRail.depth - f.bottomGap);
}

export const railingList = defineQuery<{ railingId?: string; storeyId?: string; stairId?: string }, unknown>({
  name: 'railing.list',
  label: 'Zábradlí',
  description:
    'Zábradlí: id, podlaží, typ, úseky segments (strana schodiště / hrana desky / volně), offset, height ' +
    '(zadaná, null = podle normy); spočítané heightUsed, requiredHeight a freeDepth (volná hloubka, ČSN ' +
    '74 3305), length a lengthPlan (mm po sklonu a v půdorysu), posts (počet sloupků), infillArea (m²), ' +
    'railLength (délka madla mm), path (spodek trasy 3D), ends (začátek a konec trasy – úchopy railing.setEnd), ' +
    'extensionUsed (použitý přesah madla na začátku a konci), checks (ok, text s mezí, zdroj), ok. stairId = ' +
    'jen zábradlí na schodišti. error = proč nejde spočítat.',
  group: 'Zábradlí',
  params: S.object({ railingId: S.id, storeyId: S.id, stairId: S.id }, []),
  run: (m: Model, p) =>
    allRailings(m)
      .filter((r) => !p.railingId || r.id === p.railingId)
      .filter((r) => !p.storeyId || r.storeyId === p.storeyId)
      .filter((r) => !p.stairId || r.segments.some((s) => s.kind === 'stair' && s.stairId === p.stairId))
      .map((r) => {
        const base = { ...r };
        const g = railingGeometry(m, r);
        if (typeof g === 'string') return { ...base, error: g };
        const checks = railingChecks(g);
        const rail = g.parts.bars.filter((b) => b.kind === 'rail');
        return {
          ...base,
          heightUsed: r0(g.height),
          requiredHeight: r0(g.requiredHeight),
          freeDepth: r0(g.depth),
          length: r0(g.lengths.real),
          lengthPlan: r0(g.lengths.plan),
          posts: g.type.posts.width > 0 ? g.parts.posts.length : 0,
          infillArea: m2(infillArea(g)),
          railLength: r0(
            rail.reduce((s, b) => s + Math.hypot(b.b.x - b.a.x, b.b.y - b.a.y, b.b.z - b.a.z), 0),
          ),
          path: g.path.map((q) => ({ x: r0(q.x), y: r0(q.y), z: r0(q.z) })),
          ends: [g.path[0], g.path[g.path.length - 1]].map((q) => ({
            x: r0(q?.x ?? 0),
            y: r0(q?.y ?? 0),
            z: r0(q?.z ?? 0),
          })),
          extensionUsed: g.extension,
          checks,
          ok: checks.every((c) => c.ok),
        };
      }),
});

export const railingTypeList = defineQuery<{ typeId?: string }, unknown>({
  name: 'railingType.list',
  label: 'Typy zábradlí',
  description:
    'Typy zábradlí: id, název, značka, madlo topRail (průřez, materiál), sloupky posts (průřez, rozteč), výplň ' +
    'infill (pruty / lanka / sklo / plech / žádná, mezera, spodní mezera), přesah madla a počet zábradlí used. ' +
    'Prázdný seznam = knihovna se zkopíruje s prvním zábradlím.',
  group: 'Zábradlí',
  examples: [{}],
  params: S.object({ typeId: S.id }, []),
  run: (m: Model, p) =>
    Object.values(m.railingTypes ?? {})
      .filter((t) => !p.typeId || t.id === p.typeId)
      .map((t) => ({ ...t, used: railingTypeUsage(m, t.id) })),
});

export const railingRulesList = defineQuery<Record<string, never>, unknown>({
  name: 'railingRules.list',
  label: 'Pravidla zábradlí',
  description:
    'Sady pravidel ČSN 74 3305: zábradlí nutné od volné hloubky, výšky 900 / 1000 / 1100 podle volné hloubky, ' +
    'mezera výplně (koule), nelezitelná výplň, přesah madla; verified = ověřeno uživatelem.',
  group: 'Zábradlí',
  params: S.object({}, []),
  run: (m: Model) => Object.values(m.railingRules ?? {}),
});

export const railingProfileList = defineQuery<Record<string, never>, unknown>({
  name: 'railingProfile.list',
  label: 'Profily madel a sloupků',
  description:
    'Nabídka profilů zábradlí pro railingType.setProfile: rail = madla (kovová trubka, jekl, plochá ocel, ovál, ' +
    'dřevěné kulaté a hranaté), post = sloupky (jekl, trubka, plochá ocel, dřevěný hranol); key, název, kulatý ' +
    'průřez, typické rozměry (mm) a materiál (steel / wood).',
  group: 'Zábradlí',
  params: S.object({}, []),
  run: () => ({
    rail: Object.entries(RAIL_PROFILES).map(([key, v]) => ({ key, ...v })),
    post: Object.entries(POST_PROFILES).map(([key, v]) => ({ key, ...v })),
  }),
});
