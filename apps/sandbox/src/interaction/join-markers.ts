// Značka napojení v rohu vybrané stěny (hlášení uživatele 2026-11-29; Revit „přepnout průběžnou“ u spoje):
// u každého konce v rohu L malá značka kousek od uzlu; klik přepne, která stěna je průběžná (Průběžně ↔
// Na tupo). Jen příkaz wall.setJoinStyle, volby říká jádro (endJoinInfo).
import {
  endJoinInfo,
  findWall,
  type EndJoinStyle,
  type Id,
  type PathEnd,
  tangentAt,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../session/session.ts';

export interface JoinMarker {
  readonly wallId: Id;
  readonly end: PathEnd;
  readonly style: EndJoinStyle;
  /** Poloha v px. */
  readonly at: Vec2;
  /** Směr z uzlu do těla stěny v px (jednotkový). */
  readonly dir: Vec2;
}

const OFFSET = 26;

/** Značky napojení jediné vybrané stěny (nástroj Výběr). */
export function joinMarkers(s: Session): JoinMarker[] {
  const w = findWall(s.model, s.selection.single);
  if (!w || s.tool.id !== 'select') return [];
  return (['start', 'end'] as const).flatMap((end) => {
    const info = endJoinInfo(s.model, w.id, end);
    if (!info.corner) return [];
    const node = s.viewport.toScreen(w.path[end]);
    const t = tangentAt(w.path, end);
    const inward = s.viewport.toScreen({
      x: w.path[end].x + t.x * (end === 'start' ? 1 : -1),
      y: w.path[end].y + t.y * (end === 'start' ? 1 : -1),
    });
    const len = Math.hypot(inward.x - node.x, inward.y - node.y) || 1;
    const dir = { x: (inward.x - node.x) / len, y: (inward.y - node.y) / len };
    return [
      {
        wallId: w.id,
        end,
        style: info.style,
        at: { x: node.x + dir.x * OFFSET, y: node.y + dir.y * OFFSET },
        dir,
      },
    ];
  });
}

export const joinMarkerAt = (s: Session, p: Vec2): JoinMarker | null =>
  joinMarkers(s).find((m) => Math.hypot(m.at.x - p.x, m.at.y - p.y) <= 9) ?? null;

/** Další styl po kliku: průběžná se přehodí (z Automaticky / Pokos / Bez napojení na Průběžně). */
export const nextJoinStyle = (style: EndJoinStyle): EndJoinStyle =>
  style === 'through' ? 'butt' : 'through';

export function toggleJoin(s: Session, m: JoinMarker) {
  const next = nextJoinStyle(m.style);
  if (s.run('wall.setJoinStyle', { wallId: m.wallId, end: m.end, style: next }).ok)
    s.toast(next === 'through' ? 'Vybraná stěna je v rohu průběžná.' : 'Druhá stěna je v rohu průběžná.');
}
