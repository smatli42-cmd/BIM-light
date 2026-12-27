// Příkazy vkládání do vnitřku skříně (menu nábytku, etapa 1 – maketa schválená 26. 12. 2026): jeden příkaz pro
// všechny věci, které se dávají klikem na místo, a srovnání přihrádek na stejné. Plán i náhled: inside-plan.ts.
import { joinAtBar } from '../../cabinet/inside-join.ts';
import { joinPaths } from '../../cabinet/inside-join-paths.ts';
import { equalSpaces } from '../../cabinet/inside-equal.ts';
import { planInside } from '../../cabinet/inside-plan.ts';
import { freeShelves } from '../../cabinet/inside-shelves.ts';
import { INSIDE_KINDS, INSIDE_NAMES, MAX_SEVERAL, type InsideKind } from '../../cabinet/inside-types.ts';
import { spaceKey, spacesOf } from '../../cabinet/spaces.ts';
import type { Id } from '../../ids/index.ts';
import { slotOf } from '../../item/mount-types.ts';
import type { Model } from '../../model/types.ts';
import type { GridPath, SplitDir } from '../../panel-grid/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { cabinetOf, corpusOf, GROUP, putCabinet, withAttached } from './shared.ts';
import { change, withSpaces } from './spaces.ts';

export const cabinetAddInside = defineCommand<{
  cabinetId: Id;
  kind: InsideKind;
  point: { x: number; z: number };
  boardId?: string;
  count?: number;
  dir?: SplitDir;
}>({
  name: 'cabinet.addInside',
  label: 'Vložit do vnitřku skříně',
  description:
    'Vloží věc do vnitřku skříně cabinetId na místo point (pohled na čelo: x po šířce zleva, z od spodku skříně, ' +
    'mm; poloha = střed desky). kind: divider příčka, fixedShelf pevná police, several víc desek naráz (count, ' +
    'dir cols příčky / rows police), shortDivider příčka jen v části výšky (visí pod nejbližší deskou), shelf ' +
    'nastavitelná police a pullout výsuvná police v téhle výšce (ostatní police zůstanou stát), shortShelf police ' +
    'jen v části šířky od bližší strany, rail šatní tyč ve výšce, railPair dvě tyče nad sebou, railPullout výsuvná ' +
    'tyč, double zdvojit příčku, boardLeft / boardRight / boardBoth deska k příčce boardId vlevo / vpravo / na obě ' +
    'strany, freeBoard volná deska. boardId chybí = nejbližší příčka. Vrací id nových dílců (tyč rail:…). ' +
    'Přihrádky a jejich míry ukáže cabinet.spaces.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      kind: S.enumOf(INSIDE_KINDS, INSIDE_KINDS.map((k) => `${k} ${INSIDE_NAMES[k]}`).join(', ')),
      point: S.object({ x: S.number('po šířce zleva (mm)'), z: S.number('od spodku skříně (mm)') }, [
        'x',
        'z',
      ]),
      boardId: {
        type: 'string',
        description: 'příčka nebo bok, ke kterému se deska přidá / který se zdvojí',
      },
      count: S.number('several: počet desek, výchozí 2', { minimum: 1, maximum: MAX_SEVERAL }),
      dir: S.enumOf(['cols', 'rows'], 'several: cols = příčky (výchozí), rows = pevné police'),
    },
    ['cabinetId', 'kind', 'point'],
  ),
  examples: [
    { cabinetId: '<id skříně>', kind: 'divider', point: { x: 600, z: 1000 } },
    { cabinetId: '<id skříně>', kind: 'boardLeft', boardId: '<id příčky>', point: { x: 600, z: 1200 } },
  ],
  run(model, { cabinetId, ...input }) {
    const plan = planInside(corpusOf(model, cabinetId), input);
    if (typeof plan === 'string') fail('invalid', plan);
    return { model: putCabinet(model, plan.cabinet), created: [...plan.created] };
  },
});

export const cabinetEqualizeSpaces = defineCommand<{ cabinetId: Id; path: GridPath; shelves?: boolean }>({
  name: 'cabinet.equalizeSpaces',
  label: 'Srovnat na stejné',
  description:
    'Srovná přihrádku path a všechny její sousedy téhož směru (sloupce vedle sebe, řady nad sebou) na stejnou ' +
    'světlost, i když vznikly postupným dělením. shelves = true místo toho rozmístí police přihrádky path ' +
    'rovnoměrně (zruší jejich ruční výšky).',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      path: { type: 'array', items: { type: 'integer', minimum: 0 }, description: 'cesta k přihrádce' },
      shelves: { type: 'boolean', description: 'true = srovnat police uvnitř přihrádky' },
    },
    ['cabinetId', 'path'],
  ),
  run(model, { cabinetId, path, shelves }) {
    const before = cabinetOf(model, cabinetId);
    if (shelves)
      return {
        model: putCabinet(model, withSpaces(freeShelves(corpusOf(model, cabinetId), path), spacesOf(before))),
      };
    const r = change(model, cabinetId, (_, c) => {
      const next = equalSpaces(c, path);
      return typeof next === 'string' ? fail('invalid', next) : next;
    });
    return { ...r, model: withAttached(r.model, before) };
  },
});

/** Spotřebiče v přihrádkách po sloučení na svých místech; ze zaniklé přihrádky je nejdřív nutné kus odebrat. */
export function withSlots(m: Model, cabinetId: Id, moves: ReadonlyMap<string, GridPath>): Model {
  const items = { ...m.items };
  for (const it of Object.values(m.items)) {
    const slot = slotOf(it);
    if (slot?.cabinetId !== cabinetId) continue;
    const path = moves.get(spaceKey(slot.path));
    if (!path) fail('invalid', 'V přihrádce, která by zmizela, stojí spotřebič – nejdřív ho odeber');
    items[it.id] = { ...it, mount: { ...slot, path } };
  }
  return { ...m, items };
}

export const cabinetJoinSpaces = defineCommand<{ cabinetId: Id; boardId?: string; paths?: GridPath[] }>({
  name: 'cabinet.joinSpaces',
  label: 'Sloučit přihrádky',
  description:
    'Sloučí sousední přihrádky paths (dvě a víc, cesty z cabinet.spaces), nebo přihrádky, které odděluje příčka či ' +
    'pevná police boardId (zadej jen jedno); ostatní přihrádky, příčky a police zůstanou.' +
    '  Obsah má sloučená přihrádka po první (levé); levá a pravá dvířka vedle sebe dají pár, police, zásuvky ' +
    'a tyče dvou přihrádek nad sebou se sečtou. Celé dělení zruší cabinet.mergeSpace.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      boardId: { type: 'string', description: 'příčka nebo pevná police' },
      paths: {
        type: 'array',
        items: { type: 'array', items: { type: 'integer', minimum: 0 } },
        minItems: 1,
        description: 'přihrádky, které se mají sloučit',
      },
    },
    ['cabinetId'],
  ),
  run(model, { cabinetId, boardId, paths }) {
    const c = corpusOf(model, cabinetId);
    if (!boardId === !paths) fail('invalid-params', 'Zadej jen boardId, nebo paths');
    if (paths) {
      const r = joinPaths(c, paths);
      if (typeof r === 'string') fail('invalid', r);
      const next = withSlots(putCabinet(model, r.cabinet), cabinetId, r.moves);
      return { model: withAttached(next, c), output: { paths: r.paths } };
    }
    const board = c.boards.find((b) => b.id === boardId);
    if (!board) fail('not-found', `Dílec ${boardId} ve skříni není`);
    const r = joinAtBar(c, board);
    if (typeof r === 'string') fail('invalid', r);
    return { model: withAttached(withSlots(putCabinet(model, r.cabinet), cabinetId, r.moves), c) };
  },
});
