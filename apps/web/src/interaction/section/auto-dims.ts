// Automatická kóta ve výkresu kusu pod kurzorem (fronta-nalezu VK2712-1): levý klik na její čáru nebo číslo otevře
// nabídku Smazat kótu a Obnovit smazané kóty. Maže se u skříně, které kóta patří (cabinet.hideAutoDims).
import { textWidth, type Id, type Primitive, type Vec2 } from '@bim-light/core';
import { sectionDrawing } from '../../render/drawings.ts';
import { openDimensionSettings } from '../../session/dimension-settings-dialog.ts';
import { oneStep } from '../../session/history.ts';
import { segDist } from '../screen.ts';
import type { SectionSpace } from './space.ts';

export interface AutoDimHit {
  /** Id kóty v kresbě: `cabinet:<skříň>/<klíč>`. */
  readonly id: string;
  readonly cabinetId: Id;
  readonly key: string;
}

const PREFIX = 'cabinet:';
const HIT_PX = 4;

function parse(id: string): AutoDimHit {
  const cut = id.indexOf('/');
  return { id, cabinetId: id.slice(PREFIX.length, cut), key: id.slice(cut + 1) };
}

/** Leží bod na čísle nebo kótovací čáře? */
function hits(p: Primitive, at: Vec2, scale: number, near: number): boolean {
  if (p.kind === 'text') {
    const [w, h] = [(textWidth(p.text, p.heightMm) * scale) / 2, (p.heightMm * scale) / 2];
    const upright = Math.abs(Math.sin(p.angle)) > 0.5;
    const [dx, dy] = [Math.abs(at.x - p.at.x), Math.abs(at.y - p.at.y)];
    return upright ? dx <= h + near && dy <= w + near : dx <= w + near && dy <= h + near;
  }
  const [a, b] = p.kind === 'line' && p.source.role === 'kótovací čára' ? p.points : [];
  return !!a && !!b && segDist(at, a, b) <= near;
}

/** Automatická kóta výkresu kusu pod bodem; číslo má přednost před čárou sousední kóty. */
export function autoDimAt(sp: SectionSpace, at: Vec2): AutoDimHit | null {
  const { s, sec } = sp;
  if (!sec?.piece) return null;
  const own = sectionDrawing(s, s.model, sec.id).primitives.filter(
    (p) => p.source.dimensionId?.startsWith(PREFIX) && hits(p, at, sec.scale, sp.px(HIT_PX)),
  );
  const id = (own.find((p) => p.kind === 'text') ?? own[0])?.source.dimensionId;
  return id ? parse(id) : null;
}

/** Nabídka kóty na levý klik. */
export function autoDimMenu(sp: SectionSpace, hit: AutoDimHit, at: Vec2) {
  const { s, sectionId } = sp;
  const drawn = sectionDrawing(s, s.model, sectionId).primitives;
  const shown = new Set(
    drawn.flatMap((p) => [p.source.elementId, p.source.dimensionId?.startsWith(PREFIX) && parse(p.source.dimensionId).cabinetId]), // prettier-ignore
  );
  const changed = Object.values(s.model.cabinets).filter((c) => c.hiddenDims?.length && shown.has(c.id));
  const restore = () =>
    oneStep(s, 'Obnovit automatické kóty', () => {
      for (const c of changed) s.run('cabinet.resetAutoDims', { cabinetId: c.id });
    });
  s.menu = {
    title: 'Automatická kóta',
    at,
    items: [
      {
        label: 'Smazat kótu',
        action: () => s.run('cabinet.hideAutoDims', { cabinetId: hit.cabinetId, keys: [hit.key] }),
      },
      ...(changed.length ? [{ label: 'Obnovit smazané kóty', action: restore }] : []),
      { label: 'Kótovací styl…', action: () => openDimensionSettings(s, sectionId) },
    ],
  };
  s.changed();
}
