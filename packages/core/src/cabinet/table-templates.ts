// Šablony stolů v nabídce Nábytek › Stoly (atyp A4): parametry pro cabinet.createTable. Rozměry podle
// běžné praxe (Rozhodl Code A4): pracovní stůl 1 600 × 800 × 750 s rámem z jeklu 40 × 40, jídelní stůl
// 1 800 × 900 se 4 nohami, kulatý ø 1 200 s centrální nohou, konferenční 1 200 × 600 × 450.
import type { TableBase, TableShape } from './table.ts';

export interface TableTemplate {
  readonly key: string;
  readonly name: string;
  readonly category: string;
  readonly shape: TableShape;
  readonly base: TableBase;
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  /** Šablona profilu podnože (profile/templates.ts). */
  readonly template: string;
}

export const TABLE_CATEGORIES = [
  { key: 'office', name: 'Kancelářské' },
  { key: 'dining', name: 'Jídelní' },
  { key: 'coffee', name: 'Konferenční' },
];

export const TABLE_TEMPLATES: readonly TableTemplate[] = [
  {
    key: 'table-office',
    name: 'Pracovní stůl, rám z jeklu',
    category: 'office',
    ...{ shape: 'rect', base: 'frame', width: 1600, depth: 800, height: 750, template: 'rhs-40x40' },
  },
  {
    key: 'table-dining',
    name: 'Jídelní stůl, 4 nohy',
    category: 'dining',
    ...{ shape: 'rect', base: 'legs', width: 1800, depth: 900, height: 750, template: 'rhs-60x30' },
  },
  {
    key: 'table-round',
    name: 'Kulatý stůl, centrální noha',
    category: 'dining',
    ...{ shape: 'round', base: 'pedestal', width: 1200, depth: 1200, height: 750, template: 'tube-80x3' },
  },
  {
    key: 'table-coffee',
    name: 'Konferenční stolek',
    category: 'coffee',
    ...{ shape: 'rect', base: 'legs', width: 1200, depth: 600, height: 450, template: 'rhs-40x40' },
  },
];

export const tableTemplate = (key: string) => TABLE_TEMPLATES.find((t) => t.key === key);
