// Předstěna ve výkresu obkladu (docs/navrh-zarizovaci-predmety.md kap. 5, Z4): se stěnou za ní tvoří jeden pohled. Její
// líc je překryvný panel na místě té stěny – bez vlastního písmene, kót a výřezu –, boky a polička se jen počítají.
import type { FaceSide } from '../covering/types.ts';
import type { FaceRun } from '../covering/faces.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { PanelBox, RoomElevationPanel } from './panels.ts';

/** Předstěna před stěnou panelu: kde na ní začíná a kam sahá. */
export interface PanelFront {
  readonly wallId: Id;
  readonly key: string;
  readonly u0: number;
  readonly length: number;
  /** Horní hrana v rovině panelu (mm nad čistou podlahou). */
  readonly top: number;
  readonly planMark: { readonly at: Vec2; readonly inward: Vec2 };
}

/** Panel líce předstěny a úsek stěny, před kterým stojí. */
export interface FrontPart {
  readonly panel: RoomElevationPanel;
  readonly run: FaceRun;
  readonly host: string;
}

/** Přidá předstěny za panely svých stěn. */
export function withFronts(
  walls: readonly { readonly panel: RoomElevationPanel; readonly run: FaceRun }[],
  fronts: readonly FrontPart[],
): RoomElevationPanel[] {
  return walls.flatMap(({ panel, run }) => {
    const mine = fronts.filter((f) => {
      const u = run.uOf(f.run.at(f.run.length / 2).point);
      return f.host === `${panel.wallId}:${panel.side}` && u > 0 && u < run.length;
    });
    if (!mine.length) return [panel];
    const placed = mine.map((f) => ({ ...f, u0: run.uOf(f.run.at(0).point) }));
    return [
      {
        ...panel,
        fronts: placed.map(({ panel: p, run: r, u0 }): PanelFront => ({
          ...{ wallId: p.wallId ?? '', key: p.key, u0, length: r.length, top: p.box.v1 },
          planMark: p.planMark ?? { at: r.at(r.length / 2).point, inward: { x: 0, y: 0 } },
        })),
      },
      ...placed.map(({ panel: p, u0 }) => ({ ...p, front: panel.key, dx: panel.dx + u0, dy: panel.dy })),
    ];
  });
}

/** Panely jedné stěny; líc předstěny patří k pohledu na stěnu za ní, zadaný líc je první. */
export function facePanels(panels: readonly RoomElevationPanel[], face: string): RoomElevationPanel[] {
  const own = panels.filter((p) => `${p.wallId}:${p.side}` === face);
  const keys = new Set(own.map((p) => p.front ?? p.key));
  const view = panels.filter((p) => keys.has(p.key) || (p.front && keys.has(p.front)));
  return [...view.filter((p) => own.includes(p)), ...view.filter((p) => !own.includes(p))];
}

/** Rozmístění pohledů `place` platí i pro předstěny: posunou se se svou stěnou a s ní i zmizí. */
export function placeWithFronts(
  panels: readonly RoomElevationPanel[],
  place: (views: RoomElevationPanel[]) => RoomElevationPanel[],
): RoomElevationPanel[] {
  const views = panels.filter((p) => !p.front);
  const placed = place(views);
  if (views.length === panels.length) return placed;
  const was = new Map(views.map((p) => [p.key, p]));
  const now = new Map(placed.map((p) => [p.key, p]));
  return panels.flatMap((p) => {
    if (!p.front) return now.get(p.key) ?? [];
    const [a, b] = [was.get(p.front), now.get(p.front)];
    return a && b ? [{ ...p, dx: p.dx + b.dx - a.dx, dy: p.dy + b.dy - a.dy }] : [];
  });
}

/** Pohledy bez překryvů (výřezy, písmena, kóty). */
export const viewsOnly = (panels: readonly RoomElevationPanel[]): RoomElevationPanel[] =>
  panels.filter((p) => !p.front);

/** Panely jen zadaného líce, bez stěny za předstěnou a bez předstěn před ním. */
export const ownPanels = (panels: readonly RoomElevationPanel[], wallId: Id, side: FaceSide) =>
  panels.filter((p) => p.wallId === wallId && p.side === side);

/** Předstěny před stěnou panelu. */
export const frontsOf = (panels: readonly RoomElevationPanel[], p: RoomElevationPanel) =>
  panels.filter((x) => x.front === p.key);

/** Pořadí pro zásah myší: předstěna je blíž než stěna za ní. */
export const hitOrder = (panels: readonly RoomElevationPanel[]): RoomElevationPanel[] => [
  ...panels.filter((p) => p.front),
  ...viewsOnly(panels),
];

const inBox = (b: PanelBox, q: Vec2) => q.x > b.u0 && q.x < b.u1 && q.y > b.v0 && q.y < b.v1;

/** Je bod výkresu na předstěně? Co leží na stěně za ní, tam nejde chytit. */
export const frontAt = (panels: readonly RoomElevationPanel[], at: Vec2): RoomElevationPanel | undefined =>
  panels.find((p) => p.front && inBox(p.box, { x: at.x - p.dx, y: at.y - p.dy }));

/** Panely, které jde v bodě chytit: na předstěně jen ona, jinak všechny. */
export function reachable(panels: readonly RoomElevationPanel[], at: Vec2): RoomElevationPanel[] {
  const front = frontAt(panels, at);
  return front ? [front] : hitOrder(panels);
}
