// Příkazy přihrádek skříně (navrh-editor-skrine 2.3, E2): rozdělit přihrádku (příčka, pevná police, jen
// čelo), sloučit, obsah (police, čelo), velikost (světlost; null = rovnoměrná, equal = srovnat na stejné).
// Dílce se přestaví z přihrádek; zamčené a ruční dílce zůstanou. Každý příkaz = jeden krok Zpět.
import {
  DRAWER_HEIGHTS_SCHEMA,
  MAX_RUNNER,
  MIN_RUNNER,
  RUNNER_STEP,
  withDrawers,
} from '../../cabinet/drawers.ts';
import {
  HANDLE_PARAM_DOC,
  HANDLE_SCHEMA,
  handleTypeFor,
  withHandleType,
  withOversizeNotes,
  type HandleParam,
} from './handle-type.ts';
import { mergedWhole } from '../../cabinet/inside-merge.ts';
import { withFrontLooks } from '../../cabinet/front-names.ts';
import { barThickness, equalParts, withSplit } from '../../cabinet/inside-split.ts';
import { copies, withRail } from '../../cabinet/space-copies.ts';
import { laidSpaces, rebuildCabinet, spaceKey, spacesOf, spacesProblem } from '../../cabinet/spaces.ts';
import {
  DOOR_HINGES,
  HINGE_DOC,
  DOOR_OVERLAYS,
  MAX_DRAWERS,
  SPACE_FRONTS,
  type Cabinet,
  type CabinetSpace,
  type DoorHinge,
  type DoorOverlay,
  type SpaceFront,
  type SpaceNode,
} from '../../cabinet/types.ts';
import { removedAfterMerge } from '../../cabinet/removed.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { GridPathError, mergeAt, nodeAt, partSizes, replaceAt, setSplit } from '../../panel-grid/edit.ts';
import type { GridPath, GridSplit, SplitDir } from '../../panel-grid/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandResult } from '../types.ts';
import { cabinetOf, corpusOf, GROUP, putCabinet, withAttached } from './shared.ts';
import { SLIDING_OFF_DOC, withoutSliding, withOffNote } from './sliding-off.ts';

const hasNode = (n: SpaceNode | undefined, path: GridPath): boolean => {
  let at = n;
  for (const i of path) at = at?.kind === 'split' ? at.children[i] : undefined;
  return !!at;
};

const PATH: JsonSchema = {
  type: 'array',
  items: { type: 'integer', minimum: 0 },
  description: 'cesta k přihrádce: indexy dílů od kořene ([] = celá skříň; cabinet.spaces ukáže cesty)',
};

/** Skříň s novými přihrádkami a přestavěnými dílci. */
export function withSpaces(c: Cabinet, spaces: SpaceNode): Cabinet {
  if (!c.corpus) fail('invalid', 'Skříň nemá korpus – přihrádky jdou jen ve skříni z pomůcky korpus');
  const why = spacesProblem(c.corpus, spaces, c.roles);
  if (why) fail('invalid', why);
  return rebuildCabinet(c, c.corpus, spaces);
}

export function change(
  model: Model,
  id: Id,
  fn: (n: SpaceNode, c: Cabinet) => SpaceNode,
  removed?: (r: readonly string[] | undefined) => readonly string[] | undefined,
): CommandResult {
  const c = corpusOf(model, id);
  try {
    const base = removed ? { ...c, removed: removed(c.removed) ?? [] } : c;
    return { model: putCabinet(model, withSpaces(base, fn(spacesOf(c), c))) };
  } catch (e) {
    if (e instanceof GridPathError) fail('invalid', e.message);
    throw e;
  }
}

export const cabinetSplitSpace = defineCommand<{
  cabinetId: Id;
  path: GridPath;
  dir: SplitDir;
  count?: number;
  frontOnly?: boolean;
  double?: boolean;
  gap?: number;
}>({
  name: 'cabinet.splitSpace',
  label: 'Rozdělit přihrádku',
  description:
    'Rozdělí přihrádku path skříně cabinetId na count stejných dílů (výchozí 2): dir cols = svisle ' +
    '(příčky), rows = vodorovně (pevné police). frontOnly = true dělí bez desky, jen obsah a čelo (dvoje ' +
    'dvířka nad sebou, zásuvky nad otevřenou policí – bez pevné police). Díly převezmou obsah přihrádky (vodorovně bez polic, zásuvky se rozdělí; police v ručních výškách zůstanou stát); pár dvířek ' +
    'rozdělený svisle dá jedna dvířka do každého dílu. double = true dělí dvojitou deskou (dvě desky vedle ' +
    'sebe – dvě skříně v jednom korpusu), gap = mezera mezi nimi (mm, výchozí 0).',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      path: PATH,
      dir: S.enumOf(['cols', 'rows'], 'cols = svisle (příčka), rows = vodorovně (police)'),
      count: S.number('počet dílů, výchozí 2', { minimum: 2, maximum: 12 }),
      frontOnly: { type: 'boolean', description: 'true = dělí jen čelo, bez desky' },
      double: { type: 'boolean', description: 'true = dvojitá deska (dvě desky vedle sebe)' },
      gap: S.number('mezera mezi deskami dvojité desky (mm), výchozí 0', { minimum: 0, maximum: 200 }),
    },
    ['cabinetId', 'path', 'dir'],
  ),
  examples: [{ cabinetId: '<id skříně>', path: [], dir: 'cols', count: 2 }],
  run(model, { cabinetId, path, dir, count = 2, frontOnly, double, gap = 0 }) {
    const c = corpusOf(model, cabinetId);
    if (!hasNode(spacesOf(c), path)) fail('invalid', `V mřížce není pole ${path.join('.')}`);
    const laid = laidSpaces(c).spaces.find((x) => spaceKey(x.path) === spaceKey(path));
    if (!laid) fail('invalid', 'Rozdělit jde jen přihrádka, ne dělení');
    const n = Math.round(count);
    const old = nodeAt(spacesOf(c), path) as CabinetSpace;
    const children = copies(old, dir, n, !!frontOnly);
    const between = double && !frontOnly ? { double: Math.max(0, gap) } : {};
    const s: GridSplit<CabinetSpace> = {
      ...{ kind: 'split', dir, children, sizes: children.map(() => null) },
      ...{ bar: frontOnly ? 0 : null, ...between },
    };
    const bar = frontOnly ? 0 : barThickness(c) * (double ? 2 : 1) + (between.double ?? 0);
    const parts = equalParts(laid.rect, dir, n, bar);
    const next = withSplit(c, path, s, parts, old.front === 'doors' && dir === 'cols');
    return typeof next === 'string' ? fail('invalid', next) : { model: putCabinet(model, next) };
  },
});

export const cabinetMergeSpace = defineCommand<{ cabinetId: Id; path: GridPath }>({
  name: 'cabinet.mergeSpace',
  label: 'Sloučit přihrádky',
  description:
    'Zruší dělení, ve kterém leží přihrádka path (nebo dělení na path): zůstane jedna přihrádka s obsahem první ' +
    '(levá a pravá dvířka dají pár, police, zásuvky a tyče přihrádek nad sebou se sečtou).',
  group: GROUP,
  params: S.object({ cabinetId: S.id, path: PATH }, ['cabinetId', 'path']),
  run(model, { cabinetId, path }) {
    const root = spacesOf(cabinetOf(model, cabinetId));
    if (!path.length && root.kind === 'panel') fail('invalid', 'Skříň je jedna přihrádka – není co sloučit');
    if (!hasNode(root, path)) fail('invalid', `V mřížce není pole ${path.join('.')}`);
    const at = nodeAt(root, path).kind === 'split' ? path : path.slice(0, -1);
    const first = [...at];
    for (let n = nodeAt(root, at); n.kind === 'split'; n = n.children[0] as SpaceNode) first.push(0);
    const laid = laidSpaces(cabinetOf(model, cabinetId)).spaces;
    const one = mergedWhole(nodeAt(root, at) as SpaceNode, at, laid);
    const r = change(
      model,
      cabinetId,
      (n) => (one ? replaceAt<CabinetSpace>(n, at, () => one) : mergeAt(n, path)),
      (gone) => removedAfterMerge(gone, at, first),
    );
    // Pár dvířek ze sloučených sloupců: levá po prvním sloupci, pravá po posledním.
    const cols = nodeAt(root, at) as GridSplit<CabinetSpace>;
    const pair = cols.dir === 'cols' && !!one;
    const last = [...at, cols.children.length - 1];
    const from = (i: number) => (pair ? { path: i ? last : first, i: 0 } : { path: first, i });
    const next = withFrontLooks(cabinetOf(model, cabinetId), cabinetOf(r.model, cabinetId), [
      { to: at, from },
    ]);
    return { ...r, model: putCabinet(r.model, next) };
  },
});

/** Nová úchytka přihrádky; poloha (cabinet.setHandle) zůstane u madla a knoflíku. */
export const cabinetSetSpace = defineCommand<{
  cabinetId: Id;
  path: GridPath;
  shelves?: number;
  pullOuts?: number;
  front?: SpaceFront;
  hinge?: DoorHinge;
  drawers?: number;
  drawerHeights?: number[] | null;
  drawerDepth?: number | null;
  overlay?: DoorOverlay;
  handle?: HandleParam | null;
  rail?: boolean;
  keepSliding?: boolean;
}>({
  name: 'cabinet.setSpace',
  label: 'Obsah přihrádky',
  description:
    'Obsah přihrádky path: počet nastavitelných polic shelves, z toho navíc výsuvné police pullOuts (na výsuvech, dole; bez pevné police), čelo front (none = otevřená, door = dvířka, ' +
    'doors = pár dvířek, filler = výplň bez otevírání, drawers = zásuvky), u jedněch dvířek závěs hinge (left, right, top = výklop nahoru, bottom = sklopná dvířka), ' +
    'u zásuvek jejich počet drawers (výchozí 3), nestejné zásuvky drawerHeights = poměry výšek čel odspodu ' +
    '([2, 1, 1] = spodní dvojnásobná, počet z délky pole; null = zase stejné), délka výsuvu drawerDepth (250–650 po 50, null = podle hloubky) a druh pantu čela overlay (full = naložený přes bok, half = ' +
    'polonaložený – sousední čela sdílí příčku napůl, inset = vložený mezi boky). ' +
    HANDLE_PARAM_DOC +
    ' rail = šatní tyč (true přidá pevnou pod horní deskou, false odebere všechny; víc tyčí cabinet.setRails). Dílce se vytvoří ' +
    'samy.' +
    SLIDING_OFF_DOC,
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      path: PATH,
      shelves: S.number('počet nastavitelných polic', { minimum: 0, maximum: 30 }),
      pullOuts: S.number('počet výsuvných polic (pod stavitelnými)', { minimum: 0, maximum: 8 }),
      front: S.enumOf(SPACE_FRONTS, 'čelo: none / door / doors / filler / drawers'),
      drawers: S.number('počet zásuvek nad sebou', { minimum: 1, maximum: MAX_DRAWERS }),
      drawerHeights: DRAWER_HEIGHTS_SCHEMA,
      drawerDepth: {
        oneOf: [
          S.number('délka výsuvu zásuvek (mm, po 50)', { minimum: MIN_RUNNER, maximum: MAX_RUNNER }),
          { type: 'null' },
        ],
      },
      overlay: S.enumOf(DOOR_OVERLAYS, 'druh pantu čela: full naložený / half polonaložený / inset vložený'),
      hinge: S.enumOf(DOOR_HINGES, `jedna dvířka, závěs: ${HINGE_DOC}`),
      rail: { type: 'boolean', description: 'šatní tyč pod horní deskou přihrádky' },
      handle: HANDLE_SCHEMA,
      keepSliding: {
        type: 'boolean',
        description: 'true = posuvné dveře nech, mění se jen vnitřek za nimi (vyprázdnit přihrádku)',
      },
    },
    ['cabinetId', 'path'],
  ),
  run(model, { cabinetId, path, keepSliding, ...patch }, ctx) {
    const got = patch.handle ? handleTypeFor(model, ctx, patch.handle) : null;
    const bare = withoutSliding(got?.model ?? model, cabinetId, keepSliding ? undefined : patch.front);
    model = bare.model;
    // Nový obsah přihrádky vrátí dílce téhož druhu, které v ní uživatel dřív smazal (nové čelo vrátí čelo,
    // nový počet polic police); ostatní smazané dílce zůstanou smazané (připomínka uživatele 2026-12-11 – 3).
    const c0 = corpusOf(model, cabinetId);
    const k = `:${spaceKey(path)}:`;
    const kinds = [
      ...(patch.shelves !== undefined ? ['shelf:'] : []),
      ...(patch.pullOuts !== undefined ? ['pullout:'] : []),
      ...(patch.front !== undefined || patch.drawers !== undefined || patch.drawerHeights !== undefined
        ? ['front:', 'drawer:']
        : []),
    ];
    const back = (g: string) => g.includes(k) && kinds.some((x) => g.startsWith(x));
    if (c0.removed?.some(back))
      model = putCabinet(model, { ...c0, removed: c0.removed.filter((g) => !back(g)) });
    const r = change(model, cabinetId, (root) =>
      replaceAt(root, path, (n) => {
        if (n.kind !== 'panel') throw new GridPathError('Obsah má jen přihrádka, ne dělení');
        const sp = n as CabinetSpace;
        const { handle, drawerDepth, rail, drawers, drawerHeights, ...rest } = patch;
        const s0 = withDrawers(sp, drawers, drawerHeights);
        const h0 = handle === null ? (({ handle: _h, ...x }) => x)(s0) : s0;
        const d0 = drawerDepth === null ? (({ drawerDepth: _d, ...x }) => x)(h0) : h0;
        const base = rail === undefined ? d0 : withRail(d0, rail);
        const next = {
          ...base,
          ...rest,
          ...(got && { handle: withHandleType(model, sp.handle, got.typeId) }),
          ...(patch.shelves !== undefined && { shelves: Math.round(patch.shelves) }),
          ...(patch.pullOuts !== undefined && { pullOuts: Math.round(patch.pullOuts) }),
          ...(typeof drawerDepth === 'number' && {
            drawerDepth: Math.round(drawerDepth / RUNNER_STEP) * RUNNER_STEP,
          }),
        };
        return next.front === 'door' && !next.hinge ? { ...next, hinge: 'left' } : next;
      }),
    );
    return withOffNote(got ? withOversizeNotes(r, cabinetId) : r, bare.off);
  },
});

export const cabinetSetSpaceSize = defineCommand<{
  cabinetId: Id;
  path: GridPath;
  size?: number | null;
  equal?: boolean;
}>({
  name: 'cabinet.setSpaceSize',
  label: 'Velikost přihrádky',
  description:
    'Velikost přihrádky path v jejím dělení: size = světlost v mm (šířka sloupce / výška řady), pevná; ' +
    'null = rovnoměrná (dělí si zbytek s ostatními rovnoměrnými). equal = true srovná všechny díly dělení ' +
    'na stejné. Kóty v editoru skříně dělají totéž.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      path: PATH,
      size: { oneOf: [S.number('světlost (mm)', { minimum: 1 }), { type: 'null' }] },
      equal: { type: 'boolean', description: 'true = všechny díly dělení stejné' },
    },
    ['cabinetId', 'path'],
  ),
  run(model, { cabinetId, path, size, equal }) {
    if (!path.length) fail('invalid', 'Celá skříň nemá velikost v dělení – rozměry mění cabinet.setCorpus');
    const at = path.slice(0, -1);
    const i = path[path.length - 1] as number;
    // Posun příčky táhne přitažené ruční dílce (Rozhodl Code A1 14).
    const r = change(model, cabinetId, (root) => {
      const sp = nodeAt(root, at);
      if (sp.kind !== 'split') throw new GridPathError('Přihrádka neleží v dělení');
      const split = sp as GridSplit<CabinetSpace>;
      if (!split.children[i]) throw new GridPathError(`V dělení není díl ${i}`);
      // Bez dílu „zbytek“ by se zadaná světlost poměrně zmenšila – uvolní se soused (partSizes).
      const sizes = equal
        ? split.sizes.map(() => null)
        : partSizes(split.sizes, i, size == null ? null : Math.round(size));
      return setSplit(root, at, { sizes });
    });
    return { ...r, model: withAttached(r.model, cabinetOf(model, cabinetId)) };
  },
});
