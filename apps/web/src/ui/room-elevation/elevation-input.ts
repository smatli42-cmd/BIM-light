// Myš v okně výkresu obkladu (prvky stavby 9): počátek spárořezu obslouží `OriginInput` (tažení úchytu
// s přichycením, „Posunout počátek“ = klik na bod), hranice a pásy zón povrchů `ZoneInput` (výška obkladu,
// výběr, štětec). Prostřední tlačítko nebo tah mimo úchyt a hranici posune výkres, klik bez tahu vybere
// zónu. Výřezy (pohled za nadpis / kóty, legenda, půdorys) táhne `ViewportInput` (PR1210-2). Dělení ploch (Dělit, Plocha, tažení čáry, výběr dílů) obslouží `RegionInput` (návrh dělení ploch).
// Stavový řádek dostane nápovědu podle toho, co je pod kurzorem.
import type { Model, Vec2 } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import type { Session } from '../../session/session.ts';
import { dimAt, editElevationDim } from './elevation-dims.ts';
import type { ElevationDrag } from './elevation-drag.ts';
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
  /** Při nejbližším překreslení přiblížit na celý výkres (otevření okna, Home, Z). */
  refit = true;
  readonly zones: ZoneInput;
  readonly origins: OriginInput;
  readonly regions: RegionInput;
  readonly viewports: ViewportInput;

  constructor(
    private readonly s: Session,
    readonly id: string,
    private readonly v: Viewport,
    private readonly menuAt: (p: Vec2) => Vec2 = (p) => p,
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
    // Tah nebo obdélník s napsaným číslem čeká na Enter: stisk jinam ho zahodí a nic dalšího neudělá.
    if (button === 0 && this.dropTyped()) return;
    // Levý klik kamkoli zruší výběr výřezu (VO4); klik na výřez ho po puštění vybere znovu.
    if (button === 0) delete this.s.elevationEdit.viewport;
    const dim = button === 0 && !shift && !ctrl ? dimAt(this.s, this.v, this.id, screen) : null;
    if (dim) return editElevationDim(this.s, dim, this.menuAt(screen));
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
    // Prostřední tlačítko posouvá výkres i během nástroje.
    if (this.pan && !this.click) return this.panTo(screen);
    if (this.zones.active) return this.zones.move(screen, alt);
    if (this.origins.active) return this.origins.move(screen, alt, shift);
    if (this.viewports.move(screen, alt, shift)) return true;
    if (this.regions.active || this.regions.drawing) return this.regions.move(screen, alt, shift);
    const c = this.click;
    if (c && Math.hypot(screen.x - c.at.x, screen.y - c.at.y) > DRAG_PX) this.click = null;
    return this.pan ? this.panTo(screen) : this.origins.move(screen, alt);
  }

  private panTo(screen: Vec2): boolean {
    if (this.pan) this.v.pan(screen.x - this.pan.x, screen.y - this.pan.y);
    this.pan = screen;
    return true;
  }

  /** Běžící tah (počátek, hranice zóny, výřez, dělicí čára), nebo null. */
  private get tah(): ElevationDrag | null {
    const all = [this.zones.tah, this.origins.tah, this.viewports.tah, this.regions.tah];
    return all.find((t) => t.active) ?? null;
  }

  /** Číslo napsané během tahu (posun v mm), nebo null. */
  get typed(): string | null {
    return this.tah?.typed ?? null;
  }

  /** Klávesy tahu a kreslení (standard 2.12): číslice, Tab, Backspace, Enter; true = zpracováno. */
  key(k: string): boolean {
    if (this.zones.active) return this.zones.key(k);
    if (this.origins.active) return this.origins.key(k);
    if (this.viewports.active) return this.viewports.key(k);
    return this.regions.key(k);
  }

  /** Zahodí tah nebo obdélník čekající po puštění myši na Enter; true = něco čekalo. */
  dropTyped(): boolean {
    if (this.regions.dropWaiting()) return true;
    if (!this.tah?.waiting) return false;
    this.dropDrag();
    return true;
  }

  /** Zahodí každý běžící tah bez příkazu, nástroj zůstane (Zpět / Znovu mění model pod tahem). */
  dropDrag() {
    this.regions.dropDrag();
    this.zones.cancel();
    this.viewports.cancel();
    this.origins.drop();
  }

  up() {
    // Prostřední tlačítko: konec posunu výkresu, tah čekající na číslo trvá.
    if (this.pan && !this.click) return void (this.pan = null);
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
    if (screen && !this.busy && dimAt(this.s, this.v, this.id, screen)) return 'text';
    return (
      this.origins.cursor(screen) ??
      this.regions.cursor(screen) ??
      this.viewports.cursor(screen) ??
      this.zones.cursor(screen) ??
      'default'
    );
  }
}
