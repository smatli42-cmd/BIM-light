// Údaje razítka místnosti: seznam, české popisy a výchozí obsah (volba `fields` položky kresby `room.stamp`).
export const ROOM_STAMP_FIELDS = [
  'number',
  'name',
  'area',
  'livingArea',
  'utilityArea',
  'perimeter',
  'height',
  'volume',
  'floorLevel',
  'storey',
  'category',
  'status',
  'floorFinish',
  'wallFinish',
  'ceilingFinish',
  'occupants',
  'temperature',
  'note',
  'lowArea',
] as const;
export type RoomStampField = (typeof ROOM_STAMP_FIELDS)[number];

/** Popisy údajů razítka (info box, AI). */
export const ROOM_STAMP_LABELS: Readonly<Record<RoomStampField, string>> = {
  number: 'Číslo',
  name: 'Název',
  area: 'Podlahová plocha (ČSN 73 4301)',
  livingArea: 'Plocha obytná',
  utilityArea: 'Plocha užitková',
  perimeter: 'Obvod',
  height: 'Světlá výška',
  volume: 'Objem',
  floorLevel: 'Výška podlahy (±0,000)',
  storey: 'Podlaží',
  category: 'Kategorie (funkce)',
  status: 'Stav',
  floorFinish: 'Podlaha (povrch)',
  wallFinish: 'Stěny (povrch)',
  ceilingFinish: 'Strop (povrch)',
  occupants: 'Počet osob',
  temperature: 'Výpočtová teplota',
  note: 'Poznámka',
  lowArea: 'Plocha pod 1,30 m (podkroví, nezapočítaná)',
};

/** Výchozí razítko: číslo, název, plocha. */
export const DEFAULT_ROOM_STAMP: readonly RoomStampField[] = ['number', 'name', 'area'];
