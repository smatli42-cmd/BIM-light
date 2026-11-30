// Výšková kóta v okně řezu – vložení jedním klikem a konec tažení (rozděleno ze section-input.ts, základ 33).
// Model mění jen příkazy levelDim.create / move (stejně jako AI).
import { arrowDrag, type Id, type LevelTarget, type Vec2 } from '@bim-light/core';
import { levelDimDefaults } from '../../session/section-defaults.ts';
import type { Session } from '../../session/session.ts';

/** Vloží kótu na cíl pod kurzorem (praporek / šipka podle nastavení nástroje), jinak hláška. */
export function levelToolClick(s: Session, sectionId: Id, t: LevelTarget | null, p: Vec2) {
  if (!t)
    return s.toast(
      'Klikni na hranu stěny, desky nebo střechy (i hranici vrstev), do jejich plochy, nebo na úroveň podlaží.',
      'bad',
    );
  const d = levelDimDefaults(s);
  s.run('levelDim.create', { sectionId, ref: t.ref, at: p.x, absolute: d.absolute, marker: d.sectionMarker });
}

/** Konec tažení: šipka = rameno s hodnotou (hrot stojí), praporek = posun po hraně a nad / pod ní. */
export function finishLevelDrag(
  s: Session,
  sectionId: Id,
  d: { id: Id; start: Vec2; at0: number; z: number; arrow: boolean },
  mouse: Vec2,
) {
  if (d.arrow) {
    const scale = s.model.sections[sectionId]?.scale ?? 100;
    return void s.run('levelDim.move', {
      levelDimId: d.id,
      ...arrowDrag({ x: d.at0, z: d.z }, mouse, scale),
    });
  }
  const at = d.at0 + mouse.x - d.start.x;
  s.run('levelDim.move', { levelDimId: d.id, at, below: mouse.y < d.z });
}
