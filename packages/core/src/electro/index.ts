// Veřejné rozhraní elektra pro aplikaci (E2a). Tento soubor jen exportuje.
export { electroPlaceAt, ELECTRO_WALL_REACH, ELECTRO_ROOM_REACH, type ElectroPlacement } from './place-at.ts';
export { offeredElectroTypes, withElectroType } from './later-types.ts';
export { electroSymbolSize } from './look.ts';
export { electroAt, electroOutline, electroSymbolDisc } from './pick.ts';
export { electroFrame, symbolFrame, electroHeight, boardOf, lengthOf, type ElectroFrame } from './place.ts';
export { ELECTRO_FAMILIES, type ElectroElement, type ElectroFamily, type ElectroType } from './types.ts';
