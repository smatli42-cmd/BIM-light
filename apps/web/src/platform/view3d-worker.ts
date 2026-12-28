// Vedlejší vlákno: kresba uloženého 3D pohledu pro výkres. Celý dům trvá sekundy, výkres se mezitím dá posouvat.
// Drží svůj model (dostává jen změny) a paměť těles, takže po malé změně počítá jen dotčené prvky.
import { drawView3d, type Drawing, type Id, type Model } from '@bim-light/core';
import { applyDelta, type ModelDelta } from './model-delta.ts';
import { watchSolidKernel } from './solid-kernel.ts';

export interface DrawRequest {
  readonly job: number;
  readonly viewId: Id;
  readonly delta: ModelDelta;
}

export interface DrawAnswer {
  readonly job: number;
  readonly drawing?: Drawing;
  readonly error?: string;
  /** Knihovna odečítání se nestáhla, díly jsou bez výřezů. */
  readonly missing?: true;
}

/** Vlákno bez typů prohlížečového okna. */
const port = self as unknown as {
  onmessage: ((e: MessageEvent<DrawRequest>) => void) | null;
  postMessage(a: DrawAnswer): void;
};

let model: Model | null = null;
let missing = false;
let kernel: Promise<void> | null = null;
// Odečítání těles si řekne o knihovnu až při prvním výpočtu; ten se pak udělá znovu.
let loaded: () => void = () => {};
watchSolidKernel(
  () => loaded(),
  (part) => ((missing = part), loaded()),
  () => (kernel = new Promise((done) => (loaded = done))),
);

async function draw(m: Model, viewId: Id): Promise<Drawing> {
  const view = m.views3d[viewId];
  if (!view) throw new Error(`3D pohled ${viewId} neexistuje`);
  const first = drawView3d(m, view);
  if (!kernel) return first;
  await kernel;
  kernel = null;
  return drawView3d(m, view);
}

port.onmessage = ({ data }) => {
  model = applyDelta(model, data.delta);
  draw(model, data.viewId).then(
    (drawing) => {
      port.postMessage({ job: data.job, drawing, ...(missing && { missing }) });
      missing = false;
    },
    (e: unknown) => port.postMessage({ job: data.job, error: e instanceof Error ? e.message : String(e) }),
  );
};
