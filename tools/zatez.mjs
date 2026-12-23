// Zátěžová zkouška modelu ručně (dlouhá verze; krátkou pouští CI). Popis: docs/zatezova-zkouska.md.
//   node tools/zatez.mjs --od 1 --do 400 --kroku 60 --jader 2
// Každé semínko = náhodná posloupnost příkazů nad jednou z ukázek; stejné semínko dá vždy stejný průběh.
import { fork } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(import.meta.url);
const CACHE = fileURLToPath(new URL('../node_modules/.cache/zatez/', import.meta.url));
/** Krok, který trvá déle, se bere jako zacyklený: proces se ukončí a pokračuje se dalším semínkem. */
const HANG_MS = 120_000;

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? fallback : process.argv[i + 1];
};

/** Postaví ukázky a vzory volání (asi 30 s); s `--stejne-vstupy` vezme hotové z minula. */
async function prepare() {
  const file = `${CACHE}vstupy.json`;
  if (process.argv.includes('--stejne-vstupy') && existsSync(file)) return file;
  const { loadInputs } = await import('./zatez-beh.mjs');
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(file, JSON.stringify(await loadInputs()));
  return file;
}

function report(all, tally) {
  const groups = [...all.values()].sort((a, b) => b.count - a.count);
  for (const g of groups) {
    console.log(`\n=== ${g.count}× ${g.signature}\n    semínko ${g.seed}, ukázka ${g.base}: ${g.message}`);
    if (g.steps) for (const s of g.steps) console.log(`    ${s.n} ${s.name} ${JSON.stringify(s.params)}`);
    if (g.stack) console.log(g.stack);
  }
  const never = [...tally].filter(([, t]) => t[0] === 0).map(([n, t]) => `${n} (${t[1]})`);
  const ran = [...tally.values()].reduce((s, t) => [s[0] + t[0], s[1] + t[1]], [0, 0]);
  console.log(`\nPříkazů prošlo ${ran[0]}, odmítnuto ${ran[1]}; druhů příkazů ${tally.size}.`);
  if (never.length) console.log(`Nikdy neprošlo: ${never.join(', ')}`);
  console.log(`Různých nálezů: ${groups.length}`);
  writeFileSync(`${CACHE}nalezy.json`, JSON.stringify(groups, null, 1));
}

async function main() {
  const [from, to, steps, jobs] = [arg('od', 1), arg('do', 200), arg('kroku', 60), arg('jader', 2)].map(
    Number,
  );
  const deadline = Date.now() + Number(arg('minut', 600)) * 60_000;
  const inputs = await prepare();
  const [all, tally] = [new Map(), new Map()];
  let next = from;
  let done = 0;
  const add = (f) => {
    const old = all.get(f.signature);
    if (old) old.count++;
    else {
      all.set(f.signature, { ...f, count: 1 });
      console.log(`semínko ${f.seed}: ${f.signature}`);
      // Průběžně: přerušený běh o nálezy nepřijde.
      writeFileSync(`${CACHE}nalezy.json`, JSON.stringify([...all.values()], null, 1));
    }
  };
  const worker = () =>
    new Promise((resolve) => {
      let [child, now, timer] = [null, null, null];
      const watch = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          const { seed, step, base } = now ?? {};
          const name = step?.name ?? 'výstupy';
          add({
            signature: `zacyklení | ${name}`,
            message: 'krok neskončil',
            seed,
            base,
            steps: step ? [step] : [],
          });
          child.kill();
        }, HANG_MS);
      };
      const give = () => {
        if (next > to || Date.now() > deadline) return child.disconnect();
        child.send({ seed: next++, steps });
        watch();
      };
      const start = () => {
        child = fork(HERE, [
          '--dite',
          inputs,
          ...(process.argv.includes('--bez') ? ['--bez', arg('bez')] : []),
        ]);
        child.on('message', (m) => {
          if (m.step) now = m;
          else if (m.found) {
            m.found.forEach(add);
            for (const [n, t] of m.tally) {
              const old = tally.get(n) ?? [0, 0];
              tally.set(n, [old[0] + t[0], old[1] + t[1]]);
            }
            done++;
          }
          if (m.step) watch();
          else give();
        });
        child.on('exit', () => {
          clearTimeout(timer);
          if (next > to || Date.now() > deadline) resolve();
          else start();
        });
      };
      start();
    });
  await Promise.all(Array.from({ length: jobs }, worker));
  report(all, tally);
  console.log(`Semínek hotovo: ${done}`);
}

if (process.argv.includes('--dite')) {
  const { serve } = await import('./zatez-beh.mjs');
  serve(JSON.parse(readFileSync(arg('dite'), 'utf8')), (arg('bez', '') ?? '').split(',').filter(Boolean));
} else await main();
