// Pohled Situace (navrh-situace kap. 7, S1): seznam podkladů, výřez a posun čísla parcely.
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putView } from '../../model/update.ts';
import { planOf, viewBackdrops } from '../../site-plan/backdrops.ts';
import { fromPlan, planFrame, toPlan, type PlanBox } from '../../site-plan/frame.ts';
import { MIN_STRENGTH, type Backdrop, type SitePlan } from '../../site-plan/types.ts';
import type { View } from '../../view/types.ts';
import { editableViewOf } from '../lookup.ts';
import { refitSheets } from './refit.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

export const GROUP = 'Situace';
export const SCALE = S.number('jmenovatel měřítka (200 = 1:200)', { exclusiveMinimum: 0, maximum: 10_000 });

/** Pohled Situace k úpravě podle id; jiný nebo zamčený pohled odmítne. */
export function siteViewOf(m: Model, id: Id): View {
  const v = editableViewOf(m, id);
  return v.kind === 'site' ? v : fail('invalid', `Pohled ${v.name} není situace`);
}

export const withPlan = (m: Model, v: View, patch: Partial<NonNullable<View['sitePlan']>>): Model =>
  putView(m, { ...v, sitePlan: { ...planOf(v), ...patch } });

interface BackdropPatch {
  readonly id: string;
  readonly visible?: boolean;
  readonly strength?: number;
}

export const situaceSetBackdrops = defineCommand<{ viewId: Id; backdrops: readonly BackdropPatch[] }>({
  name: 'situace.setBackdrops',
  label: 'Podklady situace',
  description:
    'Zapnutí, síla a pořadí podkladů v jednom pohledu Situace, shora dolů (první je nahoře). id = numbers (čísla parcel), ' +
    'boundaries (hranice), plots (barvy pozemků), cadastre (budovy a značky katastrální mapy), contours (vrstevnice), ' +
    'streets (ulice), addresses (adresy), utilities (přípojky), zones (jejich ochranná pásma), nebo id obrázku ze site.sources. Neuvedené podklady zůstanou pod uvedenými. ' +
    'Jiné pohledy se nezmění.',
  group: GROUP,
  params: S.object(
    {
      viewId: S.id,
      backdrops: {
        type: 'array',
        maxItems: 100,
        items: S.object(
          {
            id: {
              type: 'string',
              description:
                'numbers, boundaries, plots, cadastre, contours, streets, addresses, utilities, zones, nebo id obrázku',
            },
            visible: { type: 'boolean' },
            strength: S.number('síla v %', { minimum: MIN_STRENGTH, maximum: 100 }),
          },
          ['id'],
        ),
      },
    },
    ['viewId', 'backdrops'],
  ),
  examples: [{ viewId: 'VIEW_ID', backdrops: [{ id: 'numbers' }, { id: 'boundaries', strength: 60 }] }],
  run(model, p) {
    const v = siteViewOf(model, p.viewId);
    const now = viewBackdrops(model, v);
    const set = p.backdrops.map((b): Backdrop => {
      const old = now.find((x) => x.id === b.id) ?? fail('not-found', `Podklad ${b.id} v projektu není`);
      return { ...old, visible: b.visible ?? old.visible, strength: b.strength ?? old.strength };
    });
    if (new Set(set.map((b) => b.id)).size < set.length) fail('invalid', 'Podklad je v seznamu dvakrát');
    const rest = now.filter((x) => !set.some((b) => b.id === x.id));
    return { model: withPlan(model, v, { backdrops: [...set, ...rest] }) };
  },
});

/** Výřez po otočení pohledu: stejná velikost kolem stejného místa. */
function turnedCrop(m: Model, v: View, plan: SitePlan): PlanBox | null {
  const [from, to] = [planFrame(m.project.georef, v.sitePlan), planFrame(m.project.georef, plan)];
  if (!v.crop || from === to) return v.crop;
  const { min, max } = v.crop;
  const [dx, dy] = [(max.x - min.x) / 2, (max.y - min.y) / 2];
  const c = toPlan(to, fromPlan(from, { x: min.x + dx, y: min.y + dy }));
  return { min: { x: c.x - dx, y: c.y - dy }, max: { x: c.x + dx, y: c.y + dy } };
}

export const situaceSetFrame = defineCommand<{
  viewId: Id;
  frame?: PlanBox | null;
  scale?: number;
  up?: 'north' | 'house';
}>({
  name: 'situace.setFrame',
  label: 'Výřez situace',
  description:
    'Výřez pohledu Situace (mm od počátku projektu, x východ, y sever) a měřítko; frame null = bez výřezu, bez frame se nemění. up = co je nahoře: north (sever), nebo house (pohled otočený podle domu). ' +
    'Severka a uvedení zdroje jsou v jeho rozích, na výkres jde tenhle výřez.',
  group: GROUP,
  params: S.object(
    {
      viewId: S.id,
      frame: { oneOf: [S.object({ min: S.point, max: S.point }, ['min', 'max']), { type: 'null' }] },
      scale: SCALE,
      up: S.enumOf(['north', 'house'], 'co je v pohledu nahoře'),
    },
    ['viewId'],
  ),
  run(model, { viewId, frame: f, scale, up }) {
    const v = siteViewOf(model, viewId);
    if (f && !(f.max.x - f.min.x >= 1000 && f.max.y - f.min.y >= 1000))
      fail('invalid', 'Výřez situace musí mít aspoň 1 × 1 m');
    if (f === undefined && !scale && !up) fail('invalid', 'Zadej výřez, měřítko, nebo co je nahoře');
    const { up: was, ...plan } = planOf(v);
    const top = up === undefined ? was : up === 'house' ? up : undefined;
    const next = { ...plan, ...(top && { up: top }) };
    const crop = f === undefined ? turnedCrop(model, v, next) : f;
    const done = putView(model, { ...v, crop, sitePlan: next, ...(scale && { scale }) });
    // Otočený pohled má jiné souřadnice: na výkresech zůstane střed kresby na místě.
    return { model: top === was ? done : refitSheets(done, v) };
  },
});

export const situaceMoveNumber = defineCommand<{ viewId: Id; parcelId: Id; at: Vec2 | null }>({
  name: 'situace.moveNumber',
  label: 'Posunout číslo parcely',
  description:
    'Přesune číslo parcely v jednom pohledu Situace na místo `at` (mm od počátku projektu, x východ, y sever); null = ' +
    'původní místo z katastru. Leží-li číslo mimo svou parcelu, vede k ní odkazová čára.',
  group: GROUP,
  params: S.object({ viewId: S.id, parcelId: S.id, at: { oneOf: [S.point, { type: 'null' }] } }, [
    'viewId',
    'parcelId',
    'at',
  ]),
  run(model, p) {
    const v = siteViewOf(model, p.viewId);
    if (!model.site?.parcels.some((x) => x.id === p.parcelId)) fail('not-found', 'Parcela neexistuje');
    const { [p.parcelId]: _old, ...rest } = planOf(v).numbers;
    const at = p.at && fromPlan(planFrame(model.project.georef, v.sitePlan), p.at);
    return { model: withPlan(model, v, { numbers: at ? { ...rest, [p.parcelId]: at } : rest }) };
  },
});
