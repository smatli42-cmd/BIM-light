// Volba druhu pantu čela (připomínka uživatele 2026-12-11 / 2): naložený, polonaložený, vložený. Pant patří
// přihrádce (cabinet.setSpace › overlay) – v panelu dílce i přihrádky se nastaví celé čelo přihrádky.
import { DOOR_OVERLAYS, OVERLAY_NAMES, type Cabinet, type DoorOverlay } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Pick } from '../stair/StairFields.tsx';

const ITEMS = DOOR_OVERLAYS.map((o) => [o, OVERLAY_NAMES[o]] as const);

export function OverlayPick(p: {
  s: Session;
  c: Cabinet;
  paths: readonly (readonly number[])[];
  value: DoorOverlay;
  testid: string;
}) {
  const set = (overlay: string) =>
    p.paths.forEach((path) => p.s.run('cabinet.setSpace', { cabinetId: p.c.id, path, overlay }));
  return <Pick label="Pant" testid={p.testid} value={p.value} items={ITEMS} on={set} />;
}
