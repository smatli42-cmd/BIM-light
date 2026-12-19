// Pult z vymyšleného výkresu PM4 (test-pdf-pm4.ts) postavený jen voláními command_run – jako by ho stavěla AI:
// deska 3000 × 700 × 25 s rohem R 100, boky 18 pod deskou, 14 lamel 20 × 40 v rozteči 200 před čelem.
type Obj = Record<string, unknown>;
/** command_run: vrátí JSON odpovědi (u zápisu { created, diff… }); chyba = výjimka. */
export type RunFn = (name: string, args: Obj) => Promise<Obj>;

const Q = Math.tan(Math.PI / 8);

interface Board {
  id: string;
  orientation: string;
  z?: number;
}

/** Lamely: x a jméno. */
export const pm4Slats = () =>
  Array.from({ length: 14 }, (_, i) => ({ name: `lamela ${i + 1}`, x: 160 + i * 200 }));

/** Postaví pult (výchozí v bodě 0 / 0, nenatočený); vrací id skříně. */
export async function buildPm4Counter(
  run: RunFn,
  opts: { leftX?: number; point?: Obj; angle?: number } = {},
) {
  const storeys = (await run('storey.list', {})) as unknown as { id: string }[];
  const made = await run('cabinet.create', {
    storeyId: storeys[0]?.id,
    point: opts.point ?? { x: 0, y: 0 },
    ...(opts.angle && { angle: opts.angle }),
    ...{ width: 3000, height: 750, depth: 700, plinth: 0, shelves: 0, doors: 0 },
  });
  const cabinetId = (made['created'] as string[])[0] as string;
  const edges = (await run('cabinet.boardEdges', { cabinetId }))['boards'] as Board[];
  const top = edges
    .filter((b) => b.orientation === 'flat')
    .sort((a, b) => (b.z ?? 0) - (a.z ?? 0))[0] as Board;
  await run('cabinet.deleteBoards', { cabinetId, boardIds: edges.filter((b) => b !== top).map((b) => b.id) });
  const desk = { x: 0, y: 0, z: 725, length: 3000, width: 700, thickness: 25 };
  await run('cabinet.setBoard', { cabinetId, boardId: top.id, name: 'deska', ...desk });
  const contour = {
    points: [
      { x: 0, y: 100 },
      { x: 100, y: 0 },
      { x: 3000, y: 0 },
      { x: 3000, y: 700 },
      { x: 0, y: 700 },
    ],
    bulges: [Q, 0, 0, 0, 0],
  };
  await run('cabinet.setBoardOutline', { cabinetId, boardId: top.id, contour });
  const add = (p: Obj) => run('cabinet.addBoard', { cabinetId, role: 'carcass', ...p });
  const side = { orientation: 'side', y: 100, length: 550, width: 725, thickness: 18 };
  await add({ name: 'bok levý', x: opts.leftX ?? 0, ...side });
  await add({ name: 'bok pravý', x: 2982, ...side });
  for (const s of pm4Slats())
    await add({ ...s, orientation: 'front', y: -40, z: 50, length: 20, width: 650, thickness: 40 });
  return cabinetId;
}

/** Id dílů skříně podle jména (dotaz element.outline2d). */
export async function partIds(run: RunFn, cabinetId: string): Promise<Map<string, string>> {
  const r = await run('element.outline2d', { elementIds: [cabinetId], view: 'front' });
  const parts = (r['elements'] as { parts: { partId: string; name: string }[] }[])[0]?.parts ?? [];
  return new Map(parts.map((p) => [p.name, p.partId]));
}
