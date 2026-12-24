// Knihovna šablon oken a dveří (rozbor část 4): typ v projektu je kopie šablony s odkazem na původ
// (základ 21). Rozměry jsou běžné české (stavební otvor), vše vymyšlené, bez výrobců.
import { EMPTY_PROPS, STRAIGHT, type WindowType } from './types.ts';
import type { Model } from '../model/types.ts';
import { plainTemplateByKey as plainTemplate, type WindowTemplate } from './templates.ts';
import { ROOF_JOINT, roofTemplateByKey } from './roof-templates.ts';
import { defaultHardware } from './hardware.ts';
import { DEFAULT_LINTEL } from './lintel.ts';

export { WINDOW_TEMPLATES, type WindowTemplate } from './templates.ts';
export { ROOF_WINDOW_TEMPLATES } from './roof-templates.ts';

/** Šablona okna, dveří nebo střešního okna podle klíče. */
export const templateByKey = (key: string): WindowTemplate | undefined =>
  plainTemplate(key) ?? roofTemplateByKey(key);

export const WINDOW_LIBRARY_ID = 'bim-light-okna';

const DEFAULT_FRAME = { width: 80, depth: 90, color: '#f2f2f2', materialName: 'plast', sash: 70 };
/** Okno: rám v řezu čtverec 50 × 50 mm, křídlo 50 mm (vzor půdorysných značek uživatele 2026-12-10). */
const WINDOW_FRAME = { ...DEFAULT_FRAME, width: 50, depth: 50, sash: 50 };

/** Nový typ ze šablony (bez id a značky – doplní příkaz). */
export function typeFromTemplate(t: WindowTemplate): Omit<WindowType, 'id' | 'mark'> {
  const isDoor = t.kind === 'door';
  const glazedDoor = isDoor && t.grid.kind === 'panel' && t.grid.op !== 'door' && t.grid.fill !== 'solid';
  return {
    kind: t.kind,
    ifcClass: isDoor ? 'IfcDoorType' : 'IfcWindowType',
    name: t.name,
    library: { libraryId: WINDOW_LIBRARY_ID, itemId: t.key, version: 1 },
    width: t.width,
    height: t.height,
    joint: t.roof ? ROOF_JOINT : isDoor && !glazedDoor && t.frame ? 0 : 10,
    sill: t.sill,
    shape: t.shape ?? { kind: 'rect' },
    frame: { ...(isDoor ? { ...DEFAULT_FRAME, materialName: 'ocel' } : WINDOW_FRAME), ...t.frame },
    grid: t.grid,
    placement: { ref: 'center', offset: 0 },
    reveals: { exterior: STRAIGHT, interior: STRAIGHT },
    sills: {
      inner: { on: t.sill > 0, overhang: 30, thickness: 25 },
      outer: { on: t.sill > 0, overhang: 50 },
    },
    door: { leaf: 40, threshold: t.threshold ?? 0 },
    railing: t.railing ?? 0,
    hardware: defaultHardware(t.kind, t.key),
    props: EMPTY_PROPS,
    lintel: DEFAULT_LINTEL,
    ...(t.roof
      ? {
          roof: t.roof,
          sills: { inner: { on: false, overhang: 0, thickness: 25 }, outer: { on: false, overhang: 0 } },
        }
      : {}),
  };
}

/** Typ projektu, který z nezměněné šablony už vznikl (vložení ze šablony ho použije). */
export const typeOfTemplate = (m: Model, key: string): WindowType | undefined =>
  Object.values(m.windowTypes).find((t) => t.library?.itemId === key && t.name === templateByKey(key)?.name);
