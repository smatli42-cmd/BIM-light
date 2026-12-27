// Úkon „klik rovnou na desku“ (docs/maketa-menu-nabytku.md 3.5 a 3.6, etapa 3): co má klik na desku udělat a co ukáže
// náhled. Jen data; plán počítá plan.ts a klik spustí přesně jeho příkaz.
import type { AccessoryKind } from '../cabinet/accessory-box.ts';
import type { FittingKind } from '../cabinet/fittings.ts';
import type { UpholsteryInset } from '../cabinet/upholstery-types.ts';
import type { GraphicInput } from '../commands/cabinet/graphic-fields.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { FaceGuide } from '../item/face-snap.ts';
import type { FaceSpot } from '../item/face-spot.ts';

/** Čalounění celé desky: vzor, pěna, odsazení a potah. */
export interface SoftJob {
  readonly kind: 'soft';
  readonly template: string;
  readonly thickness?: number;
  readonly inset?: UpholsteryInset;
  readonly materials?: Readonly<Record<string, Id>>;
}
/** Kování: háčky a lišta na místo kliknutí, konzole, trny, LED pásek, kolečka a nožky na celou desku. */
export interface FittingJob {
  readonly kind: 'fitting';
  readonly fitting: Exclude<FittingKind, 'upholstery' | 'mirrorClip' | 'base' | 'graphic'>;
  /** Vlastní tvar konzole: id šablony nebo klíč vzoru. */
  readonly template?: string;
  readonly count?: number;
  readonly spacing?: number;
  readonly length?: number;
  /** Přesouvané kování (id); chybí = nové. */
  readonly moving?: string;
  /** LED pásek po celé délce desky; chybí = jen v přihrádce pod kurzorem. */
  readonly whole?: boolean;
}
export interface AccessoryJob {
  readonly kind: 'accessory';
  readonly accessory: AccessoryKind;
  readonly width?: number;
  readonly height?: number;
  readonly depth?: number;
}
/** Trojúhelníková podpěra pod vodorovnou desku, pravý úhel vzadu nahoře. */
export interface SupportJob {
  readonly kind: 'support';
  readonly depth: number;
  readonly height: number;
}
export interface CutoutJob {
  readonly kind: 'cutout';
  readonly shape: 'rect' | 'circle';
  readonly width: number;
  readonly depth: number;
  readonly radius: number;
}
/** Grafika na dílci: piktogram, text nebo logo; `graphic` = pole příkazu cabinet.addGraphic bez místa. */
export interface GraphicJob {
  readonly kind: 'graphic';
  readonly graphic: GraphicInput;
  /** Přesouvaná grafika (id); chybí = nová. */
  readonly moving?: string;
}
export type BoardJob = SoftJob | FittingJob | AccessoryJob | SupportJob | CutoutJob | GraphicJob;

/** Vzdálenost od hrany plochy: zleva a shora, body v soustavě plochy (u, v). */
export interface JobSpan {
  readonly key: 'left' | 'top';
  readonly a: Vec2;
  readonly b: Vec2;
  readonly mm: number;
}

export interface JobPlan {
  readonly spot: Pick<FaceSpot, 'host' | 'side'>;
  readonly boardId: string;
  /** Příkaz, který klik spustí. */
  readonly command: { readonly name: string; readonly params: Readonly<Record<string, unknown>> };
  /** Tělesa náhledu v soustavě projektu, každé je konvexní (stačí obal bodů). */
  readonly solids: readonly (readonly Vec3[])[];
  /** Pole čalounění: přední čtyřúhelník od levého spodního rohu proti směru hodin, pro kresbu prošití. */
  readonly fields: readonly (readonly [Vec3, Vec3, Vec3, Vec3])[];
  /** Obrys kresby grafiky na desce. */
  readonly lines: readonly (readonly Vec3[])[];
  readonly spans: readonly JobSpan[];
  readonly guides: readonly FaceGuide[];
  readonly label: string | null;
  readonly count: number;
  /** Proč to sem nejde; klik jen řekne důvod. */
  readonly problem: string | null;
}

export interface JobAim {
  /** Dosah přichycení v mm; 0 = přesně místo kurzoru. */
  readonly tol: number;
  readonly pick?: number;
  /** Psaná vzdálenost od levé a horní hrany plochy. */
  readonly left?: number | null;
  readonly top?: number | null;
}
