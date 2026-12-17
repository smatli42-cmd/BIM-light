// Jednotné nastavení zobrazení (NZ1, návrh 2026-12-08, část 6): jeden příkaz pro hodnoty všech položek kresby
// (vidět / skrýt, pero, typ čáry, barva, volby) ve stylu nebo místně v pohledu a příkaz pro významy čar
// (projekt nebo styl). Stejné pro okno Nastavení zobrazení i AI; prvky modelu se nemění (základ 31).
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putView, setDisplay } from '../../model/update.ts';
import { DRAW_ITEMS } from '../../style/items/catalog.ts';
import { lineMeaningDef } from '../../style/items/meanings.ts';
import { ITEM_PATCHES_SCHEMA, LINE_MEANING_PATCHES_SCHEMA } from '../../style/items/schema.ts';
import { withItems, type ItemPatches } from '../../style/items/store.ts';
import type { LineMeaning, LineMeaningKey, LineMeanings } from '../../style/items/types.ts';
import type { Style } from '../../style/types.ts';
import type { View } from '../../view/types.ts';
import { editableViewOf, styleOf } from '../lookup.ts';
import { putSection } from '../section/section.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

export interface Target {
  styleId?: Id;
  viewId?: Id;
}

const putStyle = (model: Model, style: Style): Model =>
  setDisplay(model, { ...model.display, styles: { ...model.display.styles, [style.id]: style } });

/** Zapíše úpravu položek do stylu, nebo do místních úprav pohledu / řezu (právě jeden cíl). */
export function applyItems(model: Model, t: Target, patches: ItemPatches): Model {
  if (!!t.styleId === !!t.viewId) fail('invalid', 'Zadej právě jeden cíl: styleId, nebo viewId');
  if (t.styleId) return putStyle(model, withItems(styleOf(model, t.styleId), patches));
  const sec = model.sections[t.viewId as Id];
  if (sec) return putSection(model, { ...sec, local: withItems(sec.local, patches) });
  const view = editableViewOf(model, t.viewId as Id);
  return putView(model, { ...view, local: withItems(view.local, patches) } as View);
}

export const TARGET = {
  styleId: { ...S.id, description: 'styl (platí pro všechny pohledy se stylem)' },
  viewId: { ...S.id, description: 'pohled nebo řez / pohled na fasádu – místní úprava („upraveno“)' },
};

export const displaySetItems = defineCommand<Target & { items: ItemPatches }>({
  name: 'display.setItems',
  label: 'Nastavení položek kresby',
  description:
    'Nastaví položky kresby (části kresby prvků: např. stěna nad rovinou řezu, kování, parapety) ve stylu ' +
    '(styleId), nebo místně v pohledu (viewId): vidět / skrýt, pero, typ čáry, barva, význam čáry a vlastní ' +
    'volby položky. Ukládají se jen odchylky od výchozí hodnoty podle podrobnosti stylu; null vrací na ' +
    'výchozí. Seznam položek, účinné hodnoty a „proč“: dotaz display.items.',
  group: 'Zobrazení',
  params: S.object({ ...TARGET, items: ITEM_PATCHES_SCHEMA }, ['items']),
  examples: [
    { styleId: 'STYLE_ID', items: { 'wall.above': { pen: 2 }, 'window.planHardware': { visible: false } } },
    { viewId: 'VIEW_ID', items: { 'beam.axis': { visible: true, lineType: 'dash-dot-short' } } },
    { styleId: 'STYLE_ID', items: { 'wall.above': null } },
  ],
  run: (model, p) => ({ model: applyItems(model, p, p.items) }),
});

type ResetParams = Target & { keys?: string[]; group?: string; lineMeanings?: boolean; allStyles?: boolean };

/** Položky stylu na výchozí, případně i jeho významy čar. */
function resetStyle(model: Model, styleId: Id, patches: ItemPatches, meanings?: boolean): Model {
  const next = applyItems(model, { styleId }, patches);
  if (!meanings) return next;
  const { lineMeanings: _old, ...style } = styleOf(next, styleId);
  return putStyle(next, style);
}

export const displayResetItems = defineCommand<ResetParams>({
  name: 'display.resetItems',
  label: 'Obnovit výchozí položky kresby',
  description:
    'Vrátí položky kresby ve stylu (styleId) nebo v pohledu (viewId) na výchozí: vyjmenované (keys), celou ' +
    'skupinu (group, např. „Stěny“), nebo všechny (bez keys a group). lineMeanings: true vrátí ve stylu ' +
    'i významy čar na hodnoty projektu. allStyles: true místo styleId = ve všech stylech najednou (řádek ' +
    'okna Nastavení zobrazení „Obnovit ve všech stylech“, jeden krok Zpět).',
  group: 'Zobrazení',
  params: S.object(
    {
      ...TARGET,
      keys: { type: 'array', items: { type: 'string' }, description: 'klíče položek' },
      group: { type: 'string', description: 'skupina položek (dotaz display.items)' },
      lineMeanings: { type: 'boolean', description: 'i významy čar stylu' },
      allStyles: { type: 'boolean', description: 've všech stylech (bez styleId a viewId)' },
    },
    [],
  ),
  run(model, p) {
    const known = DRAW_ITEMS.map((d) => d.key);
    const bad = (p.keys ?? []).filter((k) => !known.includes(k));
    if (bad.length)
      fail('invalid', `Neznámé položky kresby: ${bad.join(', ')} (seznam: dotaz display.items)`);
    if (p.group !== undefined && !DRAW_ITEMS.some((d) => d.group === p.group))
      fail('invalid', `Neznámá skupina položek „${p.group}“ (seznam: dotaz display.items)`);
    const keys = DRAW_ITEMS.filter(
      (d) => (!p.keys || p.keys.includes(d.key)) && (p.group === undefined || d.group === p.group),
    ).map((d) => d.key);
    const patches = Object.fromEntries(keys.map((k) => [k, null]));
    if (p.allStyles && (p.styleId || p.viewId))
      fail('invalid', 'allStyles se nekombinuje se styleId / viewId');
    const ids = p.allStyles ? Object.keys(model.display.styles) : null;
    if (ids) return { model: ids.reduce((m, id) => resetStyle(m, id, patches, p.lineMeanings), model) };
    if (p.styleId) return { model: resetStyle(model, p.styleId, patches, p.lineMeanings) };
    if (p.lineMeanings) fail('invalid', 'Významy čar má jen styl: lineMeanings jde použít jen se styleId');
    return { model: applyItems(model, p, patches) };
  },
});

type MeaningPatch = { pen?: LineMeaning['pen'] | null; lineType?: LineMeaning['lineType'] | null } | null;
type MeaningPatches = Partial<Record<LineMeaningKey, MeaningPatch>>;

const entries = (p: MeaningPatches) => Object.entries(p) as [LineMeaningKey, MeaningPatch][];

/** Tabulka projektu po úpravě: null = tovární hodnota. */
function projectMeanings(current: LineMeanings, patches: MeaningPatches): LineMeanings {
  const out: Record<string, LineMeaning> = { ...current };
  for (const [key, patch] of entries(patches)) {
    const factory = lineMeaningDef(key).factory;
    const old = current[key] ?? factory;
    out[key] = {
      pen: patch === null || patch.pen === null ? factory.pen : (patch.pen ?? old.pen),
      lineType:
        patch === null || patch.lineType === null ? factory.lineType : (patch.lineType ?? old.lineType),
    };
  }
  return out as LineMeanings;
}

/** Přepis významů ve stylu po úpravě: null = podle projektu; prázdný přepis se neukládá. */
function styleMeanings(style: Style, patches: MeaningPatches): Style {
  const { lineMeanings: old, ...rest } = style;
  const out = new Map<string, Partial<LineMeaning>>(Object.entries(old ?? {}));
  for (const [key, patch] of entries(patches)) {
    const merged = { ...out.get(key), ...patch } as Record<string, unknown>;
    const kept = Object.fromEntries(Object.entries(merged).filter(([, v]) => v !== null && v !== undefined));
    if (patch !== null && Object.keys(kept).length) out.set(key, kept);
    else out.delete(key);
  }
  return out.size ? { ...rest, lineMeanings: Object.fromEntries(out) } : rest;
}

export const displaySetLineMeanings = defineCommand<{ styleId?: Id; meanings: MeaningPatches }>({
  name: 'display.setLineMeanings',
  label: 'Významy čar',
  description:
    'Nastaví pero a typ čáry významu čáry (nad rovinou řezu, zakrytá hrana, osa, stopa řezu, hranice, ' +
    'obrys řezu, viditelná hrana, hranice vrstvy): bez styleId v tabulce projektu, se styleId jen v tom ' +
    'stylu (např. ve Studii čáry nad řezem tenčeji). Pero je číslo pera, nebo pero prvku (cut / projection ' +
    '/ layer); typ čáry je typ z lineType.list, nebo element (typ čáry prvku). null = výchozí. Přehled: ' +
    'dotaz display.items.',
  group: 'Zobrazení',
  params: S.object({ styleId: TARGET.styleId, meanings: LINE_MEANING_PATCHES_SCHEMA }, ['meanings']),
  examples: [
    { styleId: 'STYLE_ID', meanings: { above: { pen: 2 } } },
    { meanings: { hidden: { lineType: 'dashed-short' } } },
    { styleId: 'STYLE_ID', meanings: { above: null } },
  ],
  run(model, p) {
    if (p.styleId) return { model: putStyle(model, styleMeanings(styleOf(model, p.styleId), p.meanings)) };
    const d = model.display;
    return { model: setDisplay(model, { ...d, lineMeanings: projectMeanings(d.lineMeanings, p.meanings) }) };
  },
});

export const DISPLAY_ITEM_COMMANDS = [displaySetItems, displayResetItems, displaySetLineMeanings] as const;
