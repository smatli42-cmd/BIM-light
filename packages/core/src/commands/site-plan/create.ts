// Založení pohledu Situace (navrh-situace kap. 7), i rovnou s předvolbou výkresu.
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putView } from '../../model/update.ts';
import { siteSheetOf } from '../../site-plan/sheets.ts';
import type { SitePresetKey } from '../../site-plan/types.ts';
import { styleFromPreset } from '../../style/presets/from-preset.ts';
import type { View } from '../../view/types.ts';
import { freeViewName } from '../../view/working.ts';
import { DEFAULT_CUT_HEIGHT } from '../../wall/layers.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { applyPreset, PRESET } from './preset.ts';
import { GROUP, SCALE } from './view.ts';

const STYLE = 'Situace';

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

export const situaceCreate = defineCommand<{
  name?: string;
  scale?: number;
  preset?: SitePresetKey;
}>({
  name: 'situace.create',
  label: 'Nová situace',
  description:
    'Založí pohled Situace: pohled shora, sever nahoře, stavba otočená podle natočení projektu (project.setGeoreference). ' +
    'Podklady (parcely, letecký snímek) přidá site.setParcels a site.addBackdrop. Výchozí měřítko 1:200. ' +
    'preset = rovnou předvolba výkresu C.1, C.2 nebo C.3 (situace.applyPreset).',
  group: GROUP,
  params: S.object({ name: { type: 'string' }, scale: SCALE, preset: PRESET }, []),
  examples: [{}, { preset: 'c2' }, { name: 'Situace C.3', scale: 200 }],
  run(input, p, ctx) {
    const { model, styleId } = ensureStyle(input, ctx.newId);
    const view: View = {
      id: ctx.newId(),
      name: freeViewName(model, p.name?.trim() || (p.preset ? siteSheetOf(p.preset).title : 'Situace')),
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
    if (!p.preset) return { model: putView(model, view), created: [view.id] };
    const done = applyPreset(model, view, p.preset);
    const next = p.scale ? putView(done.model, { ...done.view, scale: p.scale }) : done.model;
    return { model: next, created: [view.id], ...(done.notes.length && { notes: done.notes }) };
  },
});
