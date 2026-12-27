// Řada skříní zepředu s mezerami (maketa „Sedák mezi skříněmi“): klik do mezery vloží sedák nebo opěrák, který převezme
// její šířku; řetěz kót ukazuje šířky kusů a mezer, vybraná mezera je modře.
import {
  betweenOf,
  cabinetFrame,
  cabinetRow,
  editorSpot,
  faceOf,
  gapsIn,
  inView,
  itemPickId,
  toLocal,
  toPlan,
  type Cabinet,
  type FaceSpot,
  type Item,
  type RowGap,
  type RowPiece,
  type Vec2,
} from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import { itemOnScreen, paintItem } from '../../interaction/item-paint.ts';
import { paintLevel, paintPlace } from '../../interaction/place-paint.ts';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';
import { placeStateOf, placeToolOf } from '../../session/item-place-tool.ts';
import type { Session } from '../../session/session.ts';
import { frontCut } from '../cabinet-editor/solid-shapes.ts';
import { DimH, Floor, R } from '../cabinet-panel/draw.tsx';
import { ElevationBody, type Place } from '../cabinet-panel/elevation-pic.tsx';
import { cabinetElevation } from '../cabinet-panel/elevation.ts';
import { JoinOffer } from './JoinOffer.tsx';
import { SurfaceStage, type SurfaceView } from './SurfaceStage.tsx';

interface Row {
  readonly pieces: readonly RowPiece[];
  readonly gaps: readonly RowGap[];
}

const inGap = (g: RowGap, ids: readonly (string | null)[]) => g.cabinets.every((c) => ids.includes(c));

/** Kusy řady, které drží mezi jejími skříněmi, a panely a díly na jejich čelech. */
const rowItems = (s: Session, row: Row): Item[] =>
  Object.values(s.model.items).filter((it) => {
    const b = betweenOf(it);
    if (b) return row.gaps.some((g) => inGap(g, b.cabinets));
    const f = faceOf(it);
    const host = f?.side === 'front' && 'board' in f.host ? f.host.board[0] : null;
    return !!host && row.pieces.some((p) => p.cabinet.id === host);
  });

/** Místo na čele kusu řady pod bodem (panel bez zvolené plochy). */
function spotInRow(s: Session, c: Cabinet, row: Row, p: Vec2, tol: number): FaceSpot | null {
  const m = s.model;
  const [f, floor] = [cabinetFrame(m, c), m.storeys[c.storeyId]?.elevation ?? 0];
  const at = { ...toPlan(f, p.x, 0), z: p.y + floor };
  const hits = row.pieces.filter(({ box: k }) => p.x >= k.x - tol && p.x <= k.x + k.dx + tol);
  for (const { cabinet: k } of hits) {
    const spot = editorSpot(m, k, 'front', inView(m, k, 'front', at).at, tol);
    if (spot) return spot;
  }
  return null;
}

function rowView(s: Session, c: Cabinet, row: Row): SurfaceView {
  const m = s.model;
  const f = cabinetFrame(m, c);
  const floor = m.storeys[c.storeyId]?.elevation ?? 0;
  const plane: SurfaceView['surface']['plane'] = (p) => ({ x: toLocal(f, p).x, y: p.z - floor });
  const items = rowItems(s, row);
  const moving = placeToolOf(c.id)?.moving;
  const xs = row.pieces.flatMap((p) => [p.box.x, p.box.x + p.box.dx]);
  const top = Math.max(...row.pieces.map((p) => p.box.z + p.box.dz));
  const picked = (it: Item) => pickedBoardsOf(c.id).includes(itemPickId(m, it) ?? '');
  return {
    box: { x0: Math.min(...xs), x1: Math.max(...xs), z0: 0, z1: top },
    surface: {
      plane,
      cursor: (p, tol) => {
        if (!placeToolOf(c.id)?.pose) {
          const spot = spotInRow(s, c, row, p, tol);
          return spot && { spot, gap: null, tol };
        }
        const gap = row.gaps.find((g) => p.x > g.x0 && p.x < g.x1 && p.y > -100 && p.y < top + 100) ?? null;
        return gap && { spot: null, gap, tol };
      },
      itemAt: (p) => {
        const hit = items.find((it) => {
          const g = itemOnScreen(m, it, plane);
          const pts = g ? [...g.front, ...g.back] : [];
          const [x, y] = [pts.map((q) => q.x), pts.map((q) => q.y)];
          return (
            p.x >= Math.min(...x) && p.x <= Math.max(...x) && p.y >= Math.min(...y) && p.y <= Math.max(...y)
          );
        });
        const pick = hit && itemPickId(m, hit);
        return pick ? { pick, id: hit.id } : null;
      },
    },
    paint: (ctx, to) => {
      for (const it of items)
        if (it.id !== moving) paintItem(ctx, to, m, it, picked(it) ? 'vybrany' : 'klid');
      for (const it of items) if (picked(it) && betweenOf(it)) paintLevel(ctx, to, m, it);
      const plan = paintPlace(ctx, to, s, c.id);
      ctx.canvas.dataset['place'] = plan ? JSON.stringify(plan.mount) : '';
    },
  };
}

/** Mezera pod kurzorem nebo pod vybraným kusem. */
function activeGap(s: Session, c: Cabinet, row: Row): RowGap | null {
  const at = placeStateOf(c.id)?.at?.gap;
  if (at) return at;
  const it = rowItems(s, row).find((x) => pickedBoardsOf(c.id).includes(itemPickId(s.model, x) ?? ''));
  const ids = it && betweenOf(it)?.cabinets;
  return (ids && row.gaps.find((g) => inGap(g, ids))) ?? null;
}

/** Řada se překreslí, jen když kurzor přejde do jiné mezery, ne při každém pohybu (revize 58-1). */
function useGapHover(s: Session, id: string) {
  const under = () => placeStateOf(id)?.at?.gap?.x0 ?? null;
  const [, set] = useState(under);
  useEffect(() => s.subscribe(() => set(under())), [s, id]);
}

export function RowPicture(p: { s: Session; c: Cabinet; row: Row; at: Place; w: number }) {
  const { s, c, row, at } = p;
  useGapHover(s, c.id);
  const X = (v: number) => at.x + v * at.k;
  const on = activeGap(s, c, row);
  const xs = row.pieces.flatMap(({ box }) => [box.x, box.x + box.dx]);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const text = (v: number) => Math.round(v);
  return (
    <>
      <Floor w={p.w} y={at.y} />
      {row.pieces.map(({ cabinet: k, box }) => (
        // Vybraný je sedák nebo panel, ne skříň, u které se zakládá: všechny kusy řady vypadají stejně.
        <ElevationBody
          key={k.id}
          e={cabinetElevation(s.model, k)}
          at={{ ...at, x: X(box.x), y: at.y - k.elevation * at.k }}
          mode="front"
          legs
          cut={frontCut(s.model, k)}
        />
      ))}
      {row.gaps.map((g) => (
        <R
          key={g.x0}
          x={X(g.x0)}
          y={at.y - g.top * at.k}
          w={(g.x1 - g.x0) * at.k}
          h={g.top * at.k}
          c={placeToolOf(c.id) && g.x0 === on?.x0 ? 'd-pick' : 'd-hit'}
        />
      ))}
      {row.pieces.map(({ cabinet: k, box }) => (
        <DimH
          key={k.id}
          a={X(box.x)}
          b={X(box.x + box.dx)}
          at={at.y + 18}
          from={at.y}
          text={text(box.dx)}
          c="on2"
        />
      ))}
      {row.gaps.map((g) => (
        <DimH
          key={g.x0}
          a={X(g.x0)}
          b={X(g.x1)}
          at={at.y + 18}
          text={text(g.x1 - g.x0)}
          c={g.x0 === on?.x0 ? 'on' : 'on2'}
        />
      ))}
      <DimH a={X(x0)} b={X(x1)} at={at.y + 42} text={text(x1 - x0)} c="on2" />
    </>
  );
}

export function RowStage({ s, c, win, alien }: { s: Session; c: Cabinet; win: number; alien?: boolean }) {
  const pieces = cabinetRow(s.model, c);
  const row = { pieces, gaps: gapsIn(pieces) };
  return (
    <>
      <SurfaceStage
        s={s}
        id={c.id}
        win={win}
        testid="cab-row-stage"
        label={`Řada nábytku s kusem ${c.name || c.mark}`}
        view={rowView(s, c, row)}
        pic={(x) => <RowPicture s={s} c={c} row={row} at={x.at} w={x.w} />}
        alien={alien}
      />
      <JoinOffer s={s} id={c.id} />
    </>
  );
}
