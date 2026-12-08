// Akce s vybranými díly dělení ploch (návrh dělení ploch 3.3): společné pro info box › Plocha povrchu,
// menu pravého tlačítka a klávesy okna výkresu obkladu. Každá = jeden příkaz z registru = jeden krok Zpět.
import { faceKey, type FaceSide, type Id } from '@bim-light/core';
import type { FacePick } from '../../session/selection.ts';
import type { Session } from '../../session/session.ts';

type Face = { roomId: Id; wallId: Id; side: FaceSide };

/** Vybere díly `ids` líce (první = hlavní, ostatní pro Sloučit); prázdné = jen líc. */
export function selectParts(s: Session, f: Face, ids: readonly string[]) {
  const face: FacePick = { roomId: f.roomId, wallId: f.wallId, side: f.side };
  const [first, ...rest] = ids;
  s.selection.only('roomIds', [f.roomId]);
  s.selection.face = first ? { ...face, region: first, ...(rest.length && { parts: rest }) } : face;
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
