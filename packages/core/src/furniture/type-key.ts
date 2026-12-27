// Klíč shody skříní (označení po druzích, STAV-interier „Označení po druzích“): dvě skříně jsou stejné, když by
// je truhlář vyrobil podle jednoho výkresu. Staví na otisku obsahu (atyp-library/content-hash.ts), ale nesmí
// záležet na tom, jak skříň vznikla: id a pořadí dílců, zámky, zapsané výchozí hodnoty a smazané klíče se
// neporovnávají. Šikmina se bere skutečná (podle střechy i ruční) – seříznutá skříň je jiný výrobek.
import { cabinetBody } from '../cabinet/body.ts';
import { legRows, legsAt } from '../cabinet/legs.ts';
import { slopeFromRoof, slopeOf } from '../cabinet/slope.ts';
import { laidSpaces } from '../cabinet/spaces.ts';
import { BOARD_ROLES, type BoardRole, type Cabinet, type CabinetSpace } from '../cabinet/types.ts';
import type { FurnitureAssembly } from '../furniture-assembly/types.ts';
import type { Id } from '../ids/index.ts';
import { itemHostId } from '../item/host-id.ts';
import type { Item } from '../item/types.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { allRoofs } from '../roof/queries.ts';
import { fingerprint } from '../standards/fingerprint.ts';

/** Údaje bez vlivu na výrobek: identita, název, zámky, pracovní kresby Editoru 2D a původ (výřez od předmětu). */
const SKIP = new Set([
  'id',
  'name',
  'gen',
  'locked',
  'hold',
  'outlineBlockId',
  'pathBlockId',
  'source',
  'floorZ',
]);

type Refs = ReadonlyMap<string, string>;

/** Hodnota bez identity, čísla na 0,01 mm; odkazy na dílce a skříně (`refs`) podle obsahu, ne podle id. */
function plain(v: unknown, refs: Refs, keepId = false): unknown {
  if (typeof v === 'number') return Math.round(v * 100) / 100 + 0;
  if (typeof v === 'string') return refs.get(v) ?? v;
  if (Array.isArray(v)) return v.map((x) => plain(x, refs));
  if (!v || typeof v !== 'object') return v;
  return Object.fromEntries(
    Object.entries(v)
      .filter(([k]) => !SKIP.has(k) || (keepId && k === 'id'))
      .map(([k, x]) => [k, plain(x, refs, k === 'host')]),
  );
}

const NO_REFS: Refs = new Map();
const print = (v: unknown, refs: Refs = NO_REFS) => fingerprint(plain(v, refs));
const prints = (list: readonly unknown[] | undefined, refs: Refs) =>
  (list ?? []).map((x) => print(x, refs)).sort();

/** Obsah přihrádky s vyplněnými výchozími hodnotami (zapsaná výchozí = chybějící). */
function space(p: CabinetSpace, refs: Refs) {
  const { hinge, overlay, drawers, drawerHeights, drawerDepth, rails, handle, pullOuts, ...rest } = p;
  const closed = p.front !== 'none';
  const drawer = p.front === 'drawers';
  return plain(
    {
      ...rest,
      pullOuts: pullOuts || undefined,
      hinge: p.front === 'door' ? (hinge ?? 'left') : undefined,
      overlay: closed ? (overlay ?? 'full') : undefined,
      drawers: drawer ? (drawers ?? 3) : undefined,
      drawerHeights: drawer ? drawerHeights : undefined,
      drawerDepth: drawer ? drawerDepth : undefined,
      handle: closed ? handle : undefined,
      rails: prints(rails, refs),
    },
    refs,
  );
}

/** Odkazy uvnitř skříně: id dílce → otisk dílce, id přihrádky → její poloha ve skříni. */
function innerRefs(c: Cabinet, spaces: ReturnType<typeof laidSpaces>['spaces']): Map<string, string> {
  const refs = new Map<string, string>();
  for (const b of [...c.boards, ...(c.bentBoards ?? [])]) refs.set(b.id, `d:${print(b)}`);
  for (const s of spaces) if (s.panel.id) refs.set(s.panel.id, `p:${print(s.rect)}`);
  return refs.set(c.id, 'c');
}

/** Nožky, jak se vyrobí (osy, průměr, řada a klipy): zapsaná výchozí hodnota = pravidlo; lišta je mezi dílci. */
function legsKey(c: Cabinet) {
  const l = legsAt(c);
  return l ? [l.points, l.diameter, legRows(c).map((r) => [r.name, r.count])] : undefined;
}

function corpusOf(c: Cabinet) {
  if (!c.corpus) return undefined;
  // Police a dvířka korpusu jsou jen poslední použité hodnoty pomůcky – platí přihrádky a dílce.
  const { shelves: _s, doors: _d, hinge: _h, legs: _l, plinthStyle, fillers, ...rest } = c.corpus;
  const fill = Object.fromEntries(Object.entries(fillers ?? {}).filter(([, v]) => v));
  // Bez soklu (závěsná skříňka) druh soklu nic neznamená.
  const style = rest.plinth > 0 ? (plinthStyle ?? 'recessed') : undefined;
  return { ...rest, plinthStyle: style, legs: legsKey(c), fillers: fill };
}

/** Role, kterou skříň opravdu používá: některý díl ji nese, nebo podle ní vzniká bez dílce v seznamu. */
function usedRoles(c: Cabinet): BoardRole[] {
  const { roles: _r, ...body } = cabinetBody(c);
  const text = JSON.stringify(body);
  const table = !!c.table;
  const also: Partial<Record<BoardRole, boolean>> = {
    carcass: true,
    // Sklo dvířek a výplní nese styl čela, ne dílec.
    glass: /"(style|styleId|frontStyle)":/.test(text) || !!c.sliding,
    mirror: !!c.sliding,
    door: !!c.sliding,
    tableTop: table,
    // Podnož a vlastní díly z typu bez materiálu berou materiál podnože.
    base: table || text.includes('"typeId"'),
  };
  return BOARD_ROLES.filter((r) => also[r] || text.includes(`"role":"${r}"`));
}

/** Materiály a tloušťky jen použitých rolí: sklo u skříně bez skla ji od stejné skříně neodliší. */
const rolesKey = (c: Cabinet) => Object.fromEntries(usedRoles(c).map((r) => [r, c.roles[r]]));

interface OwnKey {
  readonly key: string;
  readonly refs: Refs;
}
const ownKeys = new WeakMap<Cabinet, OwnKey>();

/** Otisk samotné skříně bez šikminy a vložených kusů; skříň je neměnná, počítá se jednou. */
function ownKey(c: Cabinet): OwnKey {
  const have = ownKeys.get(c);
  if (have) return have;
  const {
    boards,
    corpus: _c,
    spaces: _s,
    fittings,
    profileParts,
    bentBoards,
    slatClads,
    slope: _sl,
    removed: _r,
    plinthShared: _p,
    shared: _sh,
    kind,
    roles: _ro,
    ...rest
  } = cabinetBody(c);
  const laid = laidSpaces(c).spaces;
  const refs = innerRefs(c, laid);
  const key = fingerprint([
    plain({ ...rest, roles: rolesKey(c) }, refs),
    kind ?? 'cabinet',
    plain(corpusOf(c), refs),
    prints(boards, refs),
    laid.map((x) => fingerprint([space(x.panel, refs), plain(x.rect, refs)])).sort(),
    [fittings, profileParts, bentBoards, slatClads].map((l) => prints(l, refs)),
  ]);
  const own = { key, refs };
  ownKeys.set(c, own);
  return own;
}

/** Skutečná šikmina: ruční nebo podle střechy nad skříní; null = skříň není seříznutá. */
function slopeKey(m: Model, c: Cabinet, roofs: boolean): unknown {
  const s = slopeOf(c);
  const cut = s.manual ?? (roofs ? slopeFromRoof(m, c) : null);
  return cut && { ...cut, cover: s.cover, board: s.cover && c.roles.cover };
}

/** Kus v přihrádce nebo na dílci: typ, parametry a místo ve skříni (cestu nahradí poloha přihrádky). */
function hostedKey(it: Item, refs: Refs): string {
  const mount = it.mount && 'path' in it.mount && it.mount.space ? { ...it.mount, path: null } : it.mount;
  return print([it.typeId, it.params, !!it.mirrored, mount], refs);
}

/** Klíče shody všech skříní (id → klíč); stejný klíč = stejná skříň. Počítá se jednou pro model. */
export const cabinetTypeKeys = modelMemo(
  () => '',
  (m: Model): ReadonlyMap<Id, string> => {
    const hosted = new Map<Id, Item[]>();
    for (const it of Object.values(m.items ?? {})) {
      const host = itemHostId(it);
      if (host && m.cabinets[host]) hosted.set(host, [...(hosted.get(host) ?? []), it]);
    }
    const roofs = allRoofs(m).length > 0;
    return new Map(
      Object.values(m.cabinets ?? {}).map((c) => {
        const { key, refs } = ownKey(c);
        const items = (hosted.get(c.id) ?? []).map((it) => hostedKey(it, refs)).sort();
        const slope = slopeKey(m, c, roofs);
        return [c.id, slope || items.length ? fingerprint([key, slope, items]) : key];
      }),
    );
  },
);

const round = (n: number) => Math.round(n) + 0;

/** Klíč sestavy: kusy se vzájemnou polohou, společné díly a pracovní desky na nich. `ordered` = členové. */
export function assemblyTypeKey(m: Model, a: FurnitureAssembly, ordered: readonly Cabinet[]): string {
  const keys = cabinetTypeKeys(m);
  const first = ordered[0];
  if (!first) return a.id;
  const t = (-first.angle * Math.PI) / 180;
  const at = (p: { x: number; y: number }) => {
    const [x, y] = [p.x - first.position.x, p.y - first.position.y];
    return [round(x * Math.cos(t) - y * Math.sin(t)), round(x * Math.sin(t) + y * Math.cos(t))];
  };
  const turn = (deg: number) => round((((deg - first.angle) % 360) + 360) % 360) % 360;
  const refs = new Map(ordered.map((c, i) => [c.id, `k${i}`] as const));
  const shared = Object.values(m.cabinets).filter((c) => c.shared?.assemblyId === a.id);
  const pieces = [...ordered, ...shared].map((c) =>
    fingerprint([
      keys.get(c.id),
      c.shared?.kind,
      at(c.position),
      round(c.elevation - first.elevation),
      turn(c.angle),
    ]),
  );
  const tops = Object.values(m.worktops)
    .filter((w) => w.cabinetIds.length && w.cabinetIds.every((id) => refs.has(id)))
    .map((w) =>
      print(
        {
          on: w.cabinetIds,
          size: [w.thickness, w.overhang, w.joints, w.materialId],
          corners: w.corners ?? [],
          junctions: w.junctions ?? [],
          cutouts: (w.cutouts ?? []).map(({ id: _i, source: _s, x, y, angle, ...o }) => [
            o,
            at({ x, y }),
            turn(angle),
          ]),
        },
        refs,
      ),
    );
  return fingerprint([pieces.sort(), tops.sort()]);
}
