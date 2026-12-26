// Uložení předmětu (navrh-jednotny-predmet 3.2, etapa J1; STAV-nabytek-atyp / panel): volně, na ploše hostitele
// (pracovní deska, kterýkoli dílec skříně nebo stolu z obou stran, líc stěny místnosti), mezi dvěma kusy nábytku,
// nebo v přihrádce skříně (dnešní spotřebič S2).
// Hostitel je uložený u kusu a nikdy se nehledá podle bodu po příkazu (Rozhodl Code 4).
import type { ApplianceHost } from '../appliance/types.ts';
import type { Id } from '../ids/index.ts';
import type { WallFace } from '../wall/types.ts';

/** Líc stěny: referenční strana, nebo protější. */
export type WallSideFace = Exclude<WallFace, 'axis'>;

/**
 * Hostitel plochy: pracovní deska, dílec skříně / stolu [skříň, dílec], stěna za kusem nábytku (`behind` = kus, panel
 * jde s ním), nebo líc stěny bez vazby na nábytek. U desky `cabinet` = její skříňka, na které kus leží – soustava plochy
 * jde s ní (posun jiné skříňky pod deskou kus nechá na místě).
 */
export type FaceHost =
  | { readonly worktop: Id; readonly cabinet?: Id }
  | { readonly board: readonly [Id, string] }
  | { readonly behind: Id }
  | { readonly wall: Id; readonly face: WallSideFace };

/**
 * Strana hostitele: horní (kus stojí na ní), spodní (kus visí pod ní), svislá strana dílce v soustavě skříně
 * (levá, pravá, přední, zadní – kus zády k dílci); líc stěny má vždy `front`.
 */
export const MOUNT_SIDES = ['top', 'bottom', 'left', 'right', 'front', 'back'] as const;
export type MountSide = (typeof MOUNT_SIDES)[number];

/** Svislá plocha (dílec na výšku, stěna). */
export const isUpright = (side: MountSide): boolean => side !== 'top' && side !== 'bottom';

/** Kus na ploše: střed kusu (u, v) v soustavě plochy a natočení v ploše (°, při pohledu na plochu proti směru hodin). */
export interface FaceMount {
  readonly kind: 'face';
  readonly host: FaceHost;
  readonly side: MountSide;
  readonly u: number;
  readonly v: number;
  readonly angle: number;
}

export const BETWEEN_POSES = ['seat', 'back'] as const;
/** Sedák (leží), nebo opěrák (stojí). */
export type BetweenPose = (typeof BETWEEN_POSES)[number];
export const BETWEEN_FITS = ['width', 'both', 'none'] as const;
/** Co kus převezme z mezery: šířku, šířku i druhý rozměr, nebo nic. */
export type BetweenFit = (typeof BETWEEN_FITS)[number];

/** Kus mezi dvěma kusy nábytku: drží na jejich bocích, míra jde z mezery mezi nimi. */
export interface BetweenMount {
  readonly kind: 'between';
  /** Skříně po stranách; null = smazaná (panel drží poslední míru a kontrola ho hlásí). */
  readonly cabinets: readonly [Id | null, Id | null];
  readonly pose: BetweenPose;
  /** Sedák: výška sedu (horní líc), opěrák: spodní hrana; nad podlahou podlaží (mm). */
  readonly level: number;
  /** Sedák: odsazení od předních hran korpusů, opěrák: od zadních (mm). */
  readonly offset: number;
  readonly fit: BetweenFit;
}

/**
 * Poloha tvaru, když kus nestojí tak, jak ho nakreslila šablona: leží lícem nahoru, visí lícem dolů, nebo stojí
 * otočený o `deg` (v soustavě kusu, od osy x k ose z).
 */
export type ItemPose = { readonly kind: 'lie' | 'hang' } | { readonly kind: 'spin'; readonly deg: number };

/** Kus v přihrádce skříně (cesta a stálé id přihrádky jako v S2). */
export type SlotMount = { readonly kind: 'slot' } & ApplianceHost;

export type ItemMount = FaceMount | BetweenMount | SlotMount;

type Mounted = { readonly mount?: ItemMount };

/** Hostitel v přihrádce, když kus v přihrádce je. */
export const slotOf = (it: Mounted): SlotMount | undefined =>
  it.mount?.kind === 'slot' ? it.mount : undefined;

/** Uložení na ploše, když kus na ploše je. */
export const faceOf = (it: Mounted): FaceMount | undefined =>
  it.mount?.kind === 'face' ? it.mount : undefined;

/** Uložení mezi dvěma kusy nábytku, když ho kus má. */
export const betweenOf = (it: Mounted): BetweenMount | undefined =>
  it.mount?.kind === 'between' ? it.mount : undefined;

/** Id skříně, desky nebo stěny, na které kus závisí (pro celistvost a kopírování). */
export const faceHostIds = (h: FaceHost): { worktop?: Id; cabinet?: Id; wall?: Id } =>
  'worktop' in h
    ? { worktop: h.worktop }
    : 'wall' in h
      ? { wall: h.wall }
      : { cabinet: 'behind' in h ? h.behind : h.board[0] };

/** Klíč plochy hostitele (deska, dílec, líc stěny). */
export const hostKey = (h: FaceHost): string =>
  'worktop' in h
    ? `w:${h.worktop}`
    : 'wall' in h
      ? `s:${h.wall}:${h.face}`
      : 'behind' in h
        ? `z:${h.behind}`
        : `b:${h.board[0]}:${h.board[1]}`;
