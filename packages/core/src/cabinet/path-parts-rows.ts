// Ohýbané desky a lamely ve výpisu dílců (atyp A3d, navrh-atyp-a3d kap. 6): každý kus ohýbané desky řádek
// (rovný z desky role, ohýbaný z materiálu ohybu s poznámkou R / úhel / líce, „tvar dle výkresu“); lamely
// po typech (profil × délka × počet, rozteč, běžné metry, nákup); podklad pás s plochou v m².
import { decimalText } from '../geometry/round.ts';
import { catalogInProject, catalogMaterial } from '../material/catalog.ts';
import type { Model } from '../model/types.ts';
import { profileSize } from '../profile/profile.ts';
import { BEND_NAMES, bentPieces, bentSolidId, type BentBoard } from './bent-board.ts';
import { boardDecor, boardEdge, CABINET_PALETTE } from './palette.ts';
import type { PartRow } from './parts.ts';
import { slatLayoutOf, slatSolidId, slatSupply, type SlatClad } from './slat-clad.ts';
import type { Cabinet } from './types.ts';

const num = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');
const matName = (m: Model, id: string | null) => (id && m.materials[id]?.name) || '';

function bentRows(m: Model, c: Cabinet, b: BentBoard, next: () => number): PartRow[] {
  const pieces = bentPieces(c, b);
  // Dekor a hrana podle vlastního materiálu desky (bílá deska s rolí v dubu = bílá); ohýbaný kus se
  // povrchově upraví stejně jako rovné (mezery recepce 3, bod 2).
  const face = { role: b.role, materialId: b.materialId ?? null };
  const [decor, edge] = [boardDecor(m, c, face), boardEdge(m, c, face)];
  return pieces.map((p) => {
    const bent = p.kind === 'bent';
    const layers =
      b.bend.layers > 1 ? `${b.bend.layers} × ${num(b.thickness / b.bend.layers)}` : num(b.thickness);
    const note = bent
      ? [
          `${BEND_NAMES[b.bend.kind]} ${layers}`,
          p.radius !== null && `R ${num(p.radius)} / ${num(p.angle ?? 0)}°`,
          `vnější líc ${num(p.outer)}, vnitřní ${num(p.inner)}`,
          'tvar dle výkresu',
          ...p.warnings,
        ]
      : p.warnings;
    return {
      position: next(),
      name: pieces.length > 1 ? `${b.name} ${p.index + 1}` : b.name,
      role: b.role,
      materialId: p.materialId,
      material: matName(m, p.materialId),
      decor,
      edge,
      length: p.length,
      width: b.height,
      thickness: b.thickness,
      count: 1,
      clipped: false,
      boardIds: [bentSolidId(b.id, p.index)],
      note: note.filter(Boolean).join('; '),
    };
  });
}

/** Dekor lamel: vlastní materiál lamel (dřevo, dýha…) se jmenuje podle materiálu, jinak dekor role. */
function slatDecor(m: Model, c: Cabinet, s: SlatClad, materialId: string | null): string {
  const roleDecor = c.roles[s.role]?.decor ?? '';
  if (s.materialId === undefined || !materialId) return roleDecor;
  const hit = CABINET_PALETTE.find((p) => {
    const e = catalogMaterial(p.key);
    return e && catalogInProject(m, e)?.id === materialId;
  });
  return hit?.decor ?? m.materials[materialId]?.name ?? roleDecor;
}

function slatRows(m: Model, c: Cabinet, s: SlatClad, next: () => number): PartRow[] {
  const r = slatLayoutOf(m, c, s);
  const prof = m.profiles[s.profileId];
  if (!r || !prof) return [];
  const size = profileSize(prof);
  const materialId = s.materialId !== undefined ? s.materialId : (c.roles[s.role]?.materialId ?? null);
  const n = r.positions.length;
  const bm = (n * s.height) / 1000;
  const slats: PartRow = {
    position: next(),
    name: `${s.name} – lamela`,
    role: s.role,
    materialId,
    material: matName(m, materialId),
    decor: slatDecor(m, c, s, materialId),
    edge: '',
    length: s.height,
    width: size.width,
    thickness: size.height,
    count: n,
    clipped: false,
    boardIds: r.positions.map((_, i) => slatSolidId(s.id, i + 1)),
    note: [
      `profil ${prof.name}`,
      `rozteč ${num(r.pitch)}`,
      `celkem ${num(bm)} bm`,
      slatSupply(r, s),
      ...r.warnings,
    ]
      .filter(Boolean)
      .join('; '),
  };
  if (!s.backing || s.backing.thickness <= 0) return [slats];
  const bid = s.backing.materialId ?? null;
  const area = (r.backingLength * s.height) / 1e6;
  const felt: PartRow = {
    position: next(),
    name: `${s.name} – podklad`,
    role: s.role,
    materialId: bid,
    material: matName(m, bid),
    decor: '',
    edge: '',
    length: Math.round(r.backingLength * 10) / 10,
    width: s.height,
    thickness: s.backing.thickness,
    count: 1,
    clipped: false,
    boardIds: [slatSolidId(s.id, 'felt')],
    note: `${s.backing.kind === 'felt' ? 'filc' : 'deska'} ${decimalText(area, 2)} m²`,
  };
  return [slats, felt];
}

export function pathPartRows(m: Model, c: Cabinet, from: number): PartRow[] {
  let n = from;
  const next = () => ++n;
  return [
    ...(c.bentBoards ?? []).flatMap((b) => bentRows(m, c, b, next)),
    ...(c.slatClads ?? []).flatMap((s) => slatRows(m, c, s, next)),
  ];
}
