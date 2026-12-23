// Společné části AI scénářů (testy): start projektu, místnost řetězem, řádky dotazů.
import { aiClient } from '../testing/ai-client.ts';

export interface Info {
  storeys: { id: string }[];
  wallTypes: { id: string; name: string; thickness: number }[];
  views: { id: string }[];
}
export interface WallRow {
  id: string;
  length: number;
  thickness: number;
  status?: string;
  ends: { start: string; end: string };
  connections: { own: string; otherWallId: string; other: string }[];
}
export interface DimRow {
  id: string;
  value: number;
}

/** Hodnota, která v testu musí existovat. */
export function must<T>(v: T | undefined): T {
  if (v === undefined) throw new Error('Chybí očekávaná hodnota');
  return v;
}

export function start() {
  const ai = aiClient();
  const info = ai.call<Info>('project.info');
  const storeyId = must(info.storeys[0]).id;
  const typeId = must(info.wallTypes.find((t) => t.name === 'Zdivo 300')).id;
  const viewId = must(info.views[0]).id;
  return { ai, storeyId, typeId, viewId };
}

/** Místnost 6000 × 4000 po vnitřním líci, po směru hodin (tloušťka ven). Vrací [levá, horní, pravá, spodní]. */
export function room(c: ReturnType<typeof start>) {
  const points = [
    { x: 0, y: 0 },
    { x: 0, y: 4000 },
    { x: 6000, y: 4000 },
    { x: 6000, y: 0 },
  ];
  return c.ai.call<string[]>('wall.chain', { storeyId: c.storeyId, typeId: c.typeId, points, closed: true });
}

export const row = (rows: WallRow[], id: string) => must(rows.find((r) => r.id === id));

/** Skupina jen z nábytku pro scénáře (group.create ji odmítne): založí se se stěnou-kotvou a ta se odebere. */
export function furnitureGroup(c: ReturnType<typeof start>, memberIds: readonly string[], name?: string) {
  const [anchor] = c.ai.call<string[]>('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.typeId,
    points: [
      { x: -9000, y: -9000 },
      { x: -8000, y: -9000 },
    ],
  });
  const made = c.ai.call<string[]>('group.create', {
    memberIds: [...memberIds, must(anchor)],
    ...(name ? { name } : {}),
  });
  c.ai.call('group.setMembers', { groupId: made[0], remove: [anchor] });
  return made;
}

/** Hodnota položky kresby z dotazu display.items. */
export interface ItemRow {
  key: string;
  visible: boolean;
  modified: boolean;
  options: Record<string, { value: unknown }>;
  why: { visible: { level: number; source: string } };
}

/** Řádek položky kresby ve stylu nebo pohledu. */
export const itemRow = (
  c: ReturnType<typeof start>,
  target: { styleId: string } | { viewId: string },
  key: string,
): ItemRow => must(c.ai.call<{ items: ItemRow[] }>('display.items', target).items.find((i) => i.key === key));

/** Styl pohledu, se kterým scénář začíná. */
export const viewStyle = (c: ReturnType<typeof start>) =>
  c.ai.call<{ target: { styleId: string } }>('display.items', { viewId: c.viewId }).target;
