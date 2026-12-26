// Kontext polí levého panelu nábytku: skříň, vybraná přihrádka a šířka obrázků (rozšiřuje ho cabinet-menu/ctx.ts).
import type { Cabinet } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

export interface PanelCtx {
  readonly s: Session;
  readonly c: Cabinet;
  /** Pořadí vybrané přihrádky v leavesOf(c). */
  readonly sel: number;
  readonly pick: (i: number) => void;
  /** Široký panel (seznam vlevo, skupina vpravo) a šířka obrázku v bodech (12 = 1 rem). */
  readonly wide: boolean;
  readonly w: number;
}
