// Cíle grafiky na dílci (atyp A6): dlaždice vezme piktogram, text nebo logo do ruky, plochu a místo ukáže klik. Přidání je
// za přepínačem atyp-grafika; hotovou grafiku jde vybrat a upravit vždy.
import { SYMBOL_KEYS, SYMBOLS, type GraphicTechnique, type SymbolKey } from '@bim-light/core';
import { flag } from '../../flags.ts';
import { draftWords, graphicJob, type GraphicWhat } from '../../session/graphic-draft.ts';
import { uploadAsset } from '../../session/graphic-upload.ts';
import { placeToolOf } from '../../session/item-place-tool.ts';
import { faceOfBoard } from '../item-place/face-names.ts';
import { take } from '../item-place/take.ts';
import { boardOf } from './targets-job.ts';
import type { Ctx, Target, Targets } from './targets.ts';

export const graphicsOn = () => flag('atyp-grafika');

export const TECHNIQUE_TILES: Readonly<Record<GraphicTechnique, readonly [name: string, pic: string]>> = {
  print: ['Potisk', 'gr_print'],
  engrave: ['Gravura', 'gr_engrave'],
  mill: ['Frézování', 'gr_mill'],
  sticker: ['Nálepka', 'gr_sticker'],
  lettering: ['Nalepená písmena', 'gr_lettering'],
};

/** Vezme grafiku do ruky; na vybrané desce ji kresba rozvine čelem. */
export function takeGraphic({ s, c }: Ctx, tile: string, name: string, what: GraphicWhat) {
  const b = boardOf({ c });
  const face = b ? faceOfBoard(c, b) : null;
  take(s, c, { tile, name, template: '', params: {}, job: graphicJob(s, what), face });
}

const target = (tile: string, name: string, what: (x: Ctx) => GraphicWhat): Target => ({
  can: graphicsOn,
  on: ({ c }) => placeToolOf(c.id)?.tile === tile,
  run: (x) => takeGraphic(x, tile, name, what(x)),
});
const symbol = (k: SymbolKey) => target(`gr_${k}`, `Piktogram ${SYMBOLS[k].name}`, () => ({ symbol: k }));

export const assetTile = (id: string) => `soubor:${id}`;

/** Nahraný soubor jde rovnou do ruky. */
async function upload(x: Ctx) {
  const id = await uploadAsset(x.s);
  const a = id && x.s.model.assets[id];
  const c = x.s.model.cabinets[x.c.id];
  if (id && a && c) takeGraphic({ s: x.s, c }, assetTile(id), a.name, { assetId: id });
}

type SymbolFn = `gr_${SymbolKey}`;
export const GRAPHIC_TARGETS: Targets = {
  ...(Object.fromEntries(SYMBOL_KEYS.map((k) => [`gr_${k}`, symbol(k)])) as Record<SymbolFn, Target>),
  gr_text: target('gr_text', 'Text', ({ s }) => ({ text: draftWords(s) })),
  gr_logo: { can: graphicsOn, run: (x) => void upload(x) },
};
