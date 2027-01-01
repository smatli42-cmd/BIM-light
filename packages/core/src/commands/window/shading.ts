// Venkovní stínění oken (docs/navrh-venkovni-zaluzie.md, příklad 10): jeden příkaz pro kus, více kusů i celý typ.
// Ukládá se jen nastavení; svazek, kastlík a výřez ve stěně počítá window/shading.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putOpenings } from '../../model/update.ts';
import type { Opening } from '../../opening/types.ts';
import { openingReveal } from '../../reveal/build.ts';
import { getWall } from '../../wall/queries.ts';
import { windowTypeInstanceIds } from '../../window/describe.ts';
import { depthOffer } from '../../window/shading/depth.ts';
import { shadingOf, shadingProblemTexts } from '../../window/shading/describe.ts';
import { facadeWindows } from '../../window/shading/facade.ts';
import { shadingBar, shadingSetting } from '../../window/shading/setting.ts';
import {
  SHADING_CONTROLS,
  SHADING_KINDS,
  SHADING_MOUNTS,
  SHADING_RAILS,
  type ShadingOptions,
} from '../../window/shading/types.ts';
import { OPENING_IDS, openingOf } from '../opening/shared.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandResult } from '../types.ts';
import { keepPieces, withDepth } from './shading-depth.ts';
import { putType, typeOf } from './shared.ts';

const orNull = (schema: JsonSchema): JsonSchema => ({ oneOf: [schema, { type: 'null' }] });
const size = (what: string, max: number) => orNull(S.number(`${what} (mm)`, { minimum: 0, maximum: max }));

/** Nastavení stínění (window.setShading, vložení stěny ze schránky). */
export const SHADING_FIELDS: Record<keyof ShadingOptions, JsonSchema> = {
  kind: S.enumOf(SHADING_KINDS, 'lamela žaluzie Z-90, C-80, Z-70; roller = roleta, screen = látková roleta'),
  mount: orNull(
    S.enumOf(
      SHADING_MOUNTS,
      'kastlík za obkladem, pod omítkou, přiznaný v ostění; null = podle skladby stěny',
    ),
  ),
  boxHeight: size('výška kastlíku, null = podle svazku', 1000),
  boxDepth: size('vnitřní hloubka kastlíku, null = podle druhu: Z-90 a C-80 130, Z-70 120', 400),
  offset: size('odsazení kastlíku od obkladu nebo omítky', 500),
  frontBoard: size('čelní deska, null = jen pod omítkou', 100),
  board: size('horní a boční deska', 100),
  materialId: orNull(S.id),
  coverDrop: size('o kolik sahá obklad nebo omítka níž než kastlík', 500),
  rails: orNull(S.enumOf(SHADING_RAILS, 'vodicí lišty přiznané, zapuštěné, nebo lanko')),
  drawn: orNull(S.number('stažení v kresbě a ve 3D (%), 0 = vytažená', { minimum: 0, maximum: 100 })),
  tilt: orNull(S.number('naklopení lamel (°), 0 = vodorovně', { minimum: 0, maximum: 90 })),
  color: orNull({ type: 'string', description: 'barva lamel a lišt #rrggbb', pattern: '^#[0-9a-fA-F]{6}$' }),
  colorRef: orNull({ type: 'string', description: 'kód odstínu, např. RAL 9006' }),
  control: orNull(S.enumOf(SHADING_CONTROLS, 'ovládání motorem, nebo klikou')),
};

type Patch = { readonly [K in keyof ShadingOptions]?: ShadingOptions[K] | null };

interface SetShading {
  facadeOf?: Id;
  openingIds?: Id[];
  typeId?: Id;
  shading?: Patch | null;
  byType?: boolean;
}

/** Nastavení po úpravě; `null` u hodnoty = zpět na výchozí (u kusu podle typu). */
function patched(old: ShadingOptions, p: Patch): ShadingOptions {
  // Nová barva bez kódu odstínu: starý kód už neplatí.
  const code = p.color && p.colorRef === undefined ? { colorRef: null } : {};
  const next = Object.entries({ ...old, ...p, ...code }).filter(([, v]) => v !== null && v !== undefined);
  return Object.fromEntries(next) as ShadingOptions;
}

function checkMaterial(m: Model, p: Patch | null | undefined): void {
  if (p?.materialId && !m.materials[p.materialId]) fail('not-found', `Materiál ${p.materialId} neexistuje`);
}

/** Kusy typu zapomenou vlastní úpravy stínění (typeId s byType). */
function withoutOwn(m: Model, typeId: Id): Model {
  const own = windowTypeInstanceIds(m, typeId).flatMap((id) => {
    const o = m.openings[id];
    if (!o?.fill || o.fill.shading === undefined) return [];
    const { shading: _own, ...fill } = o.fill;
    return [{ ...o, fill }];
  });
  return own.length ? putOpenings(m, own) : m;
}

function withType(old0: Model, typeId: Id, p: SetShading): Model {
  const m = p.byType ? withoutOwn(old0, typeId) : old0;
  if (p.shading === undefined) return m;
  const { shading: old, ...rest } = typeOf(m, typeId);
  if (!p.shading) return putType(m, rest);
  const bar = shadingBar(rest, false);
  if (bar) fail('invalid', `${rest.mark} ${rest.name}: ${bar}, stínění nejde`);
  const next = patched(old ?? {}, p.shading);
  const asked = p.shading.boxDepth;
  const shading = withDepth({ ...next, kind: next.kind ?? 'Z-90' }, { before: old ?? null, asked });
  const out = putType(m, { ...rest, shading: { ...shading, kind: next.kind ?? 'Z-90' } });
  return typeof asked !== 'number' && shading.boxDepth !== old?.boxDepth ? keepPieces(m, out, typeId) : out;
}

function withFill(m: Model, o: Opening, p: SetShading): Opening {
  if (!o.fill) return fail('invalid', 'Otvor nemá okno ani dveře');
  const { shading: old, ...fill } = o.fill;
  const typed = m.windowTypes[fill.typeId]?.shading;
  if (p.byType) return { ...o, fill };
  if (!p.shading) return { ...o, fill: typed ? { ...fill, shading: null } : fill };
  const next = patched(old ?? {}, p.shading);
  const put = (shading: ShadingOptions): Opening => ({ ...o, fill: { ...fill, shading } });
  const own = withDepth(typed ? next : { ...next, kind: next.kind ?? 'Z-90' }, {
    ...{ before: shadingSetting(m, o), typed, asked: p.shading.boxDepth },
    stack: () => shadingOf(m, o)?.stack,
    rolled: (s) => shadingOf(m, put(s))?.stack,
  });
  return put(own);
}

/** Proč stínění u okna nejde, nebo null. Kastlík se musí vejít před nosnou stěnu; tu ani překlad program neřeže. */
function obstacle(m: Model, o: Opening): string | null {
  const t = o.fill && m.windowTypes[o.fill.typeId];
  if (!t || !shadingSetting(m, o)) return null;
  const wall = getWall(m, o.hostId);
  const bar = shadingBar(t, wall.path.kind === 'arc' && Math.abs(wall.path.bulge) > 1e-9);
  if (bar) return `${bar}, stínění nejde`;
  const b = openingReveal(m, o, wall)?.shading;
  if (!b?.problems.some((x) => x.kind === 'room')) return null;
  const why = shadingProblemTexts(b)[0] ?? '';
  const offer = depthOffer(b);
  const depth = offer ? `Nastav hloubku kastlíku (boxDepth: ${offer.depth}), nebo zvol` : 'Zvol';
  return `${why.charAt(0).toLowerCase()}${why.slice(1)}. ${depth} přiznaný kastlík (mount: exposed).`;
}

const nameOf = (m: Model, o: Opening): string => {
  const t = o.fill && m.windowTypes[o.fill.typeId];
  return t ? `${t.mark} ${t.name}` : 'Otvor';
};

function assertFits(m: Model, ids: readonly Id[]): void {
  for (const id of ids) {
    const o = openingOf(m, id);
    const why = obstacle(m, o);
    if (why) fail('invalid', `${nameOf(m, o)}: ${why}`);
  }
}

/** Celá fasáda: okna, u kterých stínění nejde, zůstanou beze změny a příkaz je vyjmenuje. */
function onFacade(m: Model, id: Id, p: SetShading): CommandResult {
  openingOf(m, id);
  const { ids, skipped } = facadeWindows(m, id);
  const out = skipped.map((x) => `${nameOf(m, openingOf(m, x.id))} (${x.reason})`);
  const changed = ids.flatMap((k) => {
    const o = withFill(m, openingOf(m, k), p);
    const why = obstacle(putOpenings(m, [o]), o);
    if (why) out.push(`${nameOf(m, o)} (${why.split('.')[0]})`);
    return why ? [] : [o];
  });
  if (!changed.length)
    return fail('invalid', `Na fasádě není okno, kterému by stínění šlo: ${out.join(', ')}`);
  return {
    model: putOpenings(m, changed),
    ...(out.length
      ? { notes: [`Bez stínění ${out.length === 1 ? 'zůstalo okno' : 'zůstala okna'} ${out.join(', ')}`] }
      : {}),
  };
}

export const windowSetShading = defineCommand<SetShading>({
  name: 'window.setShading',
  label: 'Venkovní stínění',
  description:
    'Venkovní žaluzie, roleta nebo screen u oken a dveří: vybrané kusy (openingIds), celý typ (typeId), nebo okna celé fasády, na které ' +
    'je okno facadeOf (stejný směr, všechna podlaží; předem je vypíše window.facade). shading = co se mění ' +
    '(kind druh a lamela, mount provedení, míry kastlíku, rails lišty, drawn stažení, barva, ovládání); nový kus bez kind ' +
    'dostane Z-90, hodnota null = výchozí, u kusu podle typu. shading: null stínění odebere, byType: true zruší ' +
    'úpravy kusu (s typeId u všech kusů typu). Výšku svazku, kastlík, šířku žaluzie a výřez v izolaci program spočítá sám (window.list shading). ' +
    'Nosnou stěnu ani překlad neřeže; kde se kastlík nevejde, příkaz odmítne a řekne nejbližší hloubku, která se vejde, a zbylou izolaci. Jen obdélníková okna v přímé stěně.',
  group: 'Okno',
  params: S.object(
    {
      openingIds: OPENING_IDS,
      typeId: S.id,
      facadeOf: S.id,
      shading: orNull(S.object(SHADING_FIELDS, [])),
      byType: { type: 'boolean', description: 'kus podle typu, bez vlastních úprav' },
    },
    [],
  ),
  run(model, p) {
    if ([p.openingIds, p.typeId, p.facadeOf].filter(Boolean).length !== 1)
      return fail('invalid', 'Zadej okna (openingIds), typ (typeId), nebo okno fasády (facadeOf)');
    if (p.shading === undefined && !p.byType) return fail('invalid', 'Zadej stínění (shading)');
    if (p.byType && p.shading && !p.typeId)
      return fail('invalid', 'byType u kusů zruší jejich úpravy; nové hodnoty (shading) pošli zvlášť');
    checkMaterial(model, p.shading);
    if (p.facadeOf) return onFacade(model, p.facadeOf, p);
    const next = p.typeId
      ? withType(model, p.typeId, p)
      : putOpenings(
          model,
          (p.openingIds ?? []).map((id) => withFill(model, openingOf(model, id), p)),
        );
    assertFits(next, p.openingIds ?? windowTypeInstanceIds(next, p.typeId ?? ''));
    return { model: next };
  },
});
