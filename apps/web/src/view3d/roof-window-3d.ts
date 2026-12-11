// Nástroj Střešní okno ve 3D okně (návrh střešních oken 3.6, E3): klik do šikmé plochy střechy vloží okno
// se středem po okapu v místě zásahu – stejný příkaz a nastavení info boxu jako klik v půdorysu.
import { roofWindowPlaceParams } from '../session/roof-window-defaults.ts';
import type { Session } from '../session/session.ts';
import type { Hit3D } from './pick-hits.ts';

export function roofWindow3DClick(s: Session, hits: readonly Hit3D[]) {
  const hit = hits.find((h) => s.model.elements[h.id]?.category === 'roof');
  if (!hit) return s.toast('Klikni do šikmé plochy střechy', 'bad');
  s.run('roofWindow.place', {
    ...roofWindowPlaceParams(s, { x: hit.point.x, y: hit.point.y }),
    roofId: hit.id,
  });
}
