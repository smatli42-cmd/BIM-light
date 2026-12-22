// Typy popisek v balíčku zobrazení (navrh-editor-popisek, P4): párují se podle druhu prvku a názvu. „Nahradit“
// zachová id projektu (popisky dál fungují) a převezme i výchozí typy, „ponechat obě“ přidá jiný typ jako
// „(2)“; stejný typ se nezdvojí.
import { sameContent } from '../clipboard/remap.ts';
import type { Id, IdGenerator } from '../ids/index.ts';
import { labelTypesOf } from '../label/registry.ts';
import { spotTarget, type LabelSpot, type LabelType } from '../label/types.ts';
import { uniqueName } from '../model/unique-name.ts';
import type { DisplayPackage } from './package.ts';
import type { DisplaySettings } from './types.ts';

type Labels = Pick<DisplaySettings, 'labelTypes' | 'labelDefaults'>;

export function mergeLabelTypes(
  current: DisplaySettings,
  incoming: DisplayPackage,
  mode: 'replace' | 'keep-both',
  newId: IdGenerator,
): Labels {
  const types: Record<Id, LabelType> = { ...labelTypesOf(current) };
  const ids = new Map<Id, Id>();
  let changed = false;
  for (const t of Object.values(incoming.labelTypes ?? {})) {
    const peers = Object.values(types).filter((x) => x.target === t.target);
    const pair = peers.find((x) => x.name === t.name);
    const same = pair && sameContent({ ...t, id: pair.id }, pair);
    const id = pair && (same || mode === 'replace') ? pair.id : types[t.id] ? newId() : t.id;
    ids.set(t.id, id);
    if (same) continue;
    const name =
      pair && mode === 'keep-both'
        ? uniqueName(
            peers.map((x) => x.name),
            t.name,
          )
        : t.name;
    types[id] = { ...t, id, name };
    changed = true;
  }
  const defaults = Object.entries(incoming.labelDefaults ?? {}).flatMap(([spot, from]) => {
    const id = ids.get(from) ?? from;
    return types[id]?.target === spotTarget(spot as LabelSpot) ? [[spot, id] as const] : [];
  });
  return {
    ...(changed && { labelTypes: types }),
    ...(mode === 'replace' &&
      defaults.length > 0 && {
        labelDefaults: { ...current.labelDefaults, ...Object.fromEntries(defaults) },
      }),
  };
}
