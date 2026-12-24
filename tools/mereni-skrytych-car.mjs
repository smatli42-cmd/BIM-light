// Měření kresby 3D pohledů na výkrese (RD-43): postaví ukázky a u každého 3D pohledu vypíše čas výpočtu.
//   node tools/mereni-skrytych-car.mjs [--kol 2] [--uloz <složka>] [ukázka …]
// Jádro se nejdřív přeloží do jednoho souboru jako pro web (tsx by přidal vlastní režii). Každá ukázka běží ve vlastním
// procesu, nejvýš 4 naráz. Čas = nejkratší z několika kol po prvním, které staví tělesa (vytížený počítač čas jen
// prodlouží). `--uloz` zapíše kresby pro porovnání před změnou a po ní.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BUNDLE = `${ROOT}node_modules/.cache/mereni-skrytych-car.mjs`;
const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? undefined : args.splice(i, 2)[1];
};
const rounds = Number(option('kol') ?? 2);
const save = option('uloz');
const one = option('jedna');

const ENTRY = `
export { sequentialIds } from './ids/index.ts';
export { buildSample, findSample } from './samples/index.ts';
export { loadTestKernel } from './testing/solid-kernel.ts';
export { drawView3d } from './view-3d-drawing/draw.ts';`;

async function bundle() {
  const { build } = await import('esbuild');
  const stdin = { contents: ENTRY, resolveDir: `${ROOT}packages/core/src`, loader: 'ts' };
  const how = { bundle: true, format: 'esm', platform: 'node', target: 'es2022', packages: 'external' };
  await build({ stdin, ...how, outfile: BUNDLE });
}

/** Ukázka „3d-na-vykrese“ obsahuje celý dům s podkrovím; jeho vlastní pohledy se měří jen u něj. */
const FROM_HOUSE = ['3D', 'Podkroví bez střechy', 'Zařízené 1.NP'];

async function measure(key) {
  const core = await import(pathToFileURL(BUNDLE).href);
  await core.loadTestKernel();
  const model = core.buildSample(core.findSample(key), core.sequentialIds());
  const drawings = {};
  for (const v of Object.values(model.views3d)) {
    if (key === '3d-na-vykrese' && FROM_HOUSE.includes(v.name)) continue;
    for (const renderMode of ['hidden-lines', 'materials']) {
      const times = [];
      for (let i = 0; i <= rounds; i++) {
        const from = performance.now();
        drawings[`${v.name} | ${renderMode}`] = core.drawView3d(model, { ...v, renderMode });
        times.push(performance.now() - from);
      }
      console.log(`${key} | ${v.name} | ${renderMode} | ${Math.round(Math.min(...times.slice(1)))} ms`);
    }
  }
  if (save) writeFileSync(`${save}/${key}.json`, JSON.stringify(drawings));
}

const child = (key) =>
  new Promise((done, fail) => {
    const pass = ['--jedna', key, '--kol', rounds, ...(save ? ['--uloz', save] : [])].map(String);
    const p = spawn(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), ...pass], {
      stdio: 'inherit',
    });
    p.on('exit', (code) => (code ? fail(new Error(`${key}: konec s kódem ${code}`)) : done()));
  });

if (one) await measure(one);
else {
  if (save) mkdirSync(save, { recursive: true });
  await bundle();
  const queue = args.length ? args : ['3d-na-vykrese', 'dum-podkrovi', 'koupelna', 'kreslo-usak'];
  const worker = async () => {
    for (let key = queue.shift(); key; key = queue.shift()) await child(key);
  };
  await Promise.all(Array.from({ length: 4 }, worker));
}
