// Pracovní deska nad kusy vyjmutými ze sestavy (Rozhodl Code E4f-10): rozdělí se, ať výkres kusu linky desku neztratí
// a vyjmutá skříňka se dá odsunout i se svou deskou.
import { cabinetBox, cabinetFrame, toPlan } from '../../cabinet/frame.ts';
import { itemsOnTop } from '../../furniture-assembly/deck-items.ts';
import type { Id } from '../../ids/index.ts';
import { mapMount } from '../../item/host-id.ts';
import { faceOf } from '../../item/mount-types.ts';
import type { Model } from '../../model/types.ts';
import { pointInPolygon } from '../../selection/pick.ts';
import { worktopGeometry } from '../../worktop/geometry.ts';
import { withCabinets } from '../../worktop/transform.ts';
import type { Worktop } from '../../worktop/types.ts';
import { nextWorktopMark } from '../worktop/shared.ts';

/** Leží střed skříňky `id` pod deskou `w`? */
function under(m: Model, w: Worktop, id: Id): boolean {
  const c = m.cabinets[id];
  if (!c) return false;
  const box = cabinetBox(c);
  const mid = toPlan(cabinetFrame(m, c), box.x + box.dx / 2, box.y + box.dy / 2);
  return !!worktopGeometry(m, w)?.outline.some((o) => pointInPolygon(mid, o.outer));
}

/**
 * Pracovní deska nad kusy, které ze sestavy odcházejí, se rozdělí: deska sestavy zůstane nad zbylými, vyjmuté kusy
 * dostanou vlastní se stejným nastavením i s věcmi, které nad nimi leží. Deska jen nad vyjmutými kusy jde s nimi celá.
 * Přes kus vyjmutý zprostřed řady vede deska dál vcelku, druhá by ležela v ní.
 */
export function withSplitDecks(m: Model, ids: readonly Id[], newId: () => Id, notes: string[]): Model {
  const worktops = { ...m.worktops };
  const items = { ...m.items };
  for (const w of Object.values(m.worktops ?? {})) {
    const gone = w.cabinetIds.filter((id) => ids.includes(id));
    if (!gone.length || gone.length === w.cabinetIds.length) continue;
    const left = w.cabinetIds.filter((id) => !gone.includes(id));
    const rest = withCabinets(m, w, left);
    worktops[w.id] = rest;
    const out = gone.filter((id) => !under(m, rest, id));
    if (!out.length) {
      notes.push(`Pracovní deska ${w.mark} vede přes vyjmutý kus dál vcelku.`);
      continue;
    }
    const own = { ...withCabinets(m, w, out), id: newId(), mark: nextWorktopMark({ ...m, worktops }) };
    worktops[own.id] = own;
    for (const it of itemsOnTop(m, w)) {
      const host = faceOf(it)?.host;
      if (!it.mount || !host || !('worktop' in host) || !host.cabinet || !out.includes(host.cabinet))
        continue;
      items[it.id] = { ...it, mount: mapMount(it.mount, (id) => (id === w.id ? own.id : id)) };
    }
    notes.push(`Pracovní deska ${w.mark} se rozdělila: nad vyjmutými kusy je teď ${own.mark}.`);
  }
  return notes.length ? { ...m, worktops, items } : m;
}
