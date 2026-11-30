// Sada zobrazení = styl (pokyn uživatele 2026-11-30): nový styl z existujícího (předvolba Studie / Projekt),
// zapnutí / vypnutí podprvků kresby ve stylu a místní úprava v pohledu („upraveno“). Stejné pro myš i AI:
// AI zjistí položky dotazem style.parts, založí styl a nastaví je najednou. Nemění prvky modelu (základ 31).
import type { Id } from '../../ids/index.ts';
import { putView, setDisplay } from '../../model/update.ts';
import { DIMENSION_SETTINGS_SCHEMA } from '../../style/dimension-schema.ts';
import type { DimensionSettings } from '../../style/dimension-settings.ts';
import { DRAWING_PART_KEYS } from '../../style/parts.ts';
import type { Style } from '../../style/types.ts';
import { styleOf, viewOf } from '../lookup.ts';
import { putSection } from '../section/section.ts';
import type { View } from '../../view/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const PARTS = {
  type: 'object',
  description: `podprvky kresby: klíč → vidět (true / false); klíče: ${DRAWING_PART_KEYS.join(', ')}`,
} as const;

function checkKeys(parts: Readonly<Record<string, unknown>>): void {
  const bad = Object.keys(parts).filter((k) => !DRAWING_PART_KEYS.includes(k));
  if (bad.length) fail('invalid', `Neznámé položky kresby: ${bad.join(', ')} (seznam: dotaz style.parts)`);
}

/** Bez položek s hodnotou null (= výchozí); prázdné = undefined. */
function merged(
  base: Readonly<Record<string, boolean>> | undefined,
  patch: Readonly<Record<string, boolean | null>>,
): Record<string, boolean> | undefined {
  const all = { ...base, ...patch };
  const out = Object.fromEntries(Object.entries(all).filter((e): e is [string, boolean] => e[1] !== null));
  return Object.keys(out).length ? out : undefined;
}

export const styleCreate = defineCommand<{
  name: string;
  fromStyleId: Id;
  parts?: Record<string, boolean>;
  dimension?: Partial<DimensionSettings>;
}>({
  name: 'style.create',
  label: 'Nový styl',
  description:
    'Založí nový styl jako kopii stylu fromStyleId (např. předvolby Studie nebo Projekt – id v project.info) ' +
    's vlastní kombinací vrstev; parts rovnou nastaví podprvky kresby (dotaz style.parts), dimension nastavení ' +
    'kót (dotaz style.dimensionSettings). Pohledy se nemění.',
  group: 'Zobrazení',
  params: S.object(
    { name: { type: 'string' }, fromStyleId: S.id, parts: PARTS, dimension: DIMENSION_SETTINGS_SCHEMA },
    ['name', 'fromStyleId'],
  ),
  run(model, p, ctx) {
    if (!p.name.trim()) fail('invalid', 'Styl musí mít název');
    const from = styleOf(model, p.fromStyleId);
    checkKeys(p.parts ?? {});
    const d = model.display;
    const combo = d.layerCombinations[from.layerCombinationId];
    const comboId = ctx.newId();
    const parts = merged(from.parts, p.parts ?? {});
    const { parts: _p, source: _s, ...rest } = from;
    const next: Style = {
      ...rest,
      id: ctx.newId(),
      name: p.name.trim(),
      layerCombinationId: combo ? comboId : from.layerCombinationId,
      ...(parts ? { parts } : {}),
      ...(p.dimension ? { dimension: { ...from.dimension, ...p.dimension } } : {}),
    };
    const display = {
      ...d,
      layerCombinations: combo
        ? { ...d.layerCombinations, [comboId]: { ...combo, id: comboId, name: next.name } }
        : d.layerCombinations,
      styles: { ...d.styles, [next.id]: next },
    };
    return { model: setDisplay(model, display), created: combo ? [next.id, comboId] : [next.id] };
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
    const { parts: old, ...style } = styleOf(model, p.styleId);
    const parts = merged(old, p.parts);
    const d = model.display;
    const next = parts ? { ...style, parts } : style;
    return { model: setDisplay(model, { ...d, styles: { ...d.styles, [style.id]: next } }) };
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
    const view = sec ?? viewOf(model, p.viewId);
    const { parts: old, ...local } = view.local;
    const parts = merged(old, p.parts);
    const nextLocal = parts ? { ...local, parts } : local;
    return {
      model: sec
        ? putSection(model, { ...sec, local: nextLocal })
        : putView(model, { ...view, local: nextLocal } as View),
    };
  },
});

export const STYLE_PART_COMMANDS = [styleCreate, styleSetParts, viewSetParts] as const;
