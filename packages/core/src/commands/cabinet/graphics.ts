// Grafika na dílci (navrh-atyp-nabytek-2 3.12, atyp A6): piktogram, text nebo logo na ploše desky. Myš i AI volají totéž.
import { outerGraphicSide, graphicProblem, isGraphic } from '../../cabinet/graphic.ts';
import type { CabinetGraphic } from '../../cabinet/graphic-types.ts';
import { nextFittingId, type CabinetFitting } from '../../cabinet/fittings.ts';
import type { Board, Cabinet } from '../../cabinet/types.ts';
import type { UpholsterySide } from '../../cabinet/upholstery-types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { checkHost } from './fitting-hosts.ts';
import { GRAPHIC_SCHEMA, graphicFrom, type GraphicInput } from './graphic-fields.ts';
import { cabinetOf, GROUP, putCabinet } from './shared.ts';

const boardOf = (c: Cabinet, id: string): Board => {
  checkHost(c, 'graphic', id);
  return c.boards.find((b) => b.id === id) as Board;
};

function made(m: Model, b: Board, id: string, side: UpholsterySide, graphic: CabinetGraphic): CabinetFitting {
  const why = graphicProblem(m, b, side, graphic);
  if (why) fail('invalid', why);
  return { id, kind: 'graphic', host: b.id, side, graphic };
}

export const cabinetAddGraphic = defineCommand<GraphicInput & { cabinetId: Id; host: string }>({
  name: 'cabinet.addGraphic',
  label: 'Přidat grafiku na dílec',
  description:
    'Dá na plochu dílce host skříně cabinetId piktogram (symbol), text nebo nahraný soubor (assetId z asset.add) – ' +
    'zadej právě jedno. technique = provedení: print potisk, engrave gravura (0,5 mm), mill frézování (3 mm), sticker ' +
    'nálepka, lettering nalepená písmena (5 mm); z PNG jde jen potisk a nálepka. side = plocha, výchozí vnější líc. ' +
    'Poloha při pohledu na plochu: left / right / centerX a top / bottom / centerY, výchozí střed; drží se i po změně ' +
    'desky. Zadaná jen width nebo height = druhá podle poměru stran. Vrací graphicId.',
  group: GROUP,
  examples: [
    { cabinetId: '<id skříně>', host: '<id čela zásuvky>', symbol: 'plast', height: 90 },
    { cabinetId: '<id skříně>', host: 'd1', text: 'RECEPCE', technique: 'mill', height: 80, depth: 3 },
    { cabinetId: '<id skříně>', host: 'd1', assetId: '<id souboru>', width: 600, centerX: 0, top: 150 },
  ],
  params: S.object({ cabinetId: S.id, ...GRAPHIC_SCHEMA }, ['cabinetId', 'host']),
  run(model, { cabinetId, ...p }) {
    const c = cabinetOf(model, cabinetId);
    const b = boardOf(c, p.host);
    const side = p.side ?? outerGraphicSide(c, b);
    const f = made(model, b, nextFittingId(c.fittings), side, graphicFrom(model, b, side, p));
    return {
      model: putCabinet(model, { ...c, fittings: [...(c.fittings ?? []), f] }),
      output: { graphicId: f.id, side, width: f.graphic?.width, height: f.graphic?.height },
    };
  },
});

export const cabinetUpdateGraphic = defineCommand<GraphicInput & { cabinetId: Id; graphicId: string }>({
  name: 'cabinet.updateGraphic',
  label: 'Upravit grafiku na dílci',
  description:
    'Změní grafiku graphicId skříně cabinetId: jiný obsah (symbol, text nebo assetId), provedení, velikost, polohu, ' +
    'natočení, hloubku, barvu nebo dílec a plochu. Co není zadané, zůstane; null u depth, tool a color = výchozí.',
  group: GROUP,
  examples: [
    { cabinetId: '<id skříně>', graphicId: 'k1', technique: 'print', color: '#1d4f91' },
    { cabinetId: '<id skříně>', graphicId: 'k1', left: 50, centerY: 0 },
  ],
  params: S.object(
    { cabinetId: S.id, graphicId: { type: 'string', description: 'id grafiky (k1…)' }, ...GRAPHIC_SCHEMA },
    ['cabinetId', 'graphicId'],
  ),
  run(model, { cabinetId, graphicId, ...p }) {
    const c = cabinetOf(model, cabinetId);
    const f = c.fittings?.find((x) => x.id === graphicId);
    if (!f || !isGraphic(f)) return fail('not-found', `Grafika ${graphicId} ve skříni není`);
    const b = boardOf(c, p.host ?? f.host);
    const side = p.side ?? (b.id === f.host ? f.side : outerGraphicSide(c, b));
    const next = made(model, b, f.id, side, graphicFrom(model, b, side, p, f.graphic));
    return {
      model: putCabinet(model, { ...c, fittings: (c.fittings ?? []).map((x) => (x === f ? next : x)) }),
    };
  },
});

export const cabinetRemoveGraphic = defineCommand<{ cabinetId: Id; graphicIds: string[] }>({
  name: 'cabinet.removeGraphic',
  label: 'Odebrat grafiku z dílce',
  description: 'Odebere grafiky graphicIds ze skříně cabinetId; nahraný soubor v projektu zůstane.',
  group: GROUP,
  params: S.object(
    { cabinetId: S.id, graphicIds: { type: 'array', items: { type: 'string' }, minItems: 1 } },
    ['cabinetId', 'graphicIds'],
  ),
  run(model, { cabinetId, graphicIds }) {
    const c = cabinetOf(model, cabinetId);
    for (const id of graphicIds)
      if (!c.fittings?.some((f) => f.id === id && f.kind === 'graphic'))
        fail('not-found', `Grafika ${id} ve skříni není`);
    const left = (c.fittings ?? []).filter((f) => !graphicIds.includes(f.id));
    return { model: putCabinet(model, { ...c, fittings: left }) };
  },
});
