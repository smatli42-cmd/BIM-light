// Kam se kastlík stínění ve skladbě stěny vejde (návrh venkovních žaluzií, Provedení): mezi obklad nebo omítku
// a nosnou stěnu. Nosná stěna ani překlad se nikdy neřežou. Hloubky se měří od vnějšího líce.
import type { FrameLayer } from '../../junction/frame.ts';
import { FINISH_CATEGORY } from '../../material/types.ts';
import type { Model } from '../../model/types.ts';
import type { ShadingMount } from './types.ts';

export interface ShadingZone {
  /** Provedení, které skladbě odpovídá. */
  readonly mount: ShadingMount;
  /** Líc nosné stěny a zadní líc obkladu nebo omítky (mm od vnějšího líce). */
  readonly core: number;
  readonly cover: number;
}

type Range = (i: number) => readonly [number, number];

export function shadingZone(model: Model, layers: readonly FrameLayer[], range: Range): ShadingZone {
  const all = layers.map((l, i) => ({ l, v: range(i) })).sort((a, b) => a.v[0] - b.v[0]);
  // Lícová přizdívka je taky jádro: nosná stěna je pak až další jádro za izolací.
  const cores = all.flatMap(({ l }, i) => (l.core ? [i] : []));
  const at = cores[0] === 0 && cores.length > 1 ? (cores.find((i, k) => i !== k) ?? 0) : (cores[0] ?? 0);
  const outer = all.slice(0, at);
  const core = all[at]?.v[0] ?? 0;
  const first = outer.findIndex(({ l }) => l.insulation);
  if (first < 0) return { mount: 'exposed', core, cover: core };
  const face = outer.slice(0, first);
  const plaster = face.every(({ l }) =>
    ['Omítky', FINISH_CATEGORY].includes(model.materials[l.materialId]?.category ?? ''),
  );
  const cover = (plaster ? face.at(-1) : face[0])?.v[1] ?? all[0]?.v[0] ?? 0;
  return { mount: plaster ? 'plaster' : 'cladding', core, cover };
}
