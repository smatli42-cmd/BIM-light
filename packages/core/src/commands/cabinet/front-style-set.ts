// Přiřazení stylu čela (atyp A3c): cabinet.setFrontStyle – styl platí pro všechna dvířka a čela zásuvek
// přihrádky (nebo pole nezávislých čel); prosklení E4c tím nahradí. Kontrola, že se vlysy do čel vejdou.
import type { FrontCell } from '../../cabinet/front-grid.ts';
import { FRONT_STYLE_TEMPLATES } from '../../cabinet/front-style.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { GridPathError, replaceAt } from '../../panel-grid/edit.ts';
import type { GridNode, GridPath } from '../../panel-grid/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { changeFronts } from './front-grid.ts';
import { frontStyleCreate } from './front-style.ts';
import { checkStyleFits } from './front-style-fields.ts';
import { cabinetOf, GROUP } from './shared.ts';
import { change } from './spaces.ts';

interface Params {
  cabinetId: Id;
  path: GridPath;
  styleId?: Id | null;
  template?: string;
  fronts?: boolean;
}

/** template → styl projektu z téže šablony, jinak nový (ve stejném příkazu – jeden krok Zpět). */
function withTemplate(model: Model, p: Params, ctx: CommandContext): [Model, Params] {
  if (!p.template) {
    if (p.styleId === undefined) fail('invalid', 'Zadej styleId (frontStyle.list), nebo template');
    return [model, p];
  }
  const have = Object.values(model.frontStyles).find((x) => x.source?.itemId === p.template);
  if (have) return [model, { ...p, styleId: have.id }];
  const r = frontStyleCreate.run(model, { template: p.template }, ctx);
  return [r.model, { ...p, styleId: r.created?.[0] as Id }];
}

export const cabinetSetFrontStyle = defineCommand<Params>({
  name: 'cabinet.setFrontStyle',
  label: 'Styl čela',
  description:
    'Přiřadí styl čela styleId (frontStyle.list) dvířkům a čelům zásuvek přihrádky path skříně cabinetId ' +
    '(přihrádka musí mít čelo door / doors / drawers); null = obyčejné plné čelo; místo styleId template = styl ze šablony (styl projektu z ní, jinak ho založí). Nahradí prosklení ' +
    '(cabinet.setGlazing). fronts = true: path je pole nezávislých čel.',
  group: GROUP,
  examples: [
    { cabinetId: '<id skříně>', path: [0], styleId: '<id stylu>' },
    { cabinetId: '<id skříně>', path: [], styleId: null },
  ],
  params: S.object(
    {
      cabinetId: S.id,
      path: {
        type: 'array',
        items: { type: 'integer', minimum: 0 },
        description: 'cesta k přihrádce ([] = celá skříň; cabinet.spaces ukáže cesty)',
      },
      styleId: { oneOf: [S.id, { type: 'null' }], description: 'styl čela (null = bez stylu)' },
      template: S.enumOf(
        FRONT_STYLE_TEMPLATES.map((t) => t.key),
        'místo styleId šablona stylu (frontStyle.list › templates)',
      ),
      fronts: { type: 'boolean', description: 'true = path je pole nezávislých čel (cabinet.fronts)' },
    },
    ['cabinetId', 'path'],
  ),
  run(model0, p0, ctx) {
    cabinetOf(model0, p0.cabinetId);
    const [model, p] = withTemplate(model0, p0, ctx);
    if (p.styleId && !model.frontStyles[p.styleId])
      fail('not-found', `Styl čela ${p.styleId} neexistuje (frontStyle.list)`);
    const edit = <N extends GridNode<FrontCell>>(root: N) =>
      replaceAt(root, p.path, (n) => {
        if (n.kind !== 'panel') throw new GridPathError('Styl čela má přihrádka, ne dělení');
        const { glazing: _g, styleId: _s, ...sp } = n as FrontCell;
        if (!p.styleId) return sp as typeof n;
        if (sp.front !== 'door' && sp.front !== 'doors' && sp.front !== 'drawers')
          throw new GridPathError(
            'Styl čela mají dvířka a čela zásuvek – nastav přihrádce čelo (cabinet.setSpace › front)',
          );
        return { ...sp, styleId: p.styleId } as typeof n;
      }) as N;
    const r = p.fronts ? changeFronts(model, p.cabinetId, edit) : change(model, p.cabinetId, edit);
    if (p.styleId) checkStyleFits(r.model, model0, p.styleId, [p.cabinetId]);
    return r;
  },
});
