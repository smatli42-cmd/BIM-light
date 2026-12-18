// Uložení předmětu (navrh-jednotny-predmet 3.2, etapa J1): volně, na ploše hostitele (pracovní deska, deska
// stolu, vodorovný dílec skříně – horní nebo spodní líc), nebo v přihrádce skříně (dnešní spotřebič S2).
// Hostitel je uložený u kusu a nikdy se nehledá podle bodu po příkazu (Rozhodl Code 4).
import type { ApplianceHost } from '../appliance/types.ts';
import type { Id } from '../ids/index.ts';

/**
 * Hostitel plochy: pracovní deska, nebo dílec skříně / stolu [skříň, dílec]. U desky `cabinet` = její skříňka,
 * na které kus leží – soustava plochy jde s ní (posun jiné skříňky pod deskou kus nechá na místě).
 */
export type FaceHost =
  { readonly worktop: Id; readonly cabinet?: Id } | { readonly board: readonly [Id, string] };

/**
 * Líc plochy: horní (kus stojí na ní), spodní (kus visí pod ní), svislý vnější líc dílce skříně (J6 – kus
 * zády k dílci, item/side-face.ts).
 */
export type MountSide = 'top' | 'bottom' | 'side';
export const MOUNT_SIDES: readonly MountSide[] = ['top', 'bottom', 'side'];

/** Kus na ploše: střed kusu (u, v) v soustavě plochy a natočení v ploše (°). */
export interface FaceMount {
  readonly kind: 'face';
  readonly host: FaceHost;
  readonly side: MountSide;
  readonly u: number;
  readonly v: number;
  readonly angle: number;
}

/** Kus v přihrádce skříně (cesta a stálé id přihrádky jako v S2). */
export type SlotMount = { readonly kind: 'slot' } & ApplianceHost;

export type ItemMount = FaceMount | SlotMount;

/** Hostitel v přihrádce, když kus v přihrádce je. */
export const slotOf = (it: { readonly mount?: ItemMount }): SlotMount | undefined =>
  it.mount?.kind === 'slot' ? it.mount : undefined;

/** Uložení na ploše, když kus na ploše je. */
export const faceOf = (it: { readonly mount?: ItemMount }): FaceMount | undefined =>
  it.mount?.kind === 'face' ? it.mount : undefined;

/** Id skříně nebo desky, na které kus závisí (pro celistvost a kopírování). */
export const faceHostIds = (h: FaceHost): { worktop?: Id; cabinet?: Id } =>
  'worktop' in h ? { worktop: h.worktop } : { cabinet: h.board[0] };
