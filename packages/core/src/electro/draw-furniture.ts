// Přístroje v nábytku v půdorysu (navrh-jednotny-predmet J4 3): předmět s elektro typem dostane ČSN značku
// svého elektro typu jako volný elektro prvek ve středu kusu s výškou horního líce – stejná kresba, barva
// skupiny i popisek výšky jako zásuvka na stěně. Model se nemění (žádný ElectroElement nevzniká).
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { itemShape } from '../item/frame.ts';
import { itemDeviceHeight, itemElectroTypeId } from './legend-rows.ts';
import type { ElectroElement } from './types.ts';

function virtualDevice(m: Model, it: Item, typeId: string): ElectroElement {
  const a = (it.rotation * Math.PI) / 180;
  const half = (itemShape(m, it)?.depth ?? 0) / 2;
  const point = { x: it.point.x + Math.sin(a) * half, y: it.point.y - Math.cos(a) * half };
  return {
    id: it.id,
    ifcClass: 'IfcOutlet',
    category: 'electrical',
    discipline: it.discipline,
    status: it.status,
    variant: it.variant,
    storeyId: it.storeyId,
    typeId,
    host: { kind: 'free', point, angle: it.rotation },
    height: Math.round(itemDeviceHeight(m, it)),
    mark: '',
  };
}

/** Přístroje v nábytku podlaží jako dočasné elektro prvky jen pro kresbu (hlavní varianta). */
export function furnitureDevices(m: Model, storeyId: string): ElectroElement[] {
  return Object.values(m.items ?? {}).flatMap((it) => {
    if (it.storeyId !== storeyId || it.variant.kind !== 'main') return [];
    const t = itemElectroTypeId(m, it);
    return t ? [virtualDevice(m, it, t)] : [];
  });
}
