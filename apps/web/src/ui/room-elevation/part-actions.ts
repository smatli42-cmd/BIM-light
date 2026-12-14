// Akce s vybranými díly dělení ploch (návrh dělení ploch 3.3): společné pro info box › Plocha povrchu,
// menu pravého tlačítka a klávesy okna výkresu obkladu. Každá = jeden příkaz z registru = jeden krok Zpět.
import {
  divisionAt,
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

/** Plocha dělení: líc stěny (wallId + side), nebo podlaha / strop (`surface` = floor / ceiling, D3b). */
export type PartFace = { roomId: Id; wallId?: Id | undefined; side?: FaceSide | undefined; surface?: string };

const isFlat = (k: string | undefined): k is 'floor' | 'ceiling' => k === 'floor' || k === 'ceiling';

/** Klíč plochy dělení (`wallId:strana`, `floor`, `ceiling`). */
export const surfaceOf = (f: PartFace): string =>
  isFlat(f.surface) ? f.surface : faceKey(f.wallId as Id, f.side as FaceSide);

/** Plocha z klíče (pro výběr). */
const faceOfKey = (roomId: Id, key: string, wallId?: Id, side?: FaceSide): PartFace =>
  isFlat(key) ? { roomId, surface: key } : { roomId, wallId, side };

/** Výběr líce místnosti `r`; dělicí čára, která už neexistuje (Zpět, sloučení), z výběru vypadne. */
export function currentFace(s: Session, r: Room): FacePick | null {
  const f = s.selection.face;
  if (!f || f.roomId !== r.id) return null;
  if (!f.divider || divisionFor(r, f.wallId, f.side).dividers.some((d) => d.id === f.divider)) return f;
  const { divider: _gone, ...rest } = f;
  return rest;
}

/** Vybraná podlaha / strop místnosti `r` (D3b); čára, která už neexistuje, z výběru vypadne. */
export function currentFlat(s: Session, r: Room) {
  const f = s.selection.flat;
  if (!f || f.roomId !== r.id) return null;
  if (!f.divider || divisionAt(r, f.place).dividers.some((d) => d.id === f.divider)) return f;
  const { divider: _gone, ...rest } = f;
  return rest;
}

/** Vybere díly `ids` plochy (první = hlavní, ostatní pro Sloučit); prázdné = jen líc (u podlahy nic). */
export function selectParts(s: Session, f: PartFace, ids: readonly string[]) {
  const [first, ...rest] = ids;
  const more = rest.length ? { parts: rest } : {};
  s.selection.only('roomIds', [f.roomId]);
  if (isFlat(f.surface)) {
    s.selection.flat = first ? { roomId: f.roomId, place: f.surface, region: first, ...more } : null;
    s.selection.face = null;
    return s.changed();
  }
  const face: FacePick = { roomId: f.roomId, wallId: f.wallId as Id, side: f.side as FaceSide };
  s.selection.face = first ? { ...face, region: first, ...more } : face;
  // Výběr na obloukové stěně: šikmý směr Dělit se vrátí na svisle (Šikmo tam nejde, tlačítko neaktivní).
  if (s.elevationEdit.divideDir === 'free' && freeBlockedOn(s)) s.elevationEdit.divideDir = 'v';
  s.changed();
}

/** Vybrané díly líce, podlahy nebo stropu (hlavní první). */
export function selectedParts(s: Session): { face: PartFace; main: string; ids: string[] } | null {
  const l = s.selection.flat;
  if (l?.region)
    return {
      face: { roomId: l.roomId, surface: l.place },
      main: l.region,
      ids: [l.region, ...(l.parts ?? [])],
    };
  const f = s.selection.face;
  if (!f?.region) return null;
  const face = { roomId: f.roomId, wallId: f.wallId, side: f.side };
  return { face, main: f.region, ids: [f.region, ...(f.parts ?? [])] };
}

const base = (f: PartFace) => ({ roomId: f.roomId, surface: surfaceOf(f) });

/** Rozdělí hlavní vybraný díl v polovině svisle / vodorovně (čáru pak dotáhnout ve výkresu). */
export function dividePart(s: Session, dir: 'v' | 'h') {
  const x = selectedParts(s);
  if (!x) return;
  if (s.run('covering.divide', { ...base(x.face), part: x.main, dir }).ok) selectParts(s, x.face, [x.main]);
}

/** Šikmý směr na vybraném líci: důvod, proč nejde (oblouková stěna), jinak null. */
export function freeBlockedOn(s: Session): string | null {
  if (s.selection.flat) return null;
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
export function clickPart(s: Session, p: ElevationPart, shift: boolean, brushOn = true) {
  const brush = brushOn ? s.elevationEdit.brush : undefined;
  if (brush !== undefined && brush !== p.part.typeId)
    s.run('covering.setPart', { roomId: p.roomId, surface: p.surface, partId: p.part.id, typeId: brush });
  const x = selectedParts(s);
  const same = x && x.face.roomId === p.roomId && surfaceOf(x.face) === p.surface;
  const had = same ? x.ids : [];
  const ids = !shift
    ? [p.part.id]
    : had.includes(p.part.id)
      ? had.filter((x) => x !== p.part.id)
      : [...had, p.part.id];
  selectParts(s, faceOfKey(p.roomId, p.surface, p.wallId, p.side), ids);
}

/** Vybere dělicí čáru (VO1): panel výběru ukáže polohu a vazbu, výkres kóty, Delete ji smaže. */
export function selectDivider(s: Session, hit: ElevationDividerHit) {
  const { wallId, side } = hit.panel;
  const divider = hit.boundary.id;
  s.selection.only('roomIds', [hit.roomId]);
  if (isFlat(hit.surface)) s.selection.flat = { roomId: hit.roomId, place: hit.surface, divider };
  else if (wallId && side) s.selection.face = { roomId: hit.roomId, wallId, side, divider };
  else return;
  s.changed();
}

/** Vybraná dělicí čára (líc, podlaha, strop): plocha a id, nebo null. */
export function selectedDivider(s: Session): { face: PartFace; divider: string } | null {
  const l = s.selection.flat;
  if (l?.divider) return { face: { roomId: l.roomId, surface: l.place }, divider: l.divider };
  const f = s.selection.face;
  return f?.divider
    ? { face: { roomId: f.roomId, wallId: f.wallId, side: f.side }, divider: f.divider }
    : null;
}

/** Smaže vybranou dělicí čáru (sousední díly se sloučí, větší vyhraje) – jeden krok Zpět. */
export function removeSelectedDivider(s: Session): boolean {
  const x = selectedDivider(s);
  if (!x) return false;
  if (s.run('covering.removeDivider', { ...base(x.face), dividerId: x.divider }).ok)
    selectParts(s, x.face, []);
  return true;
}
