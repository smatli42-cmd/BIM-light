// Kování v zrcadle (STAV-calouneni 2, menu nábytku E3): strana vlevo a vpravo se prohodí, odsazení zleva a zprava také
// a zadaná poloha podél šířky se překlopí. Na boku se řadí podél hloubky, tu zrcadlo nemění.
import { isGraphic, mirroredGraphic } from './graphic.ts';
import { alongAxis, fittingSide } from './fitting-side.ts';
import { fittingBoxes, itemBox, type CabinetFitting } from './fittings.ts';
import type { Cabinet } from './types.ts';
import type { UpholsterySide } from './upholstery-types.ts';

const FLIP: Partial<Record<UpholsterySide, UpholsterySide>> = { left: 'right', right: 'left' };

/**
 * Strana kování v zrcadle. Stranu bez zadání uloží jen tehdy, když by výchozí po zrcadlení (`after`) vyšla jinak –
 * příčka přesně v ose kusu.
 */
export function mirrorFittingSide(x: CabinetFitting, before: Cabinet, after: Cabinet): CabinetFitting {
  if (isGraphic(x)) return mirroredGraphic(x);
  const [was, now] = [before, after].map((c) => c.boards.find((b) => b.id === x.host));
  const old = was ? fittingSide(before, was, x) : x.side;
  const want = old && (FLIP[old] ?? old);
  const auto = now && fittingSide(after, now, { kind: x.kind });
  const side = x.side || auto !== want ? want : undefined;
  const { left, right, ...rest } = x.inset ?? {};
  const inset = { ...rest, ...(right && { left: right }), ...(left && { right: left }) };
  const edge = x.edge && (FLIP[x.edge] ?? x.edge);
  return { ...x, ...(side && { side }), ...(x.inset && { inset }), ...(edge && { edge }) };
}

/** Háčky a věšáková lišta se zadanou polohou zleva; ostatní kování se rozmístí podle dílce samo. */
export function mirrorFittingX(c: Cabinet, f: CabinetFitting, flip: (x: number) => number): CabinetFitting {
  if (f.x === undefined || alongAxis(c.boards.find((b) => b.id === f.host)) === 'y') return f;
  const boxes = fittingBoxes(c, f).flat();
  if (!boxes.length) return f;
  const k = itemBox(boxes);
  return { ...f, x: flip(k.x + k.dx) };
}
