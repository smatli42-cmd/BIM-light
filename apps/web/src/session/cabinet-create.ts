// Nová skříň podle korpusu z cabinet-start.ts v počátku podlaží (vložení nábytku z okna Knihovna).
import type { Id } from '@bim-light/core';
import { type CabinetForm } from './cabinet-start.ts';
import type { Session } from './session.ts';

/** Skříň v počátku aktivního podlaží podle formuláře; vrátí id, nebo null (chybu ukáže hláška). */
export function createCabinet(s: Session, f: CabinetForm): Id | null {
  const r = s.run('cabinet.create', {
    storeyId: s.storeyId,
    point: { x: 0, y: 0 },
    angle: 0,
    width: f.width,
    height: f.height,
    depth: f.depth,
    thickness: f.thickness,
    plinth: f.plinthOn ? f.plinth : 0,
    back: f.back,
    status: s.options.newStatus,
  });
  return r.ok ? (r.created[0] ?? null) : null;
}
