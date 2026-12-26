// Profilové dílce ve výpisu dílců (atyp A3b): každý úsek lišty = jeden řádek (truhlář řeže kusy zvlášť),
// rozvinutá délka na dlouhé straně pokosu (po oblouku a křivce + „tvar dle výkresu“), šířka × tloušťka = obalový rozměr profilu, poznámka profil a pokosy.
import type { Model } from '../model/types.ts';
import { profileSize } from '../profile/profile.ts';
import { boardDecor } from './palette.ts';
import type { PartRow } from './parts.ts';
import { profilePartSolidId } from './profile-part.ts';
import { partSegments } from './profile-part-solids.ts';
import type { Cabinet } from './types.ts';

const cutsLabel = (cuts: readonly [number, number]) => {
  const list = cuts.filter((x) => x > 0.05).map((x) => `${String(x).replace('.', ',')}°`);
  return list.length ? `pokos ${list.join(' / ')}` : '';
};

/** „kužel na 30 mm“: šířka nohy u podlahy. */
const taperLabel = (k: number, z: { width: number; height: number }) =>
  `kužel na ${String(Math.round(k * Math.max(z.width, z.height) * 10) / 10).replace('.', ',')} mm`;

/** Řádky profilových dílců; stejné nohy a luby stolu (A4, klíč `table:`) sečtené do jednoho řádku. */
export function profilePartRows(model: Model, c: Cabinet, from: number): PartRow[] {
  const rows = new Map<string, PartRow>();
  for (const r of partRows(model, c)) {
    const key = r.same
      ? `${r.row.name}|${r.row.length}|${r.row.materialId}|${r.row.note}`
      : r.row.boardIds[0];
    const was = rows.get(key as string);
    rows.set(
      key as string,
      was ? { ...was, count: was.count + 1, boardIds: [...was.boardIds, ...r.row.boardIds] } : r.row,
    );
  }
  return [...rows.values()].map((r, i) => ({ ...r, position: from + i + 1 }));
}

function partRows(model: Model, c: Cabinet): { row: PartRow; same: boolean }[] {
  return (c.profileParts ?? []).flatMap((part) => {
    const p = model.profiles[part.profileId];
    if (!p) return [];
    const size = profileSize(p);
    const spec = c.roles[part.role];
    const materialId = part.materialId ?? spec?.materialId ?? null;
    const segs = partSegments(part, p);
    const same = !!part.gen?.startsWith('table:') && segs.length === 1;
    return segs.map((s) => ({
      same,
      row: {
        position: 0,
        name: segs.length > 1 ? `${part.name} ${s.index + 1}` : part.name,
        role: part.role,
        materialId,
        material: (materialId && model.materials[materialId]?.name) || '',
        decor: boardDecor(model, c, part),
        edge: '',
        length: s.length,
        width: size.height,
        thickness: size.width,
        count: 1,
        clipped: false,
        boardIds: [profilePartSolidId(part.id, s.index)],
        note: [
          `profil ${p.name}`,
          part.taper && taperLabel(part.taper, size),
          cutsLabel(s.cuts),
          s.ring && 'uzavřená',
          s.curved && 'tvar dle výkresu',
        ]
          .filter(Boolean)
          .join('; '),
      },
    }));
  });
}
