// Migrace projektu 54 → 55 (kótování oken podle ČSN 01 3420): styly dostanou položky kót otvorů
// (výška pod čarou, parapet, průchod dveří, výškové kóty otvorů) podle podrobnosti – Studie (hrubě) jen
// výška, ostatní vše. Položky, které styl už má, se nemění.
import { defaultOpeningDims } from './opening-text.ts';

type Obj = Record<string, unknown>;

export function projectV54toV55(data: Obj): Obj {
  const display = data['display'] as Obj | undefined;
  const styles = (display?.['styles'] ?? null) as Record<string, Obj> | null;
  if (!display || !styles) return data;
  const next = Object.fromEntries(
    Object.entries(styles).map(([k, s]) => {
      const labels = (s['labels'] ?? {}) as Record<string, boolean>;
      return [k, { ...s, labels: { ...defaultOpeningDims(s['detail'] === 'coarse'), ...labels } }];
    }),
  );
  return { ...data, display: { ...display, styles: next } };
}
