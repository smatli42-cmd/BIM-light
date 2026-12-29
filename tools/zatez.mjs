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

/** Sběr výsledků: různé nálezy (průběžně na disk – přerušený běh o ně nepřijde) a počty volání příkazů. */
function collector() {
  const [all, tally] = [new Map(), new Map()];
  return {
    all,
    tally,
    done: 0,
    add(f) {
      const old = all.get(f.signature);
      if (old) return void old.count++;
      all.set(f.signature, { ...f, count: 1 });
      console.log(`semínko ${f.seed}: ${f.signature}`);
      writeFileSync(`${CACHE}nalezy.json`, JSON.stringify([...all.values()], null, 1));
    },
    count(counts) {
      for (const [n, t] of counts) {
        const old = tally.get(n) ?? [0, 0];
        tally.set(n, [old[0] + t[0], old[1] + t[1]]);
      }
    },
  };
}

/** Jeden vedlejší proces: bere semínka z `queue`; když krok neskončí nebo proces spadne, začne nový. */
function runWorker(queue, results, inputs, steps) {
  const skip = ['bez', 'jen', 'ukazky'].flatMap((n) =>
    process.argv.includes(`--${n}`) ? [`--${n}`, arg(n)] : [],
  );
  if (process.argv.includes('--mezipameti')) skip.push('--mezipameti');
  return new Promise((resolve) => {
    let [child, now, timer, killed] = [null, null, null, false];
    const lost = (what, message) => {
      const { seed, step, base } = now ?? {};
      const signature = `${what} | ${step?.name ?? 'výstupy'}`;
      results.add({ signature, message, seed, base, steps: step ? [step] : [] });
    };
    const hung = () => {
      lost('zacyklení', 'krok neskončil');
      killed = true;
      child.kill();
    };
    const watch = () => {
      clearTimeout(timer);
      timer = setTimeout(hung, HANG_MS);
    };
    const give = () => {
      if (queue.empty()) return child.disconnect();
      child.send({ seed: queue.next(), steps });
      watch();
    };
    const start = () => {
      child = fork(HERE, ['--dite', inputs, ...skip]);
      child.on('message', (m) => {
        if (m.step) {
          now = m;
          return watch();
        }
        if (m.found) {
          m.found.forEach(results.add);
          results.count(m.tally);
          results.done++;
        }
        give();
      });
      child.on('exit', (code, signal) => {
        clearTimeout(timer);
        // Došlá paměť proces ukončí bez zprávy – i to je nález.
        if ((code || signal) && !killed)
          lost('pád procesu', `proces skončil: ${code ?? signal} (nejspíš došla paměť)`);
        killed = false;
        if (queue.empty()) resolve();
        else start();
      });
    };
    start();
  });
}

async function main() {
  const [from, to, steps, jobs] = [arg('od', 1), arg('do', 200), arg('kroku', 60), arg('jader', 2)].map(
    Number,
  );
  const deadline = Date.now() + Number(arg('minut', 600)) * 60_000;
  const inputs = await prepare();
  let seed = from;
  const queue = { empty: () => seed > to || Date.now() > deadline, next: () => seed++ };
  const results = collector();
  await Promise.all(Array.from({ length: jobs }, () => runWorker(queue, results, inputs, steps)));
  report(results.all, results.tally);
  console.log(`Semínek hotovo: ${results.done}`);
}

if (process.argv.includes('--dite')) {
  const { serve } = await import('./zatez-beh.mjs');
  const names = (n) => (arg(n, '') ?? '').split(',').filter(Boolean);
  const inputs = JSON.parse(readFileSync(arg('dite'), 'utf8'));
  serve(inputs, names('bez'), {
    only: names('jen'),
    samples: names('ukazky'),
    stale: process.argv.includes('--mezipameti'),
  });
} else await main();
