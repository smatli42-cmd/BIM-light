// Vzor čalounění společného sedáku a opěráku (STAV-calouneni 8): místo hladké desky pěny leží na podkladu čalounění
// dílce (kování `upholstery`) – v každé řadě stejné. Pěnu drží rozměr dílu, zaoblení a prošití vzor.
import { nextFittingId, type CabinetFitting } from '../cabinet/fittings.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import { paramsOf } from './shared-params.ts';

const isBase = (b: Board | undefined) => /^shared:(seat|back)-base/.test(b?.gen ?? '');
export const isFoam = (b: { readonly gen?: string }) => /^shared:(seat|back)-foam/.test(b.gen ?? '');

const SIDES = { seat: 'top', backrest: 'front' } as const;

/** Čalounění, které na dílci `b` nahrazuje hladkou pěnu. */
const covers = (c: Cabinet, b: Board, x: CabinetFitting) =>
  x.kind === 'upholstery' &&
  x.host === b.id &&
  (x.side ?? (b.orientation === 'flat' ? 'top' : 'front')) === (c.shared?.kind === 'seat' ? 'top' : 'front');

/** Vzor společného dílu (první řada); null = hladká pěna. */
export const sharedPattern = (c: Cabinet): CabinetFitting | null =>
  (c.shared?.kind === 'seat' || c.shared?.kind === 'backrest'
    ? c.fittings?.find((x) => c.boards.some((b) => isBase(b) && covers(c, b, x)))
    : undefined) ?? null;

/** Díl po přepočtu dílců: každý podklad má vzor `soft` s pěnou dílu, čalounění zaniklých dílců zmizí. */
export function withPatterns(c: Cabinet, soft: CabinetFitting): Cabinet {
  if (!c.shared) return c;
  const thickness = paramsOf(c.shared).foam;
  const own = (c.fittings ?? []).filter((x) => c.boards.some((b) => b.id === x.host));
  const fittings = own.map((x) =>
    c.boards.some((b) => isBase(b) && covers(c, b, x)) ? { ...x, thickness } : x,
  );
  for (const b of c.boards.filter(isBase))
    if (!fittings.some((x) => covers(c, b, x)))
      fittings.push({ ...soft, id: nextFittingId(fittings), host: b.id, thickness });
  return { ...c, fittings };
}

/** Díl se vzorem `x` na všech podkladech; null = zpět hladká pěna. */
export function setSharedPattern(
  c: Cabinet,
  x: Omit<CabinetFitting, 'id' | 'host' | 'kind'> | null,
): Cabinet {
  const kept = (c.fittings ?? []).filter((f) => !c.boards.some((b) => isBase(b) && covers(c, b, f)));
  if (!x || (c.shared?.kind !== 'seat' && c.shared?.kind !== 'backrest')) return { ...c, fittings: kept };
  const side = SIDES[c.shared.kind];
  const next = c.boards
    .filter(isBase)
    .reduce<CabinetFitting[]>(
      (all, b) => [...all, { ...x, id: nextFittingId(all), kind: 'upholstery', host: b.id, side }],
      kept,
    );
  return withPatterns({ ...c, fittings: next }, next[kept.length] as CabinetFitting);
}

/** Tloušťka pěny zadaná u čalounění společného dílu je rozměr dílu – jinak by ji přepočet vrátil. */
export function sharedFoam(c: Cabinet, x: CabinetFitting): Cabinet {
  const b = c.boards.find((k) => k.id === x.host);
  if (!c.shared || !b || !isBase(b) || !covers(c, b, x) || x.thickness === undefined) return c;
  return { ...c, shared: { ...c.shared, params: { ...c.shared.params, foam: x.thickness } } };
}

/** Odebrání jednoho kusu vzoru společného dílu odebere vzor celý (jinak by se z další řady vrátil). */
export function withoutPattern(c: Cabinet, gone: ReadonlySet<string>): Cabinet {
  const soft = (c.fittings ?? []).filter((x) => c.boards.some((b) => isBase(b) && covers(c, b, x)));
  const all =
    c.shared && soft.some((x) => gone.has(x.id)) ? new Set([...gone, ...soft.map((x) => x.id)]) : gone;
  return { ...c, fittings: (c.fittings ?? []).filter((x) => !all.has(x.id)) };
}
