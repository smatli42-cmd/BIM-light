// Vestavný spotřebič (navrh-editor-skrine 7.2 bod 6, STAV-nabytek-spotrebice): předmět volného nábytku
// druhu `appliance` (IFC IfcElectricAppliance). Údaje spotřebiče nese typ předmětu: zkratka v půdorysu,
// vestavná nika (min a max), druh čela, výrobce, kód a přípojky (jen údaj pro pozdější Elektro a ZTI).
// Kus může stát v přihrádce skříně (`Item.mount` kind slot) – pak jde s ní (host.ts).
import type { Id } from '../ids/index.ts';

/** Čelo spotřebiče: vlastní (trouba), nebo integrované čelo nábytku (myčka, lednice). */
export type ApplianceFront = 'own' | 'integrated';
export const APPLIANCE_FRONTS: readonly ApplianceFront[] = ['own', 'integrated'];
export const APPLIANCE_FRONT_NAMES: Readonly<Record<ApplianceFront, string>> = {
  own: 'vlastní',
  integrated: 'integrované',
};

/** Přípojka: 230 V, 400 V, voda, odpad. */
export type ApplianceConnection = '230V' | '400V' | 'water' | 'drain';
export const APPLIANCE_CONNECTIONS: readonly ApplianceConnection[] = ['230V', '400V', 'water', 'drain'];
export const CONNECTION_NAMES: Readonly<Record<ApplianceConnection, string>> = {
  '230V': '230 V',
  '400V': '400 V',
  water: 'voda',
  drain: 'odpad',
};

/** Rozsah rozměru niky (mm). */
export interface NicheRange {
  readonly min: number;
  readonly max: number;
}

/** Vestavná nika: světlá šířka a výška v rozsahu, hloubka aspoň `depth`. */
export interface ApplianceNiche {
  readonly width: NicheRange;
  readonly height: NicheRange;
  readonly depth: number;
}

/** Údaje spotřebiče v typu předmětu. */
export interface ApplianceSpec {
  /** Zkratka v půdorysu (T, MV…); prázdná = bez textu. */
  readonly label: string;
  /** Vestavná nika; chybí = spotřebič se do přihrádky nevkládá (varná deska, digestoř). */
  readonly niche?: ApplianceNiche;
  readonly front: ApplianceFront;
  readonly maker: string;
  readonly code: string;
  readonly connections: readonly ApplianceConnection[];
}

/** Vazba spotřebiče na přihrádku skříně (cesta jako v cabinet.setSpace). */
export interface ApplianceHost {
  readonly cabinetId: Id;
  /** Cesta k přihrádce – po každém příkazu se dopočítá ze stálého id `space`. */
  readonly path: readonly number[];
  /** Stálé id přihrádky (`CabinetSpace.id`), na které spotřebič drží (SP-1); chybí = jen cesta. */
  readonly space?: string;
}
