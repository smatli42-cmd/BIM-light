// Ochrany a omezení v místě stavby (navrh-situace 6.8, etapa S4): co se zjišťuje a co se o tom ukládá. Zdroj, licenci a
// spolehlivost druhu neukládáme, jsou v tabulce `kinds.ts`.
import type { JtskPoint } from '../../terrain/types.ts';

/** Druhy řádků v pořadí seznamu. */
export const LIMIT_KINDS = [
  'zone',
  'protection',
  'monument',
  'archaeology',
  'radon',
  'boreholes',
  'tree',
  'flood',
  'water',
  'nature',
  'ground',
  'soil',
  'plan',
] as const;
export type LimitKind = (typeof LIMIT_KINDS)[number];

/** yes = omezení tu je, no = není, info = údaj bez ano a ne (radon, vrty), unknown = nezjištěno. */
export const LIMIT_STATES = ['yes', 'no', 'info', 'unknown'] as const;
export type LimitState = (typeof LIMIT_STATES)[number];

export interface LimitRow {
  readonly kind: LimitKind;
  readonly state: LimitState;
  /** Údaj slovy: „Vinohrady, Žižkov, Vršovice“, „mimo“. */
  readonly text: string;
  /** Den, ke kterému údaj platí (RRRR-MM-DD). */
  readonly checked: string;
  /** service = odpověď veřejné služby, other = zapsal uživatel nebo AI. */
  readonly origin: 'service' | 'other';
  /** Zdroj ručně zapsaného údaje. */
  readonly source?: string;
}

/** Místo, na které se seznam ptal. */
export interface LimitPlace {
  /** „pozemek 2281/99, k. ú. Vinohrady“ */
  readonly label: string;
  /** Střed místa. */
  readonly at: JtskPoint;
}

/** Seznam ochran; druh, který v `rows` chybí, je nezjištěný. */
export interface SiteLimits {
  readonly place: LimitPlace;
  readonly rows: readonly LimitRow[];
}
