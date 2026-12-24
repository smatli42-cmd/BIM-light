// Tvar dílu „lem a šev“ (STAV-tvary-3d L): čára po povrchu jiného dílu. S průměrem je to šňůra lemu (kedr) napůl
// zapuštěná do povrchu, bez něj jen čára prošití.
import type { Formula, PartAxis, PathPoint } from './custom-types.ts';

export interface TrimShape {
  readonly kind: 'trim';
  /** Díl, po kterém čára vede. */
  readonly on: string;
  /** Body od počátku dílu: čára mezi nimi vede po povrchu; u `follow` a `plane` určí, kudy a odkud kam. */
  readonly path?: readonly PathPoint[];
  /** Plynulá křivka body `path`. */
  readonly curve?: boolean;
  /** Po vyznačené hraně dílu. */
  readonly follow?: 'edge';
  /** Průsečík povrchu s rovinou kolmou k ose. */
  readonly plane?: { readonly axis: PartAxis; readonly at: Formula };
  readonly closed?: boolean;
  /** Průměr šňůry; chybí = šev. */
  readonly d?: Formula;
}

/** Popis tvaru pro AI (itemTemplate.language). */
export const TRIM_HELP =
  '{ kind: "trim", on, path [{ x, y, z }…] | follow: "edge" | plane { axis, at }, curve, closed, d } – čára po povrchu ' +
  'dílu on (i sloučeného): s průměrem d je to lem (kedr, běžně 5–8 mm), šňůra napůl zapuštěná do povrchu s materiálem ' +
  'role dílu; bez d je to šev, jen nakreslená čára (těleso nemá, role na něj nemá vliv). path = body u povrchu od počátku ' +
  'dílu, přitáhnou se k němu a spojí po něm (curve true = plynule, closed true = dokola). plane = průsečík povrchu ' +
  's rovinou axis = at: bez path celý dokola, jeden bod path vybere nejbližší smyčku, dva a víc bodů její část mezi ' +
  'nimi (dva = kratší cestou). follow "edge" = po vyznačené hraně dílu: jeden bod path = celá hrana, která jím prochází, ' +
  'víc bodů = po hranách od bodu k bodu. Rozměry dílu se nezadávají a lem nezvětší rozměry předmětu. V hrubé ' +
  'podrobnosti se nekreslí, ve střední je lem jedna čára, v jemné obrys šňůry';
