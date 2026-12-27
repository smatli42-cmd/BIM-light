// Složka v Obsah › Pohledy (navrh-obsah, etapa OB3): objekt projektu, který drží své pohledy a jejich pořadí (vztah
// jako objekt, základ 1–3; IfcGroup). Pohled je nejvýš v jedné složce; druhy se ve složce smí míchat.
import type { Id } from '../ids/index.ts';

/** Druhy, které patří mezi Pohledy a jdou dát do složky. */
export const FOLDER_VIEW_KINDS = ['view', 'section', 'roomElevation', 'view3d'] as const;
export type FolderViewKind = (typeof FOLDER_VIEW_KINDS)[number];

export interface ViewRef {
  readonly kind: FolderViewKind;
  readonly id: Id;
}

export interface ViewFolder {
  readonly id: Id;
  readonly name: string;
  /** Pořadí mezi složkami. */
  readonly order: number;
  /** Pohledy v pořadí, v jakém jsou ve složce. */
  readonly items: readonly ViewRef[];
}
