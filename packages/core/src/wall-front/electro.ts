// Elektro prvky a předstěna: co je na líci stěny v místě a výšce předstěny, přejde na její líc (jinak by zůstalo
// schované za ní) a zpátky, když předstěna zanikne nebo se zmenší. Místo podél stěny i výška zůstanou.
import { electroFrame, electroHeight, electroOnWall } from '../electro/place.ts';
import type { ElectroElement } from '../electro/types.ts';
import { faceLine, type FaceLine } from '../fixture/face-line.ts';
import type { Model } from '../model/types.ts';
import { findWall } from '../wall/queries.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import type { WallFrontHost } from '../wall/types.ts';

/** Prvek (jeho místo podle modelu `m`) na líci `line`, stejně daleko podél něj; null = tam už líc nesahá. */
function seated(m: Model, el: ElectroElement, line: FaceLine): ElectroElement | null {
  const p = electroFrame(m, el)?.origin;
  if (!p) return null;
  const t = line.tOf(p);
  if (t < line.ends[0] - 1 || t > line.ends[1] + 1) return null;
  const host = { kind: 'wall' as const, wallId: line.wall.id, offset: line.toU(t), side: line.face };
  return { ...el, storeyId: line.wall.storeyId, host };
}

/** Přenese na `to` prvky z líce `from`, které vybere `picks` (místo podél líce `from` a výška osy nad podlahou). */
export function moveElectro(
  m: Model,
  from: FaceLine,
  to: FaceLine,
  picks: (t: number, height: number) => boolean,
): Model {
  const moved = electroOnWall(m, from.wall.id).flatMap((el) => {
    const p = el.host.kind === 'wall' && el.host.side === from.face ? electroFrame(m, el)?.origin : undefined;
    return p && picks(from.tOf(p), electroHeight(m, el) ?? Infinity) ? (seated(m, el, to) ?? []) : [];
  });
  if (!moved.length) return m;
  return {
    ...m,
    electroElements: { ...m.electroElements, ...Object.fromEntries(moved.map((e) => [e.id, e])) },
  };
}

/** Prvek s osou nad nízkou předstěnou (svítidlo nad umyvadlem) patří na stěnu za ní, jinak by visel ve vzduchu. */
export function electroAboveFront(m: Model, el: ElectroElement): ElectroElement {
  const w = el.host.kind === 'wall' ? findWall(m, el.host.wallId) : undefined;
  if (!w?.front) return el;
  const top = wallHeight(m, w).top - (m.storeys[w.storeyId]?.elevation ?? 0);
  return (electroHeight(m, el) ?? 0) < top ? el : (electroBehind(m, m, el, w.front) ?? el);
}

/** Prvek zaniklé nebo zkrácené předstěny (`before` = model, kde na ní ještě byl) na stěnu za ní. */
export function electroBehind(before: Model, m: Model, el: ElectroElement, front: WallFrontHost) {
  const line = faceLine(m, front.wallId, front.face);
  return line && seated(before, el, line);
}
