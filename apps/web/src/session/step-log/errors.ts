// Chyba programu do záznamu: jen druh a místa v kódu. Text zprávy se nezapíše, mohl by nést název nebo text z projektu.
import type { LogEvent } from '@bim-light/core';

const FRAMES = 4;
const IGNORED = /ResizeObserver loop/i;

export function errorEvent(e: unknown, at: number): LogEvent | null {
  if (typeof e === 'string' && IGNORED.test(e)) return null;
  const known = e instanceof Error;
  const type = known && /^[A-Za-z]{1,40}$/.test(e.name) ? e.name : 'chyba';
  const stack = known ? (e.stack ?? '').replace(e.message, '') : '';
  const where = [...stack.matchAll(/\/([\w.-]+\.(?:js|mjs|tsx?))(?:\?[^:\s]*)?:(\d+):(\d+)/g)]
    .slice(0, FRAMES)
    .map((m) => `${m[1]}:${m[2]}:${m[3]}`);
  return { kind: 'chyba', at, type, where };
}
