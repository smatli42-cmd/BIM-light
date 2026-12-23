// Čalounění dílce (STAV-calouneni 2): kování druhu `upholstery` s typem ze šablony čalounění. Strana desky, odsazení
// od hran, pole a vlastní míry; plocha se počítá z dílce, takže změna desky čalounění přizpůsobí.
import type { ItemParams } from '../item/types.ts';

export const UPHOLSTERY_SIDES = ['top', 'bottom', 'front', 'back', 'left', 'right'] as const;
export type UpholsterySide = (typeof UPHOLSTERY_SIDES)[number];
export const UPHOLSTERY_SIDE_NAMES: Readonly<Record<UpholsterySide, string>> = {
  top: 'nahoře',
  bottom: 'dole',
  front: 'vpředu',
  back: 'vzadu',
  left: 'vlevo',
  right: 'vpravo',
};

/** Odsazení od hran plochy při pohledu na ni zvenku; vodorovná deska: nahoru = dozadu. */
export const INSET_EDGES = ['left', 'right', 'bottom', 'top'] as const;
export type InsetEdge = (typeof INSET_EDGES)[number];
export type UpholsteryInset = Readonly<Partial<Record<InsetEdge, number>>>;

/** Výchozí spára mezi poli (mm; odhad – STAV-calouneni 1). */
export const FIELD_GAP = 5;

/** Pole čalounění v `CabinetFitting`; chybějící = výchozí. */
export interface UpholsteryFields {
  /** Strana desky; chybí = sedák nahoře, svislá deska vpředu, bok dovnitř kusu. */
  readonly side?: UpholsterySide;
  readonly inset?: UpholsteryInset;
  /** Polí vedle sebe a nad sebou (výchozí 1) a spára mezi nimi. */
  readonly cols?: number;
  readonly rows?: number;
  readonly gap?: number;
  /** Tloušťka pěny (míra `takes.depth` šablony); chybí = podle typu. */
  readonly thickness?: number;
  /** Další míry vzoru jen pro tento kus (rozteč, prošití, zaoblení…); chybí = podle typu. */
  readonly params?: ItemParams;
}
