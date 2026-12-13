// Poloha úchytky (E4e, připomínka uživatele 2026-12-13 / 3): madlo svisle / vodorovně, nahoře / uprostřed /
// dole, odsazení od boční a od horní / dolní hrany čela. Platí pro všechna čela přihrádky; null = výchozí
// pravidlo (cabinet/handles.ts: dvířka svisle u hrany, výška podle polohy skříňky; zásuvka vodorovně uprostřed).
import {
  HANDLE_ORIENTS,
  HANDLE_PLACES,
  type CabinetHandleSpec,
  type HandleOrient,
  type HandlePlace,
} from '../../cabinet/handles.ts';
import type { CabinetSpace } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import { GridPathError, replaceAt } from '../../panel-grid/edit.ts';
import type { GridPath } from '../../panel-grid/types.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';
import { GROUP } from './shared.ts';
import { change } from './spaces.ts';

interface Params {
  cabinetId: Id;
  path: GridPath;
  orient?: HandleOrient | null;
  place?: HandlePlace | null;
  side?: number | null;
  edge?: number | null;
}

const orNull = (x: object) => ({ oneOf: [x, { type: 'null' }] });
const KEYS = ['orient', 'place', 'side', 'edge'] as const;

/** Úchytka s novou polohou: null pole odebere (výchozí), číslo zaokrouhlí na mm. */
function placed(h: CabinetHandleSpec, p: Params): CabinetHandleSpec {
  const pick = (k: (typeof KEYS)[number]) => {
    const v = p[k] === undefined ? h[k] : p[k];
    return v === null || v === undefined ? [] : [[k, typeof v === 'number' ? Math.round(v) : v]];
  };
  return { kind: h.kind, ...(h.length && { length: h.length }), ...Object.fromEntries(KEYS.flatMap(pick)) };
}

export const cabinetSetHandle = defineCommand<Params>({
  name: 'cabinet.setHandle',
  label: 'Poloha úchytky',
  description:
    'Poloha úchytky čel přihrádky path skříně cabinetId (úchytku a její druh nastaví cabinet.setSpace › ' +
    'handle): orient vertical / horizontal (madlo svisle / vodorovně), place top / middle / bottom (nahoře, ' +
    'uprostřed, dole na čele), side = odsazení osy svislé úchytky od hrany dvířek na straně úchytky (mm, ' +
    'výchozí 40), edge = odsazení od horní / dolní hrany u polohy nahoře / dole (mm, výchozí 60). null = ' +
    'výchozí pravidlo (dvířka svisle u hrany, výška podle polohy skříňky; zásuvka vodorovně uprostřed).',
  group: GROUP,
  examples: [{ cabinetId: '<id skříně>', path: [], orient: 'horizontal', place: 'top', edge: 50 }],
  params: S.object(
    {
      cabinetId: S.id,
      path: {
        type: 'array',
        items: { type: 'integer', minimum: 0 },
        description: 'cesta k přihrádce ([] = celá skříň; cabinet.spaces ukáže cesty)',
      },
      orient: orNull(S.enumOf(HANDLE_ORIENTS, 'madlo svisle / vodorovně')),
      place: orNull(S.enumOf(HANDLE_PLACES, 'výška na čele: nahoře / uprostřed / dole')),
      side: orNull(S.number('odsazení osy od hrany dvířek (mm)', { minimum: 0, maximum: 1000 })),
      edge: orNull(S.number('odsazení od horní / dolní hrany (mm)', { minimum: 0, maximum: 1000 })),
    },
    ['cabinetId', 'path'],
  ),
  run(model, p) {
    return change(model, p.cabinetId, (root) =>
      replaceAt(root, p.path, (n) => {
        if (n.kind !== 'panel') throw new GridPathError('Úchytku má přihrádka, ne dělení');
        const sp = n as CabinetSpace;
        if (!sp.handle || sp.handle.kind === 'push' || sp.handle.kind === 'edge')
          throw new GridPathError(
            'Přihrádka nemá madlo ani knoflík – nastav úchytku (cabinet.setSpace › handle)',
          );
        return { ...sp, handle: placed(sp.handle, p) };
      }),
    );
  },
});
