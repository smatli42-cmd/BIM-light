// Správa stylů (návrh šablon a pohledů 2.2, etapa SP1): přejmenovat, duplikovat i s vlastními kombinacemi,
// smazat s náhradou. Studie / Projekt / Elektro jsou obyčejné styly. Kombinace „patří“ stylu, když se jmenuje
// stejně jako on a jiný styl ji nepoužívá – jen ty se přejmenují se stylem a smažou se s ním.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds, setDisplay } from '../../model/update.ts';
import { renumberStyles } from '../../style/sets.ts';
import type { DisplaySettings, Style } from '../../style/types.ts';
import { allLocals, withoutStyle } from '../../view/by-style.ts';
import type { GraphicView } from '../../view/types.ts';
import { copySetHidden, withSetHidden } from '../../view/set-hidden.ts';
import { styleOf } from '../lookup.ts';
import { dropComboRefs } from './combo-refs.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { copyName, styleName } from './style-name.ts';

/** Pořadí za posledním stylem. */
export const nextOrder = (d: DisplaySettings): number =>
  Object.values(d.styles).reduce((max, s) => Math.max(max, s.order ?? -1), -1) + 1;

/** Kombinace vrstev / přepisů, které patří jen tomuto stylu (stejný název, jiný styl je nepoužívá). */
function ownCombos(d: DisplaySettings, style: Style): { layer: boolean; override: boolean } {
  const others = Object.values(d.styles).filter((s) => s.id !== style.id);
  const layer = d.layerCombinations[style.layerCombinationId];
  const over = d.overrideCombinations[style.overrideCombinationId];
  return {
    layer: layer?.name === style.name && !others.some((s) => s.layerCombinationId === layer.id),
    override:
      !!over &&
      over.name === style.name &&
      !over.phase &&
      !others.some((s) => s.overrideCombinationId === over.id),
  };
}

export const styleRename = defineCommand<{ styleId: Id; name: string }>({
  name: 'style.rename',
  label: 'Přejmenovat sadu',
  description:
    'Přejmenuje styl (i Studii, Projekt nebo Elektro); název musí být v projektu jedinečný. Kombinace vrstev a přepisů pojmenované jako styl, ' +
    'které jiný styl nepoužívá, se přejmenují s ním.',
  group: 'Zobrazení',
  params: S.object({ styleId: S.id, name: { type: 'string' } }, ['styleId', 'name']),
  run(model, p) {
    const d = model.display;
    const style = styleOf(model, p.styleId);
    const name = styleName(d, p.name, style.id);
    const own = ownCombos(d, style);
    const lc = d.layerCombinations[style.layerCombinationId];
    const oc = d.overrideCombinations[style.overrideCombinationId];
    return {
      model: setDisplay(model, {
        ...d,
        styles: { ...d.styles, [style.id]: { ...style, name } },
        layerCombinations:
          own.layer && lc ? { ...d.layerCombinations, [lc.id]: { ...lc, name } } : d.layerCombinations,
        overrideCombinations:
          own.override && oc
            ? { ...d.overrideCombinations, [oc.id]: { ...oc, name } }
            : d.overrideCombinations,
      }),
    };
  },
});

export const styleDuplicate = defineCommand<{ styleId: Id; name?: string; shareCombinations?: boolean }>({
  name: 'style.duplicate',
  label: 'Duplikovat sadu',
  description:
    'Kopie stylu se všemi nastaveními („Název (kopie)“, nebo name). Dostane vlastní kopii kombinace vrstev ' +
    'a kombinace přepisů pojmenovanou jako styl, aby úprava kopie nezměnila původní styl; ' +
    'shareCombinations: true = sdílet kombinace s původním stylem. Pohledy se nemění.',
  group: 'Zobrazení',
  params: S.object({ styleId: S.id, name: { type: 'string' }, shareCombinations: { type: 'boolean' } }, [
    'styleId',
  ]),
  run(model, p, ctx) {
    const d = model.display;
    const from = styleOf(model, p.styleId);
    const name = p.name === undefined ? copyName(d, from.name) : styleName(d, p.name);
    const lc = d.layerCombinations[from.layerCombinationId];
    const oc = d.overrideCombinations[from.overrideCombinationId];
    const share = p.shareCombinations === true;
    const lcCopy = !share && lc ? { ...lc, id: ctx.newId(), name } : null;
    const ocCopy = !share && oc && !oc.phase ? { ...oc, id: ctx.newId(), name } : null;
    const { source: _s, ...rest } = from;
    const next: Style = {
      ...rest,
      id: ctx.newId(),
      name,
      order: nextOrder(d),
      hidden: false,
      layerCombinationId: lcCopy?.id ?? from.layerCombinationId,
      overrideCombinationId: ocCopy?.id ?? from.overrideCombinationId,
    };
    const display: DisplaySettings = {
      ...d,
      styles: { ...d.styles, [next.id]: next },
      layerCombinations: lcCopy ? { ...d.layerCombinations, [lcCopy.id]: lcCopy } : d.layerCombinations,
      overrideCombinations: ocCopy
        ? { ...d.overrideCombinations, [ocCopy.id]: ocCopy }
        : d.overrideCombinations,
    };
    const created = [next.id, ...(lcCopy ? [lcCopy.id] : []), ...(ocCopy ? [ocCopy.id] : [])];
    return { model: copySetHidden(setDisplay(model, display), from.id, next.id), created };
  },
});

/** Pohledy všeho druhu se stylem `from` přejdou na styl `to` i se svými místními úpravami a na výchozí
 *  kombinaci vrstev nového stylu (jako view.setStyle). */
function reassign(model: Model, from: Id, to: Id): Model {
  const swap = <T extends GraphicView>(rec: Readonly<Record<Id, T>>): Record<Id, T> =>
    Object.fromEntries(
      Object.entries(rec).map(([id, v]) => [
        id,
        v.styleId === from
          ? { ...withoutStyle(v, from, to), layerCombinationId: null }
          : withoutStyle(v, from, to),
      ]),
    );
  return {
    ...model,
    views: swap(model.views),
    views3d: swap(model.views3d),
    sections: swap(model.sections),
    roomElevations: swap(model.roomElevations),
  };
}

/** Kombinace přepisů používá ještě pohled (místní úprava nebo filtr rekonstrukce)? */
function overrideUsedByViews(m: Model, id: Id): boolean {
  const all = [m.views, m.views3d, m.sections, m.roomElevations].flatMap((r) => Object.values(r));
  return all.some((v) => v.phaseFilterId === id || allLocals(v).some((l) => l.overrideCombinationId === id));
}

export const styleDelete = defineCommand<{ styleId: Id; replaceWith: Id; purgeCombinations?: boolean }>({
  name: 'style.delete',
  label: 'Smazat sadu',
  description:
    'Smaže styl; pohledy, 3D pohledy, řezy a pohledy místnosti s tímto stylem přejdou na styl replaceWith ' +
    'i se svými místními úpravami (kolik jich je: dotaz style.summary › usedBy). Poslední sadu smazat nejde. ' +
    'purgeCombinations (výchozí true) smaže i kombinace vrstev a přepisů, které patřily jen tomuto stylu.',
  group: 'Zobrazení',
  params: S.object({ styleId: S.id, replaceWith: S.id, purgeCombinations: { type: 'boolean' } }, [
    'styleId',
    'replaceWith',
  ]),
  run(model, p) {
    const style = styleOf(model, p.styleId);
    if (Object.keys(model.display.styles).length < 2) fail('invalid', 'Poslední sadu smazat nejde');
    styleOf(model, p.replaceWith);
    if (p.replaceWith === style.id) fail('invalid', 'Náhradní sada musí být jiná než mazaná');
    const d = model.display;
    const own = p.purgeCombinations === false ? { layer: false, override: false } : ownCombos(d, style);
    const gone = new Set(own.layer ? [style.layerCombinationId] : []);
    const moved = withSetHidden(dropComboRefs(reassign(model, style.id, p.replaceWith), gone), style.id, []);
    const purgeOverride = own.override && !overrideUsedByViews(moved, style.overrideCombinationId);
    const next = {
      ...d,
      styles: omitIds(d.styles, [style.id]),
      layerCombinations: omitIds(d.layerCombinations, [...gone]),
      overrideCombinations: omitIds(
        d.overrideCombinations,
        purgeOverride ? [style.overrideCombinationId] : [],
      ),
    };
    return { model: setDisplay(moved, { ...next, styles: renumberStyles(next) }) };
  },
});

export const STYLE_MANAGE_COMMANDS = [styleRename, styleDuplicate, styleDelete] as const;
