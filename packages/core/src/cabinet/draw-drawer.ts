// Značka otevírání zásuvky v půdorysu (připomínka uživatele k A2 2026-12-15, obrázek): před čelem čárkovaný
// obdélník vysunuté zásuvky v šířce čela (hloubka = podíl hloubky korpusu, volba stylu) a šipka ze středu
// čela ven s otevřeným hrotem. Zásuvky nad sebou mají v půdorysu jednu značku. Čára jen z položek kresby.
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { boardBox, boxOutline, cabinetBox, toPlan, type CabinetFrame } from './frame.ts';
import type { Board, Cabinet } from './types.ts';

/** Výchozí hloubka vysunutí: ¼ hloubky korpusu (obrázek uživatele, Rozhodl Code A2 9). */
export const DRAWER_SHARE = 25;

function line(points: Vec2[], closed: boolean, stroke: Stroke, id: string, role: string): Primitive {
  return { kind: 'line', points, closed, stroke, source: { elementId: id, role } };
}

/** Čela zásuvek s jedním zástupcem na každý půdorysný obrys (zásuvky nad sebou). */
function drawerFaces(c: Cabinet): Board[] {
  const seen = new Set<string>();
  return c.boards.filter((b) => {
    if (b.role !== 'drawerFront') return false;
    const k = boardBox(b);
    const key = [k.x, k.dx, k.y].map((v) => Math.round(v)).join();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Obdélník vysunutí a šipka pro čela zásuvek (položky `cabinet.drawerOpening` a `cabinet.drawerArrow`). */
export function drawerMarks(c: Cabinet, f: CabinetFrame, gx: ElementGraphics): Primitive[] {
  const rect = gx.item('cabinet.drawerOpening');
  const arrow = gx.item('cabinet.drawerArrow')?.stroke;
  if (!rect && !arrow) return [];
  const share = Number(rect?.options.share ?? DRAWER_SHARE);
  const d = ((c.corpus?.depth ?? cabinetBox(c).dy) * share) / 100;
  if (!(d > 0)) return [];
  const out: Primitive[] = [];
  for (const b of drawerFaces(c)) {
    const k = boardBox(b);
    if (rect) {
      const box = { ...k, y: k.y - d, dy: d };
      out.push(line(boxOutline(f, box), true, rect.stroke, c.id, `vysunutí ${b.id}`));
    }
    if (arrow) {
      const cx = k.x + k.dx / 2;
      const tip = k.y - d - Math.max(d * 0.3, 20);
      const h = Math.max(d * 0.25, 15);
      out.push(line([toPlan(f, cx, k.y), toPlan(f, cx, tip)], false, arrow, c.id, `šipka ${b.id}`));
      const head = [toPlan(f, cx - h * 0.6, tip + h), toPlan(f, cx, tip), toPlan(f, cx + h * 0.6, tip + h)];
      out.push(line(head, false, arrow, c.id, `šipka ${b.id} hrot`));
    }
  }
  return out;
}
