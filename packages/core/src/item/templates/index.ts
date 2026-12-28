// Šablony předmětů etap P1 a P2 (návrh volného nábytku 4.3), dřez (E4e) a spotřebiče (S1)
// a zařizovací předměty (Značky 2D Z3, tvary navrh-3d-tvary T5).
import type { ItemTemplateId } from '../types.ts';
import {
  COFFEE_MACHINE,
  COMPACT_OVEN,
  DISHWASHER,
  FRIDGE,
  MICROWAVE,
  OVEN,
  WARMING_DRAWER,
} from './appliances.ts';
import { ARMCHAIR } from './armchair.ts';
import { HOB, HOOD } from './cooking.ts';
import { BED } from './bed.ts';
import { DRESSER, NIGHTSTAND, TV_STAND } from './casegoods.ts';
import { CHAIR } from './chair.ts';
import { CORNER_SOFA } from './corner-sofa.ts';
import { COFFEE_TABLE, DESK } from './low-tables.ts';
import { SOFA } from './sofa.ts';
import type { ItemTemplate } from './spec.ts';
import { PRINTER, RADIATOR } from './room-equipment.ts';
import { SINK } from './sink.ts';
import { TABLE } from './table.ts';
import { BATHTUB } from './bathtub.ts';
import { BATHTUB_CORNER, BATHTUB_FREE } from './bathtubs-more.ts';
import { BIDET, BIDET_WALL } from './bidets.ts';
import { CUSHION_PANEL } from './cushion-panel.ts';
import { WC, WC_WALL } from './toilets.ts';
import { KITCHEN_SINK } from './kitchen-sink.ts';
import { DRYER, WASHER } from './laundry.ts';
import { SLOP_SINK } from './slop-sink.ts';
import { TOWEL_RADIATOR } from './towel-radiator.ts';
import { WASHBASIN, WASHBASIN_TOP } from './washbasins.ts';
import { WASHBASIN_DOUBLE, WASHBASIN_INSET } from './washbasins-more.ts';
import { SHOWER_SCREEN } from './shower-glass.ts';
import { SHOWER, SHOWER_TRAY } from './showers.ts';
import { TAP_CONCEALED, TAP_DECK, TAP_WALL } from './taps.ts';
import { HANDLE_BAR, HANDLE_EDGE, HANDLE_KNOB } from './handles.ts';
import { CABLE_TRAY, DESK_DRAWER, GROMMET, POWER_BLOCK } from './table-accessories.ts';

export const TEMPLATES: Readonly<Record<ItemTemplateId, ItemTemplate>> = {
  chair: CHAIR,
  armchair: ARMCHAIR,
  sofa: SOFA,
  cornerSofa: CORNER_SOFA,
  table: TABLE,
  coffeeTable: COFFEE_TABLE,
  desk: DESK,
  bed: BED,
  nightstand: NIGHTSTAND,
  dresser: DRESSER,
  tvStand: TV_STAND,
  sink: SINK,
  oven: OVEN,
  microwave: MICROWAVE,
  compactOven: COMPACT_OVEN,
  dishwasher: DISHWASHER,
  fridge: FRIDGE,
  coffeeMachine: COFFEE_MACHINE,
  warmingDrawer: WARMING_DRAWER,
  hob: HOB,
  hood: HOOD,
  radiator: RADIATOR,
  printer: PRINTER,
  grommet: GROMMET,
  powerBlock: POWER_BLOCK,
  deskDrawer: DESK_DRAWER,
  cableTray: CABLE_TRAY,
  handleBar: HANDLE_BAR,
  handleKnob: HANDLE_KNOB,
  handleEdge: HANDLE_EDGE,
  washbasin: WASHBASIN,
  washbasinTop: WASHBASIN_TOP,
  wc: WC,
  wcWall: WC_WALL,
  bathtub: BATHTUB,
  cushionPanel: CUSHION_PANEL,
  shower: SHOWER,
  showerTray: SHOWER_TRAY,
  showerScreen: SHOWER_SCREEN,
  tapWall: TAP_WALL,
  tapConcealed: TAP_CONCEALED,
  tapDeck: TAP_DECK,
  washbasinDouble: WASHBASIN_DOUBLE,
  washbasinInset: WASHBASIN_INSET,
  bidetWall: BIDET_WALL,
  bidet: BIDET,
  bathtubFree: BATHTUB_FREE,
  bathtubCorner: BATHTUB_CORNER,
  kitchenSink: KITCHEN_SINK,
  slopSink: SLOP_SINK,
  washer: WASHER,
  dryer: DRYER,
  towelRadiator: TOWEL_RADIATOR,
};

export const templateOf = (id: ItemTemplateId): ItemTemplate => TEMPLATES[id];
export * from './spec.ts';
