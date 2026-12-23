// Myš v okně výkresu obkladu (prvky stavby 9): počátek spárořezu obslouží `OriginInput` (tažení úchytu
// s přichycením, „Posunout počátek“ = klik na bod), hranice a pásy zón povrchů `ZoneInput` (výška obkladu,
// výběr, štětec). Prostřední tlačítko nebo tah mimo úchyt a hranici posune výkres, klik bez tahu vybere
// zónu. Výřezy (pohled za nadpis / kóty, legenda, půdorys) táhne `ViewportInput` (PR1210-2). Dělení ploch (Dělit, Plocha, tažení čáry, výběr dílů) obslouží `RegionInput` (návrh dělení ploch).
// Stavový řádek dostane nápovědu podle toho, co je pod kurzorem.
import type { Model, Vec2 } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import type { Session } from '../../session/session.ts';
import { OriginInput } from './origin-input.ts';
import { RegionInput } from './region-input.ts';
import { ViewportInput } from './viewport-input.ts';
import { ZoneInput } from './zone-input.ts';

const DRAG_PX = 3;
const IDLE_HINT =
  'Výkres obkladu: táhni úchyt počátku spárořezu (modrý kroužek) nebo hranici zóny; klik do pásu vybere ' +
  'zónu, typ z lišty dole = štětec; Dělit / Plocha rozdělí stěnu na díly. Kolečko přiblíží, tah posune výkres.';

export class ElevationInput {
  private pan: Vec2 | null = null;
  /** Stisk do pásu zóny: bez tahu = klik (výběr / štětec), s tahem posun výkresu. */
  private click: { at: Vec2; ctrl: boolean } | null = null;
  readonly zones: ZoneInput;
  readonly origins: OriginInput;
  readonly regions: RegionInput;
  readonly viewports: ViewportInput;

  constructor(
    private readonly s: Session,
    readonly id: string,
    private readonly v: Viewport,
    menuAt?: (p: Vec2) => Vec2,
  ) {
    this.zones = new ZoneInput(s, id, v);
    this.origins = new OriginInput(s, id, v);
    this.regions = new RegionInput(s, id, v);
    this.viewports = new ViewportInput(s, id, v, menuAt);
  }

  get panning(): boolean {
    return !!this.pan;
  }

  down(screen: Vec2, button: number, ctrl = false, alt = false, shift = false) {
    this.click = null;
    // Levý klik kamkoli zruší výběr výřezu (VO4); klik na výřez ho po puštění vybere znovu.
    if (button === 0) delete this.s.elevationEdit.viewport;
    if (button === 0 && this.origins.down(screen, alt)) return;
    if (button === 0 && this.regions.down(screen, alt, shift)) return;
    if (button === 0 && this.viewports.down(screen)) return;
    if (button === 0 && this.zones.down(screen, ctrl)) return;
    if (button === 0 || button === 1) {
      this.pan = screen;
      if (button === 0) this.click = { at: screen, ctrl };
    }
  }

  move(screen: Vec2, alt: boolean, shift = false): boolean {
    if (this.zones.active) return this.zones.move(screen, alt);
    if (this.viewports.move(screen)) return true;
    if (this.regions.active || this.regions.drawing) return this.regions.move(screen, alt, shift);
    const c = this.click;
    if (c && Math.hypot(screen.x - c.at.x, screen.y - c.at.y) > DRAG_PX) this.click = null;
    if (this.pan) {
      this.v.pan(screen.x - this.pan.x, screen.y - this.pan.y);
      this.pan = screen;
      return true;
    }
    return this.origins.move(screen, alt);
  }

  up() {
    if (this.zones.active) return this.zones.up();
    if (this.regions.up()) return;
    if (this.viewports.up()) return;
    if (this.click) this.zones.click(this.click.at, this.click.ctrl);
    this.click = null;
    this.origins.up();
    this.pan = null;
  }

  /** Běží tah myší nebo kreslení? */
  get busy(): boolean {
    return (
      !!this.pan || this.zones.active || this.origins.active || this.regions.active || !!this.regions.drawing
    );
  }

  /** Esc nebo zavření okna: konec výběru bodu počátku, kreslení plochy a rozpracovaných tažení. */
  cancel() {
    this.click = null;
    this.zones.cancel();
    this.origins.cancel();
    this.regions.cancel();
    this.viewports.cancel();
  }

  /** Zkušební model během tažení počátku nebo hranice zóny (náhled přepočteného spárořezu), jinak null. */
  previewModel(): Model | null {
    return this.zones.previewModel() ?? this.regions.previewModel() ?? this.origins.previewModel();
  }

  /** Nápověda do stavového řádku podle stavu a toho, co je pod kurzorem. */
  status(screen: Vec2 | null): string {
    return (
      this.origins.status(screen) ?? this.regions.status(screen) ?? this.viewports.status(screen) ?? IDLE_HINT
    );
  }

  /** Kurzor: počátek (move / zaměřovač), hranice zóny svisle, při posunu ručička. */
  cursor(screen: Vec2 | null): string {
    if (this.pan && !this.click) return 'grabbing';
    return (
      this.origins.cursor(screen) ??
      this.regions.cursor(screen) ??
      this.viewports.cursor(screen) ??
      this.zones.cursor(screen) ??
      'default'
    );
  }
}
