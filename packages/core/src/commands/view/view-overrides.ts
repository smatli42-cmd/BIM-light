// Úpravy uloženého pohledu oproti stylu (návrh šablon a pohledů 3.3, 3.4, 6): vrátit vybrané, přenést na jiné
// pohledy, pravidla jen pro pohled, uložit do stylu, zámek „přesně podle stylu“. Prvky modelu se nemění.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putView, setDisplay } from '../../model/update.ts';
import { unlocked, withoutLocal } from '../../view/by-style.ts';
import { viewDiff } from '../../view/diff.ts';
import { copyEntries, entriesToStyle, pickEntries, removeEntries } from '../../view/overrides.ts';
import type { View, ViewLocalOverrides } from '../../view/types.ts';
import { editableViewOf, viewOf } from '../lookup.ts';
import { putSection } from '../section/section.ts';
import { putView3d } from '../view-3d/view-3d.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const IDS: JsonSchema = {
  type: 'array',
  items: { type: 'string' },
  description:
    'id úprav z dotazu view.diff („layer:<id>“, „item:<klíč>“, „rule:<id>“, „detail:detail“…); chybí = všechny',
};

function picks(model: Model, view: View, ids?: string[]) {
  const out = pickEntries(model.display, view, ids);
  return typeof out === 'string' ? fail('invalid', `Neznámá úprava pohledu ${out} (seznam: view.diff)`) : out;
}

export const viewResetOverrides = defineCommand<{ viewId: Id; ids: string[] }>({
  name: 'view.resetOverrides',
  label: 'Vrátit úpravu k stylu',
  description:
    'Vrátí vybrané úpravy pohledu k stylu (↺ u řádku výčtu „upraveno oproti stylu“); ostatní úpravy zůstanou. ' +
    'Všechny najednou: view.resetToStyle.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id, ids: IDS }, ['viewId', 'ids']),
  run(model, p) {
    const v = viewOf(model, p.viewId);
    return { model: putView(model, removeEntries(v, picks(model, v, p.ids))) };
  },
});

export const viewCopyOverrides = defineCommand<{ fromViewId: Id; toViewIds: Id[]; ids?: string[] }>({
  name: 'view.copyOverrides',
  label: 'Přenést úpravy na pohledy',
  description:
    'Zkopíruje vybrané úpravy pohledu (vrstvy, položky, pravidla pohledu, podrobnost…) na jiné pohledy ' +
    '(kapátko); stejná úprava v cíli se přepíše, ostatní úpravy cíle zůstanou. Zamčený cíl odmítne.',
  group: 'Zobrazení',
  params: S.object({ fromViewId: S.id, toViewIds: { type: 'array', items: S.id, minItems: 1 }, ids: IDS }, [
    'fromViewId',
    'toViewIds',
  ]),
  run(model, p) {
    const from = viewOf(model, p.fromViewId);
    const sel = picks(model, from, p.ids);
    let m = model;
    for (const id of p.toViewIds) {
      if (id === from.id) continue;
      m = putView(m, copyEntries(m.display, from, editableViewOf(m, id), sel));
    }
    return { model: m };
  },
});

/** Pohled s pravidly `ruleIds`; bez pravidel pole v úpravách nezůstane. */
function withRules<T extends { readonly local: ViewLocalOverrides }>(v: T, ruleIds: readonly Id[]): T {
  const { ruleIds: _old, ...local } = v.local;
  return { ...v, local: ruleIds.length ? { ...local, ruleIds } : local };
}

export const viewSetRules = defineCommand<{ viewId: Id; ruleIds: Id[] }>({
  name: 'view.setRules',
  label: 'Pravidla pohledu',
  description:
    'Nastaví pravidla grafiky jen pro tento pohled (seřazený seznam id pravidel, první má přednost; prázdný = ' +
    'žádná). Platí v patře pravidel před kombinací přepisů stylu, filtr rekonstrukce má dál přednost. Nové ' +
    'pravidlo: rule.create, smazání: rule.delete. viewId může být i řez, pohled na fasádu nebo 3D pohled.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id, ruleIds: { type: 'array', items: S.id } }, ['viewId', 'ruleIds']),
  run(model, p) {
    for (const id of p.ruleIds) if (!model.display.rules[id]) fail('not-found', `Pravidlo ${id} neexistuje`);
    const ruleIds = [...new Set(p.ruleIds)];
    const sec = model.sections[p.viewId];
    if (sec) return { model: putSection(model, withRules(sec, ruleIds)) };
    const v3 = model.views3d[p.viewId];
    if (v3) return { model: putView3d(model, withRules(v3, ruleIds)) };
    return { model: putView(model, withRules(editableViewOf(model, p.viewId), ruleIds)) };
  },
});

/** Přesune vybrané úpravy pohledu do stylu a z pohledu je odebere. */
function toStyle(model: Model, v: View, ids?: string[]): Model {
  const r = entriesToStyle(model.display, v, picks(model, v, ids));
  return putView(setDisplay(model, r.display), r.view);
}

export const styleApplyViewOverrides = defineCommand<{ viewId: Id; ids?: string[] }>({
  name: 'style.applyViewOverrides',
  label: 'Uložit úpravy do stylu',
  description:
    'Přenese vybrané úpravy pohledu do jeho stylu (změní se všechny pohledy stylu) a z pohledu je odebere. ' +
    'Vrstvy a pravidla jdou do kombinace vrstev a přepisů stylu. Kolik pohledů se změní: view.list.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id, ids: IDS }, ['viewId']),
  run: (model, p) => ({ model: toStyle(model, viewOf(model, p.viewId), p.ids) }),
});

export const viewSetLock = defineCommand<{ viewId: Id; locked: boolean; onConflict?: 'reset' | 'toStyle' }>({
  name: 'view.setLock',
  label: 'Zamknout pohled na styl',
  description:
    'Zámek „přesně podle stylu“: zamčený pohled nepřijme místní úpravu vzhledu (skrytí prvků ano). Má-li ' +
    'pohled úpravy, je třeba onConflict: reset = vrátit k stylu, toStyle = uložit je do stylu. Odemčení vrátí ' +
    'úpravy odložené u stylu, na který se zamčený pohled přepnul.',
  group: 'Zobrazení',
  params: S.object(
    {
      viewId: S.id,
      locked: { type: 'boolean' },
      onConflict: S.enumOf(['reset', 'toStyle'], 'co s úpravami pohledu'),
    },
    ['viewId', 'locked'],
  ),
  run(model, p) {
    const v = viewOf(model, p.viewId);
    if (!p.locked) return { model: putView(model, unlocked({ ...v, locked: false })) };
    if (!v.saved) fail('invalid', 'Zamknout jde jen uložený pohled, ne pracovní okno podlaží');
    const n = viewDiff(model.display, v).length;
    if (n && !p.onConflict)
      fail(
        'invalid',
        `Pohled má ${n} úprav oproti stylu – vraťte je (reset), nebo uložte do stylu (toStyle)`,
      );
    const m = n && p.onConflict === 'toStyle' ? toStyle(model, v) : model;
    if (p.onConflict === 'toStyle' && viewDiff(m.display, viewOf(m, v.id)).some((e) => e.part === 'layer'))
      fail(
        'invalid',
        'Pohled má vlastní kombinaci vrstev a úpravy vrstev do ní – nejdřív je uložte do ní (Přepsat kombinaci ' +
          'vrstev), nebo je vraťte',
      );
    // Zamčený pohled sleduje styl přesně: i úpravy shodné se stylem (dnes bez účinku) se zahodí.
    return { model: putView(m, { ...withoutLocal(viewOf(m, v.id)), phaseFilterId: null, locked: true }) };
  },
});

export const VIEW_OVERRIDE_COMMANDS = [
  viewResetOverrides,
  viewCopyOverrides,
  viewSetRules,
  styleApplyViewOverrides,
  viewSetLock,
] as const;
