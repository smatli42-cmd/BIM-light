// Kontrola výstupů na všech ukázkách (docs/revize/2026-12-29-vystupy.md): objem prvků ve výkazu × IFC × 3D, soubor IFC proti
// schématu IFC4, stavba souboru, stejný druhý export. Spuštění: `node tools/kontrola-vystupu.mjs` (asi 2 minuty, 4 procesy);
// jen některé ukázky: `node tools/kontrola-vystupu.mjs dum,atika`. Krátká verze běží v CI (packages/ifc/src/outputs, tools/*.test.mjs).
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { register } from 'tsx/esm/api';

const PARTS = 4;
const arg = process.argv[2] ?? '';
const self = fileURLToPath(import.meta.url);

/** Rozdíly vysvětlené v dokumentu revize: skladba podlahy pod dveřmi, ozuby a šikmá ostění, boky vikýřů ve 3D. */
const KNOWN = 'vysvětlené rozdíly jsou v docs/revize/2026-12-29-vystupy.md';

async function check(pick) {
  register();
  const src = (p) => import(new URL(`../packages/${p}`, import.meta.url).href);
  await (await src('core/src/testing/solid-kernel.ts')).loadTestKernel();
  const { SAMPLES, buildSample, sequentialIds, parseProject, serializeProject } =
    await src('core/src/index.ts');
  const { exportIfcReport } = await src('ifc/src/index.ts');
  const { ifcReader, stepProblems } = await src('ifc/src/testing.ts');
  const { parseStep, readSchema, SchemaCheck } = await src('ifc/src/outputs/schema.ts');
  const { structureProblems } = await src('ifc/src/outputs/structure.ts');
  const { volumeProblems } = await src('ifc/src/outputs/volumes.ts');
  const dts = readFileSync(new URL('../node_modules/web-ifc/ifc-schema.d.ts', import.meta.url), 'utf8');
  const schema = new SchemaCheck(readSchema(dts));
  const read = await ifcReader();
  for (const s of SAMPLES.filter((x, i) => pick(x.key, i))) {
    const m = buildSample(s, sequentialIds());
    const { text, skipped } = exportIfcReport(m);
    const saved = serializeProject(m);
    const opened = parseProject(saved);
    const body = (t) => t.slice(t.indexOf('DATA;'));
    const say = (kind, list) => {
      if (list.length) console.log(`${s.key} | ${kind} | ${list.length} | ${list.slice(0, 3).join(' ;; ')}`);
    };
    say(
      'vynecháno',
      skipped.map((x) => `${x.kind} ${x.id}: ${x.reason}`),
    );
    say(
      'soubor projektu',
      opened.ok && serializeProject(opened.model) === saved ? [] : ['po otevření a uložení se liší'],
    );
    say('zápis', stepProblems(text));
    say('schéma', schema.problems(parseStep(text)));
    say('stavba', structureProblems(m, text, read));
    say('druhý export', body(exportIfcReport(structuredClone(m)).text) === body(text) ? [] : ['jiný']);
    say(
      'objem',
      volumeProblems(m, read).map(
        (p) =>
          `${p.kind} ${p.id}: výkaz ${p.schedule.toFixed(3)}, IFC ${p.ifc.toFixed(3)}, 3D ${p.solids.toFixed(3)}`,
      ),
    );
  }
}

const [part, parts] = arg.split('/');
if (parts) await check((_, i) => i % Number(parts) === Number(part));
else if (arg) await check((key) => arg.split(',').includes(key));
else {
  const run = (i) =>
    new Promise((done) => {
      const p = spawn(process.execPath, [self, `${i}/${PARTS}`], { stdio: ['ignore', 'inherit', 'inherit'] });
      p.on('exit', done);
    });
  const codes = await Promise.all(Array.from({ length: PARTS }, (_, i) => run(i)));
  console.log(`Hotovo, ${KNOWN}.`);
  process.exitCode = codes.some(Boolean) ? 1 : 0;
}
