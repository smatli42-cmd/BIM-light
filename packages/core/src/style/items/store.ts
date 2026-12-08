// Zápis hodnot položek kresby do úložiště (styl, místní úprava pohledu): ukládají se jen odchylky od
// tovární hodnoty katalogu. Úprava (patch) má stejný tvar jako hodnota, navíc null = „vrátit na výchozí“
// (celá položka, jedna vlastnost nebo jedna volba). Prázdná položka ani prázdný seznam se neukládají.
import type { ItemValue, ItemValues, OptionValue } from './types.ts';

/** Úprava jedné položky: vlastnost null = odebrat (platí nižší patro); celá položka null = odebrat vše. */
export type ItemPatch =
  | ({ readonly [K in Exclude<keyof ItemValue, 'options'>]?: ItemValue[K] | null } & {
      readonly options?: Readonly<Record<string, OptionValue | null>> | null;
    })
  | null;

export type ItemPatches = Readonly<Record<string, ItemPatch>>;

const clean = <T>(rec: Readonly<Record<string, T | null | undefined>>): Record<string, T> =>
  Object.fromEntries(
    Object.entries(rec).filter((e): e is [string, T] => e[1] !== null && e[1] !== undefined),
  );

function patched(old: ItemValue | undefined, patch: NonNullable<ItemPatch>): ItemValue | undefined {
  const { options: oldOptions, ...oldRest } = old ?? {};
  const { options: patchOptions, ...patchRest } = patch;
  const rest = clean<unknown>({ ...oldRest, ...patchRest });
  const options = patchOptions === null ? {} : clean<OptionValue>({ ...oldOptions, ...patchOptions });
  const next = { ...rest, ...(Object.keys(options).length ? { options } : {}) } as ItemValue;
  return Object.keys(next).length ? next : undefined;
}

/** Hodnoty položek po úpravě; nic neuloženého = undefined (pole se z úložiště odebere). */
export function mergeItems(base: ItemValues | undefined, patches: ItemPatches): ItemValues | undefined {
  const out = new Map(Object.entries(base ?? {}));
  for (const [key, patch] of Object.entries(patches)) {
    const next = patch === null ? undefined : patched(out.get(key), patch);
    if (next) out.set(key, next);
    else out.delete(key);
  }
  return out.size ? Object.fromEntries(out) : undefined;
}

/** Objekt s polem `items` po úpravě (styl i místní úpravy pohledu); prázdné pole se odebere. */
export function withItems<T extends { readonly items?: ItemValues }>(holder: T, patches: ItemPatches): T {
  const { items: old, ...rest } = holder;
  const items = mergeItems(old, patches);
  return (items ? { ...rest, items } : rest) as T;
}
