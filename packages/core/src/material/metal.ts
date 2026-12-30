// Kov projektu pro prvky, které vlastní materiál nemají (oplechování, šatní tyč): Ocel, jinak první kov.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { basicMaterial } from './named.ts';

export function metalMaterialId(model: Model): Id | null {
  const any = () => Object.values(model.materials).find((x) => x.category === 'Kov')?.id ?? null;
  return basicMaterial(model, 'Ocel', 'steel') ?? any();
}
