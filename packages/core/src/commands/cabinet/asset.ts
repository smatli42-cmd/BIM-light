// Grafické soubory projektu (atyp A6): nahrát logo SVG nebo PNG a smazat nepoužité. Soubor je nedůvěryhodný – co z něj
// v projektu zůstane, určuje asset/read.ts.
import { AssetError, readAsset } from '../../asset/index.ts';
import type { Asset } from '../../asset/index.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP } from './shared.ts';

const uses = (c: Pick<Cabinet, 'fittings'>, assetId: Id) =>
  c.fittings?.some((f) => {
    const s = f.graphic?.source;
    return s?.kind === 'asset' && s.assetId === assetId;
  }) === true;

/** Skříně (i ve variantách) a uložené typy skříní s grafikou ze souboru. */
export const assetUsers = (m: Model, assetId: Id): { readonly id: Id; readonly name: string }[] => [
  ...Object.values(m.cabinets ?? {})
    .filter((c) => uses(c, assetId))
    .map((c) => ({ id: c.id, name: c.mark || c.name })),
  ...Object.values(m.cabinetTypes ?? {})
    .filter((t) => uses(t.body, assetId))
    .map((t) => ({ id: t.id, name: `typ ${t.name}` })),
];

const content = ({ id: _i, name: _n, ...rest }: Partial<Asset>) => JSON.stringify(rest);

export const assetAdd = defineCommand<{ name: string; data: string }>({
  name: 'asset.add',
  label: 'Nahrát grafický soubor',
  description:
    'Uloží do projektu logo nebo obrázek pro grafiku na dílci (cabinet.addGraphic › assetId). data = text SVG nebo ' +
    'data URL (data:image/png;base64,… / data:image/svg+xml;base64,…), nejvýš 1 MB. SVG se převede na barevné plochy: ' +
    'cesty, základní tvary, tahy s tloušťkou; text se musí předem převést na křivky. Soubor se skriptem, vloženým ' +
    'obrázkem nebo odkazem ven se odmítne. Stejný soubor se neuloží dvakrát. Vrací assetId, width a height (poměr stran).',
  group: GROUP,
  examples: [
    {
      name: 'logo.svg',
      data: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 10"><rect width="30" height="10" fill="#1d4f91"/></svg>',
    },
  ],
  params: S.object(
    {
      name: { type: 'string', description: 'název souboru (jde do výpisu)', maxLength: 255 },
      data: { type: 'string', description: 'text SVG nebo data URL v base64' },
    },
    ['name', 'data'],
  ),
  run(model, { name, data }, ctx) {
    let read: ReturnType<typeof readAsset>;
    try {
      read = readAsset(name, data);
    } catch (e) {
      if (e instanceof AssetError) return fail('invalid', e.message);
      throw e;
    }
    const key = content(read);
    const have = Object.values(model.assets).find(
      (a) => a.name === read.name && a.width === read.width && content(a) === key,
    );
    const asset = have ?? ({ ...read, id: ctx.newId() } as Asset);
    return {
      model: have ? model : { ...model, assets: { ...model.assets, [asset.id]: asset } },
      ...(!have && { created: [asset.id] }),
      output: { assetId: asset.id, width: asset.width, height: asset.height },
    };
  },
});

export const assetRemove = defineCommand<{ assetId: Id }>({
  name: 'asset.remove',
  label: 'Smazat grafický soubor',
  description: 'Smaže z projektu nahraný soubor assetId; soubor použitý na některém dílci smazat nejde.',
  group: GROUP,
  params: S.object({ assetId: S.id }, ['assetId']),
  run(model, { assetId }) {
    const a = model.assets[assetId] ?? fail('not-found', `Grafický soubor ${assetId} v projektu není`);
    const users = assetUsers(model, assetId).map((c) => c.name);
    if (users.length) fail('invalid', `Soubor ${a.name} je použitý na: ${users.join(', ')}`);
    const { [assetId]: _gone, ...assets } = model.assets;
    return { model: { ...model, assets } };
  },
});
