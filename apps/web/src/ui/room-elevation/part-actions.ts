// Akce s vybranými díly dělení ploch (návrh dělení ploch 3.3): společné pro info box › Plocha povrchu,
// menu pravého tlačítka a klávesy okna výkresu obkladu. Každá = jeden příkaz z registru = jeden krok Zpět.
import {
  divisionFor,
  faceKey,
  type ElevationDividerHit,
  type ElevationPart,
  type FaceSide,
  type Id,
  freeLineBlocked,
  type Room,
  type Wall,
} from '@bim-light/core';
import { setDivideDir } from '../../session/elevation-tools.ts';
import type { FacePick } from '../../session/selection.ts';
import type { Session } from '../../session/session.ts';

type Face = { roomId: Id; wallId: Id; side: FaceSide };

/** Výběr líce místnosti `r`; dělicí čára, která už neexistuje (Zpět, sloučení), z výběru vypadne. */
export function currentFace(s: Session, r: Room): FacePick | null {
  const f = s.selection.face;
  if (!f || f.roomId !== r.id) return null;
  if (!f.divider || divisionFor(r, f.wallId, f.side).dividers.some((d) => d.id === f.divider)) return f;
  const { divider: _gone, ...rest } = f;
  return rest;
}

/** Vybere díly `ids` líce (první = hlavní, ostatní pro Sloučit); prázdné = jen líc. */
export function selectParts(s: Session, f: Face, ids: readonly string[]) {
  const face: FacePick = { roomId: f.roomId, wallId: f.wallId, side: f.side };
  const [first, ...rest] = ids;
  s.selection.only('roomIds', [f.roomId]);
  s.selection.face = first ? { ...face, region: first, ...(rest.length && { parts: rest }) } : face;
  // Výběr na obloukové stěně: šikmý směr Dělit se vrátí na svisle (Šikmo tam nejde, tlačítko neaktivní).
  if (s.elevationEdit.divideDir === 'free' && freeBlockedOn(s)) s.elevationEdit.divideDir = 'v';
  s.changed();
}

/** Vybrané díly líce (hlavní první). */
export function selectedParts(s: Session): { face: Face; main: string; ids: string[] } | null {
  const f = s.selection.face;
  if (!f?.region) return null;
  const face = { roomId: f.roomId, wallId: f.wallId, side: f.side };
  return { face, main: f.region, ids: [f.region, ...(f.parts ?? [])] };
}

const base = (f: Face) => ({ roomId: f.roomId, surface: faceKey(f.wallId, f.side) });

/** Rozdělí hlavní vybraný díl v polovině svisle / vodorovně (čáru pak dotáhnout ve výkresu). */
export function dividePart(s: Session, dir: 'v' | 'h') {
  const x = selectedParts(s);
  if (!x) return;
  if (s.run('covering.divide', { ...base(x.face), part: x.main, dir }).ok) selectParts(s, x.face, [x.main]);
}

/** Šikmý směr na vybraném líci: důvod, proč nejde (oblouková stěna), jinak null. */
export function freeBlockedOn(s: Session): string | null {
  const f = s.selection.face;
  const el = f ? s.model.elements[f.wallId] : undefined;
  return freeLineBlocked(el?.category === 'wall' ? (el as Wall) : undefined);
}

/** Šikmo: zapne nástroj Dělit ve směru šikmo (čára dvěma body ve výkresu); na oblouku nic (tlačítko je
 * neaktivní s důvodem v bublině). */
export function divideFree(s: Session) {
  if (!selectedParts(s) || !setDivideDir(s.elevationEdit, 'free', !freeBlockedOn(s))) return;
  s.changed();
}

/** Rozdělí hlavní vybraný díl na mřížku cols × rows. */
export function gridPart(s: Session, cols: number, rows: number) {
  const x = selectedParts(s);
  if (!x || cols * rows < 2) return;
  if (s.run('covering.divideGrid', { ...base(x.face), part: x.main, cols, rows }).ok)
    selectParts(s, x.face, [x.main]);
}

/** Sloučí vybrané díly (jen sousední přes hranu – jinak příkaz odmítne a řekne proč). */
export function mergeSelected(s: Session) {
  const x = selectedParts(s);
  if (!x || x.ids.length < 2) return;
  const r = s.run('covering.mergeParts', { ...base(x.face), parts: x.ids });
  if (r.ok) selectParts(s, x.face, [r.created[0] ?? x.main]);
}

/** Zruší dělení vybraných dílů jedním příkazem = jeden krok Zpět (plocha se vrátí zónám / sousedům). */
export function unmergeSelected(s: Session) {
  const x = selectedParts(s);
  if (!x) return;
  if (s.run('covering.unmergePart', { ...base(x.face), partIds: x.ids }).ok) selectParts(s, x.face, []);
}

/** Klik do dílu: se štětcem ho obarví, jinak ho vybere (Shift přidá / ubere k výběru). */
export function clickPart(s: Session, p: ElevationPart, shift: boolean) {
  const brush = s.elevationEdit.brush;
  if (brush !== undefined && brush !== p.part.typeId)
    s.run('covering.setPart', { roomId: p.roomId, surface: p.surface, partId: p.part.id, typeId: brush });
  const f = s.selection.face;
  const same = f && f.roomId === p.roomId && f.wallId === p.wallId && f.side === p.side;
  const had = same && f.region ? [f.region, ...(f.parts ?? [])] : [];
  const ids = !shift
    ? [p.part.id]
    : had.includes(p.part.id)
      ? had.filter((x) => x !== p.part.id)
      : [...had, p.part.id];
  selectParts(s, p, ids);
}

/** Vybere dělicí čáru (VO1): panel výběru ukáže polohu a vazbu, výkres kóty, Delete ji smaže. */
export function selectDivider(s: Session, hit: ElevationDividerHit) {
  const { wallId, side } = hit.panel;
  if (!wallId || !side) return;
  s.selection.only('roomIds', [hit.roomId]);
  s.selection.face = { roomId: hit.roomId, wallId, side: side as FaceSide, divider: hit.boundary.id };
  s.changed();
}

/** Smaže vybranou dělicí čáru (sousední díly se sloučí, větší vyhraje) – jeden krok Zpět. */
export function removeSelectedDivider(s: Session): boolean {
  const f = s.selection.face;
  if (!f?.divider) return false;
  const face = { roomId: f.roomId, wallId: f.wallId, side: f.side };
  if (s.run('covering.removeDivider', { ...base(face), dividerId: f.divider }).ok) selectParts(s, face, []);
  return true;
}
