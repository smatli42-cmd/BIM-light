// Vestavěná šablona zapsaná v jazyku šablon (navrh-3d-tvary T5): tělesa, výřezy a kontroly z dílů jako u vlastní
// šablony; půdorys je česká výkresová značka (ne průmět těles) a rozměry kusu dávají jeho míry – baterie, sifon
// nebo zvednutý poklop velikost ve výkazu nemění.
import type { ItemParams, ItemShape } from '../item/types.ts';
import type { SeatingSpec } from '../item/seating/types.ts';
import type { ItemTemplate } from '../item/templates/spec.ts';
import { customItemTemplate } from './adapter.ts';
import type { CustomTemplateDef } from './custom-types.ts';

export interface BuiltinTemplateDef extends CustomTemplateDef {
  readonly id: string;
  readonly ifcPredefined: string;
  readonly roles: ItemTemplate['roles'];
}

export interface BuiltinLook {
  /** Rozměry kusu (šířka × hloubka × výška) z měr. */
  size(p: ItemParams): Pick<ItemShape, 'width' | 'depth' | 'height'>;
  /** Půdorysná značka ve třech podrobnostech. */
  plan(p: ItemParams): ItemShape['plan'];
  /** Osazení do desky nábytku (základ 19). */
  readonly seating?: SeatingSpec;
}

export function builtinItemTemplate(d: BuiltinTemplateDef, look: BuiltinLook): ItemTemplate {
  const { custom: _, mounts: _m, under: _u, ...t } = customItemTemplate(d);
  // Pokaždé z mezipaměti šablon: po načtení knihovny odečítání se tvary počítají znovu.
  const now = () => customItemTemplate(d);
  // Míry, které starší kus nemá, se doplní výchozí hodnotou (šablona přibrala baterii, sifon, poklop).
  const full = (p: ItemParams): ItemParams => ({
    ...Object.fromEntries(d.params.map((x) => [x.key, x.default])),
    ...p,
  });
  const shapes = new WeakMap<ItemShape, ItemShape>();
  return {
    ...t,
    ...(d.mounts && { mounts: d.mounts }),
    ...(look.seating && { seating: look.seating }),
    check: (p) => now().check(full(p)),
    build: (p) => {
      const q = full(p);
      const raw = now().build(q);
      const old = shapes.get(raw);
      if (old) return old;
      const s = { ...raw, ...look.size(q), plan: look.plan(q) };
      shapes.set(raw, s);
      return s;
    },
  };
}
