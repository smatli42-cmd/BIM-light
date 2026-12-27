// Nástroj Nový kus nábytku (menu nábytku E4, maketa „Nový kus“): druh vybraný v panelu drží pod kurzorem jako obrys
// se skutečnými mírami, u stěny se postaví zády k líci. Klik ho vloží jedním příkazem a otevře editor; s volbou
// Vkládat dál nebo se Shiftem zůstane nástroj zapnutý. Bez vybraného druhu nástroj čeká na přehled.
import { cabinetBox, type Cabinet, type Model, type Vec2 } from '@bim-light/core';
import {
  backToKinds,
  insertCommand,
  isRound,
  newFurniture,
  pieceOf,
  setNewFurniture,
  type Where,
} from '../../session/new-furniture.ts';
import { openAssemblyEditor } from '../../session/assembly-editor.ts';
import { openCabinetEditor } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { ghostTempViews, ghostWidthView } from '../furniture-temp.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';
import { pieceOutline, placePiece, type PieceSize } from './place-piece.ts';

const ORIGIN: Where = { point: { x: 0, y: 0 }, position: { x: 0, y: 0 }, angle: 0, wallId: null };
const CIRCLE = 48;

/** Kruh vepsaný do obrysu (čtverce) kulatého stolu. */
function circleIn(box: readonly Vec2[]): Vec2[] {
  const [a, b, c] = box as [Vec2, Vec2, Vec2];
  const mid = { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 };
  const r = Math.hypot(b.x - a.x, b.y - a.y) / 2;
  return Array.from({ length: CIRCLE }, (_, i) => {
    const q = (i * 2 * Math.PI) / CIRCLE;
    return { x: mid.x + r * Math.cos(q), y: mid.y + r * Math.sin(q) };
  });
}

/** Obal nového kusu od levého předního rohu; řada skříněk (linka) má obal všech – v návrhu stojí nenatočená v počátku. */
function wholeSize(made: readonly Cabinet[]): PieceSize & { elevation: number } {
  const all = made.map((c) => {
    const k = cabinetBox(c);
    const one = made.length === 1;
    const [x, y] = one ? [0, 0] : [c.position.x, c.position.y];
    return {
      x: x + k.x + k.dx,
      y: y + k.y + k.dy,
      z0: c.elevation,
      z1: c.elevation + (one ? k.dz : k.z + k.dz),
    };
  });
  const elevation = Math.min(...all.map((q) => q.z0));
  return {
    width: Math.max(...all.map((q) => q.x)),
    depth: Math.max(...all.map((q) => q.y)),
    height: Math.max(...all.map((q) => q.z1)) - elevation,
    elevation,
  };
}

export class NewFurnitureTool implements Tool {
  readonly id = 'newFurniture';
  private at: Vec2 | null = null;
  private alt = false;
  /** Skutečný obal kusu pro dnešní míry (pult má čelní desku za korpusem); null = takový kus postavit nejde. */
  private built: { key: string; model: Model; size: (PieceSize & { elevation: number }) | null } | null =
    null;

  constructor(private readonly s: Session) {}

  hint(): string {
    return pieceOf(this.s)
      ? 'Klikni k zdi: kus se postaví zády ke stěně. Klik dál od zdi = levý přední roh. Mezerník otočí volný kus o 90°, Vkládat dál v panelu nebo Shift nechá nástroj zapnutý. Esc zpět na druhy.'
      : 'Vyber druh nábytku v panelu vlevo. Esc ukončí.';
  }

  private size() {
    const cmd = insertCommand(this.s, ORIGIN);
    if (!cmd) return null;
    const key = JSON.stringify(cmd);
    if (this.built?.key === key && this.built.model === this.s.model) return this.built.size;
    const m = this.s.editor.preview(cmd.name, cmd.params);
    const made = m ? Object.values(m.cabinets).filter((c) => !this.s.model.cabinets[c.id]) : [];
    this.built = { key, model: this.s.model, size: made.length ? wholeSize(made) : null };
    return this.built.size;
  }

  private place(at: Vec2, size: PieceSize) {
    return placePiece(this.s, at, size, newFurniture(this.s).turn, this.alt);
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return;
    if (!pieceOf(this.s)) return this.s.toast('Nejdřív vyberte v panelu vlevo druh nábytku.');
    this.alt = p.alt;
    // Míry, se kterými kus postavit nejde, odmítne sám příkaz a řekne proč.
    const size = this.size() ?? { ...newFurniture(this.s).size };
    const cmd = insertCommand(this.s, this.place(p.world, size));
    const r = cmd && this.s.run(cmd.name, cmd.params);
    const id = r?.ok ? r.created[0] : undefined;
    if (!id) return;
    if (p.shift || newFurniture(this.s).again) return setNewFurniture(this.s, { mark: '' });
    setNewFurniture(this.s, { piece: null });
    this.s.setTool('select');
    if (this.s.model.furnitureAssemblies[id]) openAssemblyEditor(this.s, id);
    else openCabinetEditor(this.s, id);
  }

  move(p: PointerInfo) {
    this.at = p.world;
    this.alt = p.alt;
  }

  up() {}

  key(k: KeyInfo): boolean {
    if (k.key !== ' ' || !pieceOf(this.s)) return false;
    setNewFurniture(this.s, { turn: (newFurniture(this.s).turn + 90) % 360 });
    return true;
  }

  /** Esc: nejdřív zpět na druhy, z přehledu teprve na Výběr. */
  escape(): boolean {
    if (!pieceOf(this.s)) return false;
    backToKinds(this.s);
    return true;
  }

  overlay(): Overlay {
    const x = pieceOf(this.s);
    const size = this.at && x && this.size();
    if (!this.at || !x || !size) return {};
    const pl = this.place(this.at, size);
    const outline = pieceOutline(pl, size);
    const { height, elevation } = size;
    const [a, b] = outline as [Vec2, Vec2];
    const width = ghostWidthView(this.s, outline);
    const round = isRound(x.source);
    return {
      dashed: [round ? circleIn(outline) : outline],
      // Čelo plnou čarou, ať je vidět, kam kus míří.
      ...(!round && { lines: [[a, b]] as const }),
      tempDims: [
        ...ghostTempViews(this.s, { outline, angle: pl.angle, height, elevation }),
        ...(width ? [width] : []),
      ],
    };
  }

  tracker(): readonly TrackerField[] | null {
    const x = pieceOf(this.s);
    const d = newFurniture(this.s).size;
    const value = x ? `${d.width} × ${d.depth} × ${d.height}` : 'vyberte druh vlevo';
    return [{ label: x ? x.name.replace(/\u00ad/g, '') : 'Nový kus nábytku', value, active: true }];
  }
}
