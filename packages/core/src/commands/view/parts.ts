// Sada zobrazení = styl (pokyn uživatele 2026-11-30): nový styl z existujícího (předvolba Studie / Projekt),
// zapnutí / vypnutí podprvků kresby ve stylu a místní úprava v pohledu („upraveno“). Stejné pro myš i AI:
// AI zjistí položky dotazem style.parts, založí styl a nastaví je najednou. Nemění prvky modelu (základ 31).
// Od NZ1 zapisují do úložiště položek kresby (`items`); nový jednotný příkaz je display.setItems (items.ts),
// style.setParts a view.setParts zůstávají do etapy NZ7.
import type { Id } from '../../ids/index.ts';
import { putView, setDisplay } from '../../model/update.ts';
import { DIMENSION_SETTINGS_SCHEMA } from '../../style/dimension-schema.ts';
import type { DimensionSettings } from '../../style/dimension-settings.ts';
import { withItems, type ItemPatches } from '../../style/items/store.ts';
import { DRAWING_PART_KEYS } from '../../style/parts.ts';
import type { Style } from '../../style/types.ts';
import { editableViewOf, styleOf } from '../lookup.ts';
import type { Model } from '../../model/types.ts';
import { NEW_STYLE_PRESETS, styleFromPreset, type NewStylePreset } from '../../style/presets/from-preset.ts';
import { nextOrder } from './style-manage.ts';
import { putSection } from '../section/section.ts';
import type { View } from '../../view/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { styleName } from './style-name.ts';

const PARTS = {
  type: 'object',
  description: `podprvky kresby: klíč → vidět (true / false); klíče: ${DRAWING_PART_KEYS.join(', ')}`,
} as const;

function checkKeys(parts: Readonly<Record<string, unknown>>): void {
  const bad = Object.keys(parts).filter((k) => !DRAWING_PART_KEYS.includes(k));
  if (bad.length) fail('invalid', `Neznámé položky kresby: ${bad.join(', ')} (seznam: dotaz style.parts)`);
}

/** Dřívější tvar „klíč → vidět / null“ jako úprava položek kresby (jen viditelnost; null = výchozí). */
const asPatches = (parts: Readonly<Record<string, boolean | null>>): ItemPatches =>
  Object.fromEntries(Object.entries(parts).map(([key, visible]) => [key, { visible }]));

interface CreateParams {
  name: string;
  fromStyleId?: Id;
  preset?: NewStylePreset;
  parts?: Record<string, boolean>;
  dimension?: Partial<DimensionSettings>;
}

/** Nový styl jako kopie existujícího s vlastní kopií kombinace vrstev. */
function copyOf(model: Model, p: CreateParams, fromId: Id, ids: { style: Id; combo: Id }) {
  const from = styleOf(model, fromId);
  const combo = model.display.layerCombinations[from.layerCombinationId];
  const { source: _s, ...rest } = withItems(from, asPatches(p.parts ?? {}));
  const style: Style = {
    ...rest,
    id: ids.style,
    name: p.name.trim(),
    layerCombinationId: combo ? ids.combo : from.layerCombinationId,
    ...(p.dimension ? { dimension: { ...from.dimension, ...p.dimension } } : {}),
  };
  return { style, combo: combo ? { ...combo, id: ids.combo, name: style.name } : null };
}

/** Nový styl z tovární předlohy (Studie / Projekt / Elektro / prázdný) nad vrstvami projektu. */
function fromPreset(model: Model, p: CreateParams, preset: NewStylePreset, ids: { style: Id; combo: Id }) {
  const made = styleFromPreset(model.display, preset, ids, p.name.trim());
  const style = withItems(made.style, asPatches(p.parts ?? {}));
  const dimension = p.dimension ? { ...made.style.dimension, ...p.dimension } : made.style.dimension;
  return { style: { ...style, ...(dimension ? { dimension } : {}) }, combo: made.combo };
}

export const styleCreate = defineCommand<CreateParams>({
  name: 'style.create',
  label: 'Nový styl',
  description:
    'Založí nový styl s vlastní kombinací vrstev: kopii stylu fromStyleId (id v project.info), nebo z tovární ' +
    'předlohy preset (study = Studie, project = Projekt, electro = Elektro, empty = vše vidět bez přepisů); ' +
    'jedno z nich je povinné. parts rovnou nastaví podprvky kresby (dotaz style.parts), dimension nastavení ' +
    'kót (dotaz style.dimensionSettings). Nový styl je v přepínači sad poslední. Pohledy se nemění.',
  group: 'Zobrazení',
  params: S.object(
    {
      name: { type: 'string' },
      fromStyleId: S.id,
      preset: S.enumOf(NEW_STYLE_PRESETS, 'tovární předloha'),
      parts: PARTS,
      dimension: DIMENSION_SETTINGS_SCHEMA,
    },
    ['name'],
  ),
  run(model, p, ctx) {
    styleName(model.display, p.name);
    if ((p.fromStyleId === undefined) === (p.preset === undefined))
      fail('invalid', 'Zadejte buď fromStyleId (kopie stylu), nebo preset (tovární předloha)');
    checkKeys(p.parts ?? {});
    const d = model.display;
    const ids = { style: ctx.newId(), combo: ctx.newId() };
    const made = p.preset ? fromPreset(model, p, p.preset, ids) : copyOf(model, p, p.fromStyleId ?? '', ids);
    const style = { ...made.style, order: nextOrder(d), hidden: false };
    const display = {
      ...d,
      layerCombinations: made.combo
        ? { ...d.layerCombinations, [made.combo.id]: made.combo }
        : d.layerCombinations,
      styles: { ...d.styles, [style.id]: style },
    };
    return {
      model: setDisplay(model, display),
      created: made.combo ? [style.id, made.combo.id] : [style.id],
    };
  },
});

export const styleSetParts = defineCommand<{ styleId: Id; parts: Record<string, boolean | null> }>({
  name: 'style.setParts',
  label: 'Co je ve stylu vidět',
  description:
    'Zapne / vypne podprvky kresby ve stylu najednou (směr otevírání a kování oken a dveří, parapety, popis…); ' +
    'null = výchozí podle podrobnosti. Platí pro všechny pohledy se stylem; seznam položek: dotaz style.parts.',
  group: 'Zobrazení',
  params: S.object({ styleId: S.id, parts: PARTS }, ['styleId', 'parts']),
  run(model, p) {
    checkKeys(p.parts);
    const next = withItems(styleOf(model, p.styleId), asPatches(p.parts));
    const d = model.display;
    return { model: setDisplay(model, { ...d, styles: { ...d.styles, [next.id]: next } }) };
  },
});

export const viewSetParts = defineCommand<{ viewId: Id; parts: Record<string, boolean | null> }>({
  name: 'view.setParts',
  label: 'Co je v pohledu vidět',
  description:
    'Místní úprava podprvků kresby jen v pohledu nebo řezu / pohledu na fasádu (viewId = id řezu) (styl je pak „upraveno“; Uložit jako styl ji převezme); ' +
    'null = podle stylu.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id, parts: PARTS }, ['viewId', 'parts']),
  run(model, p) {
    checkKeys(p.parts);
    const sec = model.sections[p.viewId];
    const view = sec ?? editableViewOf(model, p.viewId);
    const nextLocal = withItems(view.local, asPatches(p.parts));
    return {
      model: sec
        ? putSection(model, { ...sec, local: nextLocal })
        : putView(model, { ...view, local: nextLocal } as View),
    };
  },
});

export const STYLE_PART_COMMANDS = [styleCreate, styleSetParts, viewSetParts] as const;
