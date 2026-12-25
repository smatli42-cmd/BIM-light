// Přípojky a přeložky nakreslené v situaci (navrh-situace kap. 7, S3). Trasa se zadává v souřadnicích stavby jako obrysy
// parcel z dotazu site.parcels, ukládá se v S-JTSK: posun ani otočení stavby vedením v ulici nepohne.
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Georeference, Model } from '../../model/types.ts';
import { suggestedAffected } from '../../site-plan/utilities.ts';
import { UTILITIES, ZONES } from '../../site-plan/types.ts';
import { zoneRules } from '../../site-plan/zones.ts';
import { isPlaced, toJtsk } from '../../terrain/place.ts';
import { UTILITY_PURPOSES, type JtskPoint, type SiteUtility } from '../../terrain/types.ts';
import { utilityProblem } from '../../terrain/valid-utility.ts';
import { S, type JsonSchema } from '../schema.ts';
import { check, NETWORK_LAYER } from '../terrain/params.ts';
import { defineCommand, fail } from '../types.ts';
import { siteOf } from './backdrops.ts';
import { switchOn } from './map.ts';
import { GROUP } from './view.ts';

type Settings = Pick<SiteUtility, 'dn' | 'depth' | 'zoneKey' | 'zone'>;
type Patch = { readonly [K in keyof Settings]?: Settings[K] | null };
interface Fields extends Patch {
  readonly kind?: SiteUtility['kind'];
  readonly purpose?: SiteUtility['purpose'];
  readonly points?: readonly Vec2[];
}

const orNull = (schema: JsonSchema, description: string): JsonSchema => ({
  oneOf: [schema, { type: 'null' }],
  description,
});
const FIELDS = {
  kind: NETWORK_LAYER,
  purpose: S.enumOf(UTILITY_PURPOSES, 'connection = přípojka (výchozí), relocation = přeložka'),
  points: {
    type: 'array',
    minItems: 2,
    maxItems: 500,
    items: S.point,
    description: 'trasa v souřadnicích stavby (mm), jako obrysy v dotazu site.parcels',
  } as JsonSchema,
  dn: orNull({ type: 'number' }, 'jmenovitý průměr potrubí v mm; null = neuvedený'),
  depth: orNull({ type: 'number' }, 'hloubka dna pod povrchem v m; null = neuvedená'),
  zoneKey: orNull(
    { type: 'string' },
    'druh vedení pro ochranné pásmo (site.utilities › zoneKinds); null = výchozí',
  ),
  zone: orNull({ type: 'number' }, 'ochranné pásmo na každou stranu v m zadané ručně; null = podle předpisu'),
} as const;

/** Bod stavby v S-JTSK na centimetry. */
const toStored = (g: Georeference, p: Vec2): JtskPoint => {
  const [e, n] = toJtsk(g, p);
  return [Math.round(e * 100) / 100, Math.round(n * 100) / 100];
};

function withFields(m: Model, old: SiteUtility, p: Fields): SiteUtility {
  const { kind = old.kind, purpose = old.purpose } = p;
  const points = p.points ? p.points.map((q) => toStored(m.project.georef, q)) : old.points;
  const set = <K extends keyof Settings>(k: K) => {
    const v = p[k] === undefined ? old[k] : p[k];
    return v === null || v === undefined ? {} : { [k]: v };
  };
  // Pásmo patří druhu vedení: po změně druhu platí výchozí, i když bylo zadané ručně.
  const zoneKey = p.zoneKey === undefined && kind !== old.kind ? {} : set('zoneKey');
  const zone = p.zone === undefined && kind !== old.kind ? {} : set('zone');
  const next = { id: old.id, kind, purpose, points, ...set('dn'), ...set('depth'), ...zone, ...zoneKey } as SiteUtility; // prettier-ignore
  check(utilityProblem(next));
  if (next.zoneKey && !zoneRules(kind).some((r) => r.key === next.zoneKey))
    fail(
      'invalid',
      `Neznámý druh pásma. Zvol: ${
        zoneRules(kind)
          .map((r) => r.key)
          .join(', ') || 'nic, určí ho průměr a hloubka'
      }`,
    );
  return next;
}

/** Co po změně trasy uživateli nabídnout. */
function affected(m: Model) {
  const ids = suggestedAffected(m);
  const names = ids.map((id) => m.site?.parcels.find((p) => p.id === id)?.number ?? '').sort();
  return {
    ...(ids.length && { notes: [`Vede přes pozemky: ${names.join(', ')}. Označit je jako dotčené?`] }),
    output: { suggested: ids },
  };
}

const needPlace = (m: Model) => {
  if (!isPlaced(m.project.georef))
    fail('invalid', 'Projekt nemá polohu v S-JTSK. Zadej ji při přidání podkladů nebo v údajích o projektu.');
};

const withUtilities = (m: Model, utilities: readonly SiteUtility[]): Model => {
  const { utilities: _old, ...site } = m.site ?? fail('not-found', 'V projektu není pozemek');
  return { ...m, site: { ...site, ...(utilities.length && { utilities }) } };
};

export const siteAddUtility = defineCommand<
  Fields & { kind: SiteUtility['kind']; points: readonly Vec2[]; viewId?: Id }
>({
  name: 'site.addUtility',
  label: 'Přípojka',
  description:
    'Nakreslí přípojku nebo přeložku sítě: trasa od stavby k řadu. Délku, ochranné pásmo a dotčené pozemky program ' +
    'spočítá (site.utilities); pozemky pod vedením jen nabídne, označí je site.setParcelRole. viewId = pohled Situace, ' +
    've kterém se přípojky hned zapnou.',
  group: GROUP,
  params: S.object({ ...FIELDS, viewId: S.id }, ['kind', 'points']),
  examples: [{ kind: 'water', points: [{ x: 0, y: 3000 }, { x: -12_400, y: 3000 }], dn: 32 }], // prettier-ignore
  run(model, { viewId, ...p }, ctx) {
    needPlace(model);
    const base = { id: ctx.newId(), kind: p.kind, purpose: 'connection' as const, points: [] };
    const own = withFields(model, base, p);
    const site = siteOf(model, ctx.newId);
    const next = withUtilities({ ...model, site }, [...(site.utilities ?? []), own]);
    return {
      // Zamčený pohled zůstane, jak je; přípojka je prvek projektu a nakreslená trasa se nesmí zahodit.
      model: switchOn(next, viewId && model.views[viewId]?.locked ? undefined : viewId, [UTILITIES, ZONES]),
      created: [own.id],
      ...affected(next),
    };
  },
});

export const siteUpdateUtility = defineCommand<Fields & { utilityId: Id }>({
  name: 'site.updateUtility',
  label: 'Upravit přípojku',
  description:
    'Změní trasu, druh, průměr, hloubku nebo ochranné pásmo přípojky. Neuvedené zůstane, null údaj vymaže.',
  group: GROUP,
  params: S.object({ utilityId: S.id, ...FIELDS }, ['utilityId']),
  examples: [{ utilityId: 'UTILITY_ID', dn: 160, depth: 1.8 }],
  run(model, { utilityId, ...p }) {
    if (p.points) needPlace(model);
    const list = model.site?.utilities ?? [];
    const old = list.find((u) => u.id === utilityId) ?? fail('not-found', 'Přípojka neexistuje');
    const own = withFields(model, old, p);
    const next = withUtilities(
      model,
      list.map((u) => (u === old ? own : u)),
    );
    return { model: next, ...(p.points && affected(next)) };
  },
});

export const siteDeleteUtility = defineCommand<{ utilityIds: readonly Id[] }>({
  name: 'site.deleteUtility',
  label: 'Smazat přípojku',
  description: 'Smaže přípojky a přeložky podle id ze site.utilities. Označení pozemků zůstane.',
  group: GROUP,
  params: S.object({ utilityIds: { type: 'array', minItems: 1, maxItems: 500, items: S.id } }, [
    'utilityIds',
  ]),
  examples: [{ utilityIds: ['UTILITY_ID'] }],
  run(model, { utilityIds }) {
    const list = model.site?.utilities ?? [];
    if (utilityIds.some((id) => !list.some((u) => u.id === id))) fail('not-found', 'Přípojka neexistuje');
    return {
      model: withUtilities(
        model,
        list.filter((u) => !utilityIds.includes(u.id)),
      ),
    };
  },
});
