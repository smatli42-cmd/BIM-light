// Nový kus nábytku ze šablony jedním příkazem i s rozměry a úprava lavice, pultu nebo kusu z dílců po vložení
// (menu nábytku E3, E4): menu jen vyplní pole. Jeden krok Zpět.
import { cabinetBox } from '../../cabinet/frame.ts';
import {
  KIT_BACK,
  KIT_LEDGE,
  KIT_SEAT,
  KIT_WORKTOP,
  kitBoard,
  kitOf,
  type KitSpec,
} from '../../cabinet/kit.ts';
import { seatFoam } from '../../cabinet/kit-state.ts';
import { againstWall } from '../../cabinet/place.ts';
import { facesProblem } from './front-grid.ts';
import { depthFromWall } from './keep-back.ts';
import { spacesOf } from '../../cabinet/spaces.ts';
import { stretchFits, stretchPiece } from '../../cabinet/stretch-parts.ts';
import { CABINET_TEMPLATES, cabinetTemplate, type CabinetTemplate } from '../../cabinet/templates.ts';
import {
  BENCH_STORAGES,
  benchSpaces,
  benchSpacesFor,
  type BenchStorage,
} from '../../cabinet/templates-kits.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { STATUSES, type Model, type Status } from '../../model/types.ts';
import { wallOf } from '../lookup.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { cabinetCreate } from './create.ts';
import { withTemplateHandles } from './handle-type.ts';
import { BENCH_PATTERN, builtKit, putKit } from './kit-build.ts';
import { putNewCabinet } from './put-new.ts';
import { cabinetOf, GROUP, putCabinet } from './shared.ts';
import { applyTemplate, onUnderside } from './template.ts';

interface KitIn {
  width?: number;
  depth?: number;
  height?: number;
  seatHeight?: number;
  backrest?: boolean;
  storage?: BenchStorage;
  pattern?: string;
  workHeight?: number;
  ledgeHeight?: number;
  ledgeDepth?: number;
}

const FIELDS: Record<string, JsonSchema> = {
  width: S.number('šířka kusu (mm)', { minimum: 100, maximum: 10000 }),
  depth: S.number('hloubka (mm); u pultu hloubka pracovní desky, čelní deska je za ní', {
    minimum: 50,
    maximum: 3000,
  }),
  height: S.number(
    'celková výška (mm): lavice po horní hranu opěráku, pult = ledgeHeight, skříň výška korpusu',
    {
      minimum: 10,
      maximum: 5000,
    },
  ),
  seatHeight: S.number('lavice: výška sedu i s pěnou (mm), výchozí 450', { minimum: 250, maximum: 900 }),
  backrest: { type: 'boolean', description: 'lavice: opěrák ano / ne, výchozí ano' },
  storage: S.enumOf(BENCH_STORAGES, 'lavice: skříňka open = otevřená, drawers = zásuvky, doors = dvířka'),
  pattern: {
    type: 'string',
    description:
      'lavice: vzor nového čalounění, klíč z cabinet.partTemplates (výchozí upholstery-channels-v)',
  },
  workHeight: S.number('pult: pracovní výška (mm), výchozí 750', { minimum: 500, maximum: 1200 }),
  ledgeHeight: S.number('pult: výška zvýšené návštěvnické desky (mm), výchozí 1100', {
    minimum: 600,
    maximum: 1600,
  }),
  ledgeDepth: S.number('pult: hloubka zvýšené desky (mm), výchozí 300', { minimum: 150, maximum: 800 }),
};
const BENCH_KEYS = ['seatHeight', 'backrest', 'storage', 'pattern'] as const;
const COUNTER_KEYS = ['workHeight', 'ledgeHeight', 'ledgeDepth'] as const;
/** Opěrák přidaný bez zadané výšky: o tolik nad sed (mm). */
const BACK_OVER_SEAT = 450;
const MIN_COUNTER = 1000;

/** Míry jiného druhu kusu by se tiše ztratily. */
function checkKeys(kind: KitSpec['kind'] | null, p: KitIn): void {
  const bad = [...(kind === 'bench' ? [] : BENCH_KEYS), ...(kind === 'counter' ? [] : COUNTER_KEYS)].filter(
    (k) => p[k] !== undefined,
  );
  if (bad.length)
    fail(
      'invalid-params',
      `${bad.join(', ')}: ${bad[0] && COUNTER_KEYS.includes(bad[0] as never) ? 'jen recepční pult (counter)' : 'jen lavice (bench)'}`,
    );
}

function resizeBench(model: Model, c: Cabinet, p: KitIn, ctx: CommandContext): Model {
  const was = kitOf(c);
  const corpus = c.corpus;
  if (was?.kind !== 'bench' || !corpus) return model;
  const foam = seatFoam(model, c);
  const seatT = kitBoard(c, KIT_SEAT)?.thickness ?? 0;
  const seat = p.seatHeight ?? corpus.height + seatT + foam;
  const H = Math.round(seat - foam - seatT);
  if (H < corpus.plinth + 100) fail('invalid', `seatHeight ${seat}: na skříňku pod sedákem nezbývá místo`);
  const on = p.backrest ?? was.back !== null;
  if (!on && p.height !== undefined)
    fail('invalid-params', 'height: lavice bez opěráku má výšku podle seatHeight');
  const top = p.height ?? (was.back === null ? seat + BACK_OVER_SEAT : corpus.height + was.back);
  if (on && top < seat + 100)
    fail('invalid', `height ${top}: opěrák musí být aspoň 100 mm nad sedem (${seat})`);
  const width = p.width ?? corpus.width;
  const own = p.storage
    ? withTemplateHandles(model, ctx, benchSpaces(width, p.storage))
    : { model, spaces: benchSpacesFor(spacesOf(c), width) };
  const spec: KitSpec = { kind: 'bench', back: on ? top - H : null };
  // Zapnutý opěrák vrátí i smazaný; vypnutý odejde i zamčený, s pěnou, kótami a dalšími vazbami.
  const removed = p.backrest ? (c.removed ?? []).filter((g) => g !== KIT_BACK) : (c.removed ?? []);
  const size = { ...corpus, width, depth: p.depth ?? corpus.depth, height: H };
  const next = builtKit({ ...c, removed }, size, own.spaces, spec);
  return putKit(own.model, next, p.pattern ?? BENCH_PATTERN, ctx, c);
}

function resizeCounter(model: Model, c: Cabinet, p: KitIn): Model {
  const was = kitOf(c);
  const corpus = c.corpus;
  if (was?.kind !== 'counter' || !corpus) return model;
  const top = kitBoard(c, KIT_WORKTOP)?.thickness ?? 0;
  const work = p.workHeight ?? corpus.height + top;
  const ledge = p.ledgeHeight ?? p.height ?? corpus.height + was.ledge;
  const width = p.width ?? corpus.width;
  const ledgeT = kitBoard(c, KIT_LEDGE)?.thickness ?? 0;
  if (width < MIN_COUNTER)
    fail('invalid', `width ${width}: pult potřebuje aspoň ${MIN_COUNTER} mm (zásuvky a místo na nohy)`);
  if (ledge - ledgeT < work + 100)
    fail(
      'invalid',
      `ledgeHeight ${ledge}: zvýšená deska musí být aspoň ${100 + ledgeT} mm nad pracovní (${work})`,
    );
  const spec: KitSpec = {
    kind: 'counter',
    ledge: ledge - (work - top),
    ledgeDepth: p.ledgeDepth ?? was.ledgeDepth,
  };
  const depth = p.depth ?? corpus.depth;
  if (spec.ledgeDepth > depth)
    fail('invalid', `ledgeDepth ${spec.ledgeDepth}: zvýšená deska je hlubší než pult`);
  return putCabinet(model, builtKit(c, { ...corpus, width, depth, height: work - top }, spacesOf(c), spec));
}

/** Kus s novými mírami; nezávislá čela, která by se nevešla, příkaz odmítne stejně jako cabinet.setCorpus. */
export function resized(model: Model, id: Id, p: KitIn, ctx: CommandContext): Model {
  const next = sized(model, id, p, ctx);
  const c = cabinetOf(next, id);
  const why = c.corpus && c.fronts ? facesProblem(c, c.fronts) : null;
  if (why) fail('invalid', why);
  return next;
}

/** Míry podle druhu kusu (lavice, pult, z dílců, běžný korpus). */
function sized(model: Model, id: Id, p: KitIn, ctx: CommandContext): Model {
  const c = cabinetOf(model, id);
  if (c.kind === 'table') fail('invalid', `${c.name} je stůl – rozměry mění cabinet.setTable`);
  const kind = kitOf(c)?.kind ?? null;
  checkKeys(kind, p);
  if (kind === 'bench') return resizeBench(model, c, p, ctx);
  if (kind === 'counter') return resizeCounter(model, c, p);
  if (!c.corpus) {
    const next = stretchPiece(c, p);
    if (!stretchFits(c, next))
      fail('invalid', `${c.name}: na tyto rozměry kus zmenšit nejde – dílce by se nevešly`);
    return putCabinet(model, next);
  }
  const { width, depth, height } = { ...c.corpus, ...p };
  return putCabinet(model, builtKit(c, { ...c.corpus, width, depth, height }, spacesOf(c), null));
}

const isSized = (p: KitIn) => Object.keys(FIELDS).some((k) => p[k as keyof KitIn] !== undefined);

export const cabinetSetKit = defineCommand<KitIn & { cabinetId: Id }>({
  name: 'cabinet.setKit',
  label: 'Upravit lavici nebo pult',
  description:
    'Změní míry lavice (width, depth, seatHeight, backrest, height = horní hrana opěráku, storage), recepčního pultu ' +
    '(width, depth, workHeight, ledgeHeight, ledgeDepth) nebo kusu z volných dílců – police na konzolích, volná deska ' +
    'na podpěrách (width, depth, height; hrany za středem se posunou). Skříňka, sedák, opěrák i desky se přepočtou ' +
    'společně, ručně upravený (zamčený) dílec se natáhne s nimi; kus zády u stěny drží při změně hloubky záda. Dnešní míry ukáže dotaz cabinet.kit.',
  group: GROUP,
  params: S.object({ cabinetId: S.id, ...FIELDS }, ['cabinetId']),
  examples: [
    { cabinetId: '<id lavice>', width: 1800, backrest: false },
    { cabinetId: '<id pultu>', workHeight: 740, ledgeHeight: 1150 },
  ],
  run(model, { cabinetId, ...p }, ctx) {
    if (!isSized(p)) return { model };
    const next = resized(model, cabinetId, p, ctx);
    return { model: p.depth === undefined ? next : depthFromWall(model, next, cabinetId) };
  },
});

interface CreateIn extends KitIn {
  template: string;
  storeyId?: Id;
  point: Vec2;
  angle?: number;
  wallId?: Id;
  elevation?: number;
  name?: string;
  mark?: string;
  status?: Status;
}

/** Osazený kus: zády ke stěně podle skutečné hloubky (pult má čelní desku za korpusem), výška nad podlahou. */
function placed(model: Model, id: Id, t: CabinetTemplate, p: CreateIn): Model {
  const c = cabinetOf(model, id);
  const k = cabinetBox(c);
  const wall = p.wallId ? wallOf(model, p.wallId) : undefined;
  const at = wall ? againstWall(model, wall, p.point, k.x + k.dx, k.y + k.dy) : {};
  return putNewCabinet(model, { ...c, ...at, elevation: p.elevation ?? t.elevation ?? 0 });
}

export const cabinetCreateFromTemplate = defineCommand<CreateIn>({
  name: 'cabinet.createFromTemplate',
  label: 'Nábytek ze šablony',
  description:
    'Nábytek: vloží nový kus ze šablony template rovnou s rozměry – lavice (bench: čalouněný sedák a opěrák nad ' +
    'skříňkou, seatHeight, backrest, storage), recepční pult se zvýšenou deskou (counter: workHeight, ledgeHeight), ' +
    'volná deska na podpěrách (top-supports), police na konzolích na stěnu (shelf-wall), plovoucí police ' +
    '(shelf-floating), zásuvkový kontejner pod stůl na kolečkách (pedestal, height i s nimi) a všechny šablony skříní z cabinet.fromTemplate. Bez rozměrů platí míry šablony. Bez wallId je ' +
    'point levý přední roh a angle natočení šířky (°); s wallId stojí zády ke stěně a point je střed šířky. Stůl ' +
    'vloží cabinet.createTable. Vrací id kusu; později míry mění cabinet.setKit.',
  group: GROUP,
  params: S.object(
    {
      template: S.enumOf(
        CABINET_TEMPLATES.map((t) => t.key),
        `šablona: ${CABINET_TEMPLATES.map((t) => `${t.key} = ${t.name}`).join(', ')}`,
      ),
      storeyId: { ...S.id, description: 'podlaží (bez wallId povinné)' },
      point: S.point,
      angle: S.number('natočení šířky (°, proti směru hodin), výchozí 0'),
      wallId: { ...S.id, description: 'stěna, ke které kus přiléhá zády' },
      elevation: S.number('spodek nad podlahou (mm), výchozí podle šablony (police 1500)'),
      name: { type: 'string', description: 'název, výchozí podle šablony' },
      mark: { type: 'string', description: 'označení atypu' },
      status: S.enumOf(STATUSES, 'stav: existing / demolished / new; výchozí new'),
      ...FIELDS,
    },
    ['template', 'point'],
  ),
  examples: [
    { template: 'bench', storeyId: 'STOREY_ID', point: { x: 0, y: 0 }, width: 1600, backrest: true },
    { template: 'counter', storeyId: 'STOREY_ID', point: { x: 0, y: 0 }, width: 2000, ledgeHeight: 1100 },
    { template: 'shelf-wall', wallId: 'WALL_ID', point: { x: 2000, y: 100 }, width: 1200, elevation: 1400 },
  ],
  run(model, p, ctx) {
    const t = cabinetTemplate(p.template) ?? fail('not-found', `Šablona ${p.template} není`);
    checkKeys(t.kit?.kind ?? null, p);
    const storeyId = p.wallId ? wallOf(model, p.wallId).storeyId : p.storeyId;
    const made = cabinetCreate.run(
      model,
      {
        ...{ point: p.point, width: t.width, height: Math.max(300, t.height), depth: Math.max(100, t.depth) },
        ...{ name: p.name ?? t.name.replace(/ \(.*\)$/, ''), angle: p.angle ?? 0 },
        ...(storeyId && { storeyId }),
        ...(p.mark !== undefined && { mark: p.mark }),
        ...(p.status && { status: p.status }),
      },
      ctx,
    );
    const id = made.created?.[0] as Id;
    let m = applyTemplate(made.model, cabinetOf(made.model, id), t, ctx);
    if (isSized(p)) m = resized(m, id, p, ctx);
    return { model: onUnderside(placed(m, id, t, p), id, t, ctx), created: [id] };
  },
});
