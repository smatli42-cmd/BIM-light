// Výběr v okně Situace (navrh-situace 6.5, 6.6): klik na číslo nebo do parcely ji vybere, číslo se táhne hned (základ 25)
// a po puštění ho přesune příkaz situace.moveNumber.
import {
  insideRings,
  jtskToPlan,
  planFrame,
  siteCredit,
  siteNumbers,
  type Parcel,
  type PlacedNumber,
  type Vec2,
  type View,
} from '@bim-light/core';
import { pickedParcel, pickParcel, siteUi } from '../../session/site-ui.ts';
import type { Session } from '../../session/session.ts';
import { EMPTY_OVERLAY, type KeyInfo, type PointerInfo, type Tool } from '../types.ts';

/** Tažení začne až po tolika px, klik číslo nepohne. */
const DRAG_PX = 4;

interface Drag {
  readonly n: PlacedNumber;
  readonly from: PointerInfo;
  at: Vec2;
  moving: boolean;
}

/** Parcela pod bodem situace (mm); menší má přednost před větší kolem ní. */
export function parcelAt(s: Session, v: View | null, p: Vec2): Parcel | null {
  const g = planFrame(s.model.project.georef, v?.sitePlan);
  const under = (s.model.site?.parcels ?? []).filter((x) =>
    insideRings(
      p,
      x.rings.map((r) => r.map((q) => jtskToPlan(g, q))),
    ),
  );
  return under.sort((a, b) => (a.areaM2 ?? 0) - (b.areaM2 ?? 0))[0] ?? null;
}

export class SiteTool implements Tool {
  readonly id = 'select';
  private drag: Drag | null = null;
  private over: PlacedNumber | null = null;

  constructor(
    private readonly s: Session,
    private readonly view: () => View | null,
    /** Zvětšení čísel na obrazovce. */
    private readonly textScale: () => number = () => 1,
  ) {}

  /** Tažené číslo v nové poloze. */
  get dragged(): { readonly n: PlacedNumber; readonly at: Vec2 } | null {
    return this.drag?.moving ? this.drag : null;
  }

  /** Číslo pod kurzorem. */
  get hovered(): PlacedNumber | null {
    return this.over;
  }

  /** Číslo vybrané parcely v tomto pohledu. */
  get picked(): PlacedNumber | null {
    const id = pickedParcel(this.s)?.id;
    return (id && this.numbers().find((n) => n.parcel.id === id)) || null;
  }

  private numbers(): readonly PlacedNumber[] {
    const v = this.view();
    return v ? siteNumbers(this.s.model, v, this.textScale()).shown : [];
  }

  private numberAt(p: Vec2): PlacedNumber | null {
    const hit = ({ box }: PlacedNumber) =>
      p.x >= box.min.x && p.x <= box.max.x && p.y >= box.min.y && p.y <= box.max.y;
    // Vybrané číslo je nakreslené nahoře.
    const own = this.picked;
    return own && hit(own) ? own : (this.numbers().find(hit) ?? null);
  }

  hint = () => {
    if (this.drag?.moving) return 'Pusť číslo na novém místě. Esc ho vrátí.';
    if (this.s.tool.id !== 'select') return 'Do situace se zatím nekreslí. Stavbu kresli v půdorysu.';
    if (siteUi(this.s).tableOf === this.view()?.id) return 'Tabulku vložíš na výkres jako každý výkaz.';
    if (this.picked) return 'Číslo táhni, nebo ho vrať na místo z katastru.';
    const v = this.view();
    const credit = v && siteCredit(this.s.model, v);
    return credit ? `Zdroj: ${credit.replace(/^Podklad: /, '')}.` : 'Klikni na parcelu nebo na její číslo.';
  };

  down(p: PointerInfo) {
    if (p.button !== 0) return;
    const n = this.numberAt(p.world);
    this.drag = n && { n, from: p, at: n.at, moving: false };
    pickParcel(this.s, n?.parcel.id ?? parcelAt(this.s, this.view(), p.world)?.id ?? null);
  }

  move(p: PointerInfo) {
    const d = this.drag;
    if (!d) return void (this.over = this.numberAt(p.world));
    const [dx, dy] = [p.world.x - d.from.world.x, p.world.y - d.from.world.y];
    d.moving ||= Math.hypot(p.screen.x - d.from.screen.x, p.screen.y - d.from.screen.y) >= DRAG_PX;
    d.at = { x: d.n.at.x + dx, y: d.n.at.y + dy };
  }

  up(p: PointerInfo) {
    if (p.button !== 0) return;
    const d = this.drag;
    const v = this.view();
    this.drag = null;
    if (d?.moving && v) this.s.run('situace.moveNumber', { viewId: v.id, parcelId: d.n.parcel.id, at: d.at });
    // Číslo je jinde: rámeček předvýběru nesmí zůstat na starém místě.
    this.over = this.numberAt(p.world);
  }

  /** Delete a šipky patří prvkům stavby, které tu vybrat nejde: výběr z vedlejšího okna se nesmí změnit naslepo. */
  key(k: KeyInfo) {
    return k.key === 'Delete' || k.key === 'Backspace' || k.key.startsWith('Arrow');
  }

  /** Esc: zruší tažení, pak výběr. */
  escape() {
    if (this.drag) this.drag = null;
    else if (pickedParcel(this.s)) pickParcel(this.s, null);
    else return false;
    return true;
  }

  overlay = () => EMPTY_OVERLAY;
  tracker = () => null;
}
