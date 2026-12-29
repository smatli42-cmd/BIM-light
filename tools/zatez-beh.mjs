// Zátěžová zkouška – výpočetní část dlouhého běhu (spouští ji tools/zatez.mjs ve vedlejších procesech).
import { register } from 'tsx/esm/api';

register();
const src = (p) => import(new URL(`../packages/${p}`, import.meta.url).href);
const S = 'core/src/testing/stress/';

/** Ukázky (hotové modely) a vzory volání ze všech receptů. */
export async function loadInputs() {
  const { recordCorpus } = await src(`${S}corpus.ts`);
  const { SAMPLES, buildSample } = await src('core/src/samples/index.ts');
  const { sequentialIds } = await src('core/src/ids/index.ts');
  const { kindsScene } = await src('core/src/testing/kinds-scene.ts');
  const corpus = new Map();
  const bases = [];
  recordCorpus(corpus, () => {
    for (let i = 0; i < 6; i++) bases.push({ key: 'druhy', model: kindsScene().model });
    for (const s of SAMPLES) bases.push({ key: s.key, model: buildSample(s, sequentialIds()) });
  });
  return { corpus: [...corpus], bases };
}

/** Vedlejší proces: na zprávu se semínkem odpoví nálezy (zkrácenými na nejmenší příklad). */
export async function serve(inputs, skip, { only = [], stale = false, samples = [] } = {}) {
  await src('mcp/src/clip-guard.ts');
  const { stressRun } = await src(`${S}run.ts`);
  const { shrink, shrinkCross } = await src(`${S}shrink.ts`);
  const { signature } = await src(`${S}checks.ts`);
  const { crossProblems } = await src(`${S}cross.ts`);
  const { exportIfcReport } = await src('ifc/src/index.ts');
  const { loadTestKernel } = await src('core/src/testing/solid-kernel.ts');
  await loadTestKernel();
  const outputs = [['IFC', (m) => exportIfcReport(m)]];
  const corpus = new Map(inputs.corpus);
  const bases = samples.length ? inputs.bases.filter((b) => samples.includes(b.key)) : inputs.bases;
  const known = new Set();
  /** Nález s nejmenším příkladem (jen u prvního toho druhu, zkracování je pomalé). */
  const describe = (f, where, shorten) => {
    const sig = signature(f);
    const small = known.has(sig) ? undefined : (shorten() ?? undefined);
    known.add(sig);
    return { signature: sig, message: f.message, stack: f.stack, ...where, steps: small };
  };
  process.on('message', ({ seed, steps }) => {
    // Ukázku vybírá semínko; „druhy“ (od každého druhu jeden prvek) jsou v seznamu víckrát schválně.
    const { key, model } = bases[(seed * 7919) % bases.length];
    const onStep = (step) => process.send({ seed, base: key, step });
    const options = {
      corpus,
      seed,
      steps,
      outputs,
      drawEvery: 0,
      skip: new Set(skip),
      onStep,
      stale: stale && { deep: true },
    };
    if (only.length) options.only = (name) => only.some((p) => name.startsWith(p));
    const r = stressRun({ base: model, ...options });
    const found = r.found.map((f) =>
      describe(f, { seed, base: key }, () =>
        f.kind === 'pád dotazu' ? [f.step] : shrink(model, r.steps, f, outputs),
      ),
    );
    onStep({ n: 0, name: 'mezi projekty' });
    const other = inputs.bases[(seed * 104729) % inputs.bases.length];
    for (const p of r.found.length ? [] : crossProblems(r.model, other.model, r.steps, seed))
      found.push(
        describe(p, { seed, base: `${key} → ${other.key}` }, () =>
          shrinkCross(model, other.model, r.steps, p, seed),
        ),
      );
    process.send({ found, tally: [...r.tally] });
  });
  process.send({ ready: true });
}
