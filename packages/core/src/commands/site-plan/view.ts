// Pohled Situace (navrh-situace kap. 7, S1): založení, seznam podkladů, výřez a posun čísla parcely.
import type { Vec2 } from '../../geometry/index.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putView } from '../../model/update.ts';
import { planOf, viewBackdrops } from '../../site-plan/backdrops.ts';
import { fromPlan, type PlanBox } from '../../site-plan/frame.ts';
import { MIN_STRENGTH, type Backdrop } from '../../site-plan/types.ts';
import { styleFromPreset } from '../../style/presets/from-preset.ts';
import type { View } from '../../view/types.ts';
import { freeViewName } from '../../view/working.ts';
import { DEFAULT_CUT_HEIGHT } from '../../wall/layers.ts';
import { editableViewOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

export const GROUP = 'Situace';
const STYLE = 'Situace';
const SCALE = S.number('jmenovatel měřítka (200 = 1:200)', { exclusiveMinimum: 0, maximum: 10_000 });

/** Pohled Situace k úpravě podle id; jiný nebo zamčený pohled odmítne. */
export function siteViewOf(m: Model, id: Id): View {
  const v = editableViewOf(m, id);
  return v.kind === 'site' ? v : fail('invalid', `Pohled ${v.name} není situace`);
}

export const withPlan = (m: Model, v: View, patch: Partial<NonNullable<View['sitePlan']>>): Model =>
  putView(m, { ...v, sitePlan: { ...planOf(v), ...patch } });

/** Styl Situace: vznikne s první situací z předlohy Projekt a v přepínači sad se neukazuje. */
function ensureStyle(m: Model, newId: IdGenerator): { model: Model; styleId: Id } {
  const own = Object.values(m.display.styles).find((s) => s.name === STYLE);
  if (own) return { model: m, styleId: own.id };
  const { style, combo } = styleFromPreset(m.display, 'project', { style: newId(), combo: newId() }, STYLE);
  const display = {
    ...m.display,
    styles: {
      ...m.display.styles,
      [style.id]: { ...style, defaultScale: 200, hidden: true, presetOf: null },
    },
    layerCombinations: { ...m.display.layerCombinations, [combo.id]: combo },
  };
  return { model: { ...m, display }, styleId: style.id };
}

/** Podlaží u ±0,000 – situace patří stavbě, podlaží jen drží záznam pohledu. */
export const groundStorey = (m: Model): Id =>
  Object.values(m.storeys).sort((a, b) => Math.abs(a.elevation) - Math.abs(b.elevation))[0]?.id ??
  fail('invalid', 'Projekt nemá podlaží');

export const situaceCreate = defineCommand<{ name?: string; scale?: number }>({
  name: 'situace.create',
  label: 'Nová situace',
  description:
    'Založí pohled Situace: pohled shora, sever nahoře, stavba otočená podle natočení projektu (project.setGeoreference). ' +
    'Podklady (parcely, letecký snímek) přidá site.setParcels a site.addBackdrop. Výchozí měřítko 1:200.',
  group: GROUP,
  params: S.object({ name: { type: 'string' }, scale: SCALE }, []),
  examples: [{}, { name: 'Situace C.3', scale: 200 }],
  run(input, p, ctx) {
    const { model, styleId } = ensureStyle(input, ctx.newId);
    const view: View = {
      id: ctx.newId(),
      name: freeViewName(model, p.name?.trim() || 'Situace'),
      storeyId: groundStorey(model),
      kind: 'site',
      crop: null,
      scale: p.scale ?? model.display.styles[styleId]?.defaultScale ?? 200,
      styleId,
      local: {},
      activeAnnotationLayerId: null,
      cutPlane: DEFAULT_CUT_HEIGHT,
      elementOverrides: {},
      phaseFilterId: null,
      saved: true,
    };
    return { model: putView(model, view), created: [view.id] };
  },
});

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
    'boundaries (hranice parcel), nebo id snímku ze site.sources. Neuvedené podklady zůstanou pod uvedenými. ' +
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
            id: { type: 'string', description: 'numbers, boundaries, nebo id snímku' },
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

export const situaceSetFrame = defineCommand<{ viewId: Id; frame: PlanBox | null; scale?: number }>({
  name: 'situace.setFrame',
  label: 'Výřez situace',
  description:
    'Výřez pohledu Situace (mm od počátku projektu, x východ, y sever) a měřítko; frame null = bez výřezu. ' +
    'Severka a uvedení zdroje jsou v jeho rozích, na výkres jde tenhle výřez.',
  group: GROUP,
  params: S.object(
    {
      viewId: S.id,
      frame: { oneOf: [S.object({ min: S.point, max: S.point }, ['min', 'max']), { type: 'null' }] },
      scale: SCALE,
    },
    ['viewId', 'frame'],
  ),
  run(model, { viewId, frame: f, scale }) {
    const v = siteViewOf(model, viewId);
    if (f && !(f.max.x - f.min.x >= 1000 && f.max.y - f.min.y >= 1000))
      fail('invalid', 'Výřez situace musí mít aspoň 1 × 1 m');
    return { model: putView(model, { ...v, crop: f, ...(scale && { scale }) }) };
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
    const at = p.at && fromPlan(model.project.georef, p.at);
    return { model: withPlan(model, v, { numbers: at ? { ...rest, [p.parcelId]: at } : rest }) };
  },
});
