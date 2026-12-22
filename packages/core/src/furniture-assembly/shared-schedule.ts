// Společné díly ve výpisu nábytku (A5c, akceptační list 2, 6, Rozhodl Code A5c-4, A5c-5): řádek pod členy
// sestavy, u čalounění údaje pro čalouníka (podklad, pěna, potah v m², zaoblení) a upozornění na desku
// delší než 2800 mm (nutný spoj). Plocha potahu = líc + obvodové boky (podklad + pěna) – Rozhodl Code A5c-6.
import { boardBox } from '../cabinet/frame.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import type { Model } from '../model/types.ts';
import type { ScheduleRow } from '../schedule/types.ts';
import { railMeters } from './plinth-legs.ts';
import { paramsOf } from './shared-params.ts';
import { MAX_BOARD_LENGTH } from './types.ts';

const mm = (v: number) => String(Math.round(v));
const m2 = (v: number) => (v / 1e6).toLocaleString('cs-CZ', { maximumFractionDigits: 2 });

const matOf = (m: Model, c: Cabinet, b: Board | undefined) => {
  const id = b?.materialId ?? (b ? c.roles[b.role]?.materialId : null);
  return id ? (m.materials[id]?.name ?? '') : '';
};

/** Údaje pro čalouníka: podklad d × š × t, pěna, potah m², R. */
function upholstery(c: Cabinet): string {
  const s = c.shared;
  const base = c.boards.find((b) => b.gen === 'shared:seat-base' || b.gen === 'shared:back-base');
  if (!s || !base) return '';
  const p = paramsOf(s);
  const area = base.length * base.width + 2 * (base.length + base.width) * (p.thickness + p.foam);
  return `podklad ${mm(base.length)} × ${mm(base.width)} × ${mm(base.thickness)}, pěna ${mm(p.foam)}, potah ${m2(area)} m², R${mm(p.radius)}`;
}

/** Název řádku společného dílu s poznámkami. */
export function sharedLabel(c: Cabinet, m?: Model): string {
  const notes = [upholstery(c), m ? railMeters(m, c) : ''];
  const long = Math.max(...c.boards.map((b) => Math.max(b.length, b.width)), 0);
  if (long > MAX_BOARD_LENGTH) notes.push(`delší než ${MAX_BOARD_LENGTH} mm – nutný spoj`);
  const extra = notes.filter(Boolean).join('; ');
  return extra ? `${c.name} (${extra})` : c.name;
}

/** Řádek společného dílu: rozměry dílu, materiál hlavního dílce. */
export function sharedRow(m: Model, c: Cabinet, row: ScheduleRow): ScheduleRow {
  const main = [...c.boards].sort((p, q) => vol(q) - vol(p))[0];
  return { ...row, name: sharedLabel(c, m), kind: 'společný díl', material: matOf(m, c, main) };
}

const vol = (b: Board) => {
  const k = boardBox(b);
  return k.dx * k.dy * k.dz;
};
