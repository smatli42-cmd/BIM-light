// Čtení odpovědi služby ArcGIS. Chyba chodí i se stavem 200 jako `{"error": …}`; nesmí se číst jako prázdný výsledek.
import { CuzkError } from '../../terrain/cuzk/error.ts';
import { utf8 } from '../../terrain/cuzk/replies.ts';
import { isRec } from '../../terrain/valid-shape.ts';
import type { Reply } from './answers.ts';

export function readJson(b: Uint8Array): Reply {
  let v: unknown;
  try {
    v = JSON.parse(utf8(b));
  } catch {
    v = null;
  }
  const features = isRec(v) && !v['error'] ? v['features'] : null;
  if (!Array.isArray(features) || !features.every((f) => isRec(f) && isRec(f['attributes'])))
    throw new CuzkError('Odpověď služby má nečekaný tvar.');
  return {
    rows: (features as { attributes: Record<string, unknown> }[]).map((f) => f.attributes),
    more: (v as Record<string, unknown>)['exceededTransferLimit'] === true,
  };
}
