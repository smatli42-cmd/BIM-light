// Kov projektu pro prvky, které vlastní materiál nemají (oplechování, šatní tyč): Ocel, jinak první kov.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

export function metalMaterialId(model: Model): Id | null {
  const ms = Object.values(model.materials);
  return (ms.find((x) => x.name === 'Ocel') ?? ms.find((x) => x.category === 'Kov'))?.id ?? null;
}
