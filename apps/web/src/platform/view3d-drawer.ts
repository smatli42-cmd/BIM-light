// Kresby 3D pohledů pro výkresy ve webu: počítá je vedlejší vlákno (view3d-worker.ts), najednou jednu. Do hotova se
// ukazuje poslední známá kresba a stav „počítá se“. Když vlákno nejde spustit, počítá se rovnou.
import {
  drawInputs,
  finishedView3d,
  paperScale,
  sameInputs,
  setView3dDrawer,
  type DrawInputs,
  type Drawing,
  type DrawnView3d,
  type Id,
  type Model,
  type View3dDrawer,
} from '@bim-light/core';
import { modelDelta } from './model-delta.ts';
import { reportPart, workerMissing } from './program-part.ts';
import type { DrawAnswer, DrawRequest } from './view3d-worker.ts';

/** Kolik kreseb se drží. */
const KEEP = 24;

interface Done {
  readonly inputs: DrawInputs;
  readonly drawing: Drawing | null;
  readonly failed?: true;
}
interface Wanted {
  readonly model: Model;
  readonly viewId: Id;
  readonly inputs: DrawInputs;
}

/** Vlákno, jak ho fronta potřebuje (v testu náhrada). */
export interface DrawPort {
  post(r: DrawRequest): void;
  onAnswer(fn: (a: DrawAnswer) => void): void;
}

/** Fronta kreseb: každý pohled čeká nejvýš jednou (poslední zadání). */
export function drawingQueue(port: DrawPort, changed: () => void): View3dDrawer {
  const done = new Map<Id, Done>();
  const wanted = new Map<Id, Wanted>();
  let sent: Model | null = null;
  let busy: Wanted | null = null;
  let job = 0;

  const store = (w: Wanted, { drawing }: DrawAnswer) => {
    const old = done.get(w.viewId)?.drawing ?? null;
    done.delete(w.viewId);
    done.set(
      w.viewId,
      drawing ? { inputs: w.inputs, drawing } : { inputs: w.inputs, drawing: old, failed: true },
    );
    for (const id of done.keys()) if (done.size > KEEP) done.delete(id);
  };
  const next = () => {
    const w = wanted.values().next().value;
    if (busy || !w) return;
    wanted.delete(w.viewId);
    busy = w;
    port.post({ job: ++job, viewId: w.viewId, delta: modelDelta(sent, w.model) });
    sent = w.model;
  };
  port.onAnswer((a) => {
    const w = busy;
    if (!w || a.job !== job) return;
    busy = null;
    if (a.error) console.error('[3D pohled na výkrese]', a.error);
    store(w, a);
    next();
    changed();
  });

  return (model, view): DrawnView3d => {
    const inputs = drawInputs(model, view);
    const old = done.get(view.id);
    if (old && sameInputs(old.inputs, inputs)) {
      wanted.delete(view.id);
      return { drawing: old.drawing, ready: true, ...(old.failed && { failed: true }) };
    }
    const exact = finishedView3d(view.id, inputs);
    if (exact) return exact;
    const running = busy?.viewId === view.id && sameInputs(busy.inputs, inputs);
    if (running) wanted.delete(view.id);
    else if (!sameWanted(wanted.get(view.id), inputs))
      wanted.set(view.id, { model, viewId: view.id, inputs });
    next();
    // Perspektiva je v mm papíru, axonometrie v mm modelu: po změně projekce by stará kresba byla obří nebo titěrná.
    const usable = !!old?.drawing && (old.drawing.scale === 1) === (paperScale(view) === 1);
    return { drawing: usable ? old.drawing : null, ready: false };
  };
}

const sameWanted = (w: Wanted | undefined, inputs: DrawInputs) => !!w && sameInputs(w.inputs, inputs);

/** Zapne výpočet kreseb ve vedlejším vlákně; vlákno se spustí s první kresbou. */
export function watchView3dDrawings(changed: () => void): void {
  let draw: View3dDrawer | null = null;
  const start = (): View3dDrawer => {
    const worker = new Worker(new URL('./view3d-worker.ts', import.meta.url), { type: 'module' });
    worker.onerror = (e) => {
      console.error('[3D pohled na výkrese] vlákno', e.message);
      if (workerMissing(e)) void reportPart('3D na výkrese');
      setView3dDrawer(null);
      changed();
    };
    return drawingQueue(
      {
        post: (r) => worker.postMessage(r),
        onAnswer: (fn) => {
          worker.onmessage = ({ data }: MessageEvent<DrawAnswer>) => {
            if (data.missing) void reportPart('odečítání těles');
            fn(data);
          };
        },
      },
      changed,
    );
  };
  if (typeof Worker === 'undefined') return;
  setView3dDrawer((m, v) => (draw ??= start())(m, v));
}
