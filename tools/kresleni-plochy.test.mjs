// Hlídač standardu ručního kreslení (docs/standard-rucni-kresleni.md, část 5; základ 20): plocha, kde se
// myší kreslí nebo umisťuje, jede přes společnou službu interakce (apps/web/src/interaction). Soubor
// s posluchačem pohybu myši mimo službu musí být v tools/kresleni-plochy.json: jako hostitel služby, jako
// ne-kresba (dělítko, 3D kamera), nebo jako výjimka čekající na etapu převodu z plánu ve standardu.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const SRC = 'apps/web/src';
const SERVICE = `${SRC}/interaction/`;
const STANDARD = 'docs/standard-rucni-kresleni.md';
const LIST = JSON.parse(readFileSync('tools/kresleni-plochy.json', 'utf8'));

/** Posluchač pohybu myši: 'mousemove', onMouseMove, pointermove, onPointerMove (i jako klíč objektu). */
const MOVE = /\b(on)?(mouse|pointer)move\b/i;
/** Absolutní souřadnice v trackeru u kurzoru (uživatel chce délku a úhel; ΔX / ΔY jsou relativní). */
const ABS_XY = /label:\s*['"][xXyY]['"]/;

const code = (file) =>
  readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');

function sources(dir = SRC) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const path = `${dir}/${e.name}`;
    if (e.isDirectory()) out.push(...sources(path));
    else if (/\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) out.push(path);
  }
  return out;
}

const listed = (group, file) =>
  Object.keys(LIST[group]).some((k) => (k.endsWith('/') ? file.startsWith(k) : file === k));
const groupOf = (file) => ['sluzba', 'neni-kresleni', 'prevod'].find((g) => listed(g, file)) ?? null;

const files = sources();
const outside = files.filter((f) => !f.startsWith(SERVICE));
const movers = outside.filter((f) => MOVE.test(code(f)));

describe('standard-rucni-kresleni 5: plochy s kreslením jdou přes společnou službu (základ 20)', () => {
  it('standard-rucni-kresleni 5: hlídač něco kontroluje (najde půdorys i výjimky)', () => {
    expect(movers).toContain(`${SRC}/canvas/DrawingCanvas.tsx`);
    expect(movers.length).toBeGreaterThanOrEqual(5);
  });

  it('standard-rucni-kresleni 5: každý posluchač pohybu myši mimo interaction/ je v seznamu', () => {
    const missing = movers.filter((f) => !groupOf(f));
    expect(
      missing,
      `Nová plocha sleduje myš mimo společnou službu interakce. Kreslení a umisťování patří do ` +
        `${SERVICE} (Tool, DraftEngine, s.snap) – ${STANDARD}. Není-li to kreslení (dělítko, 3D kamera), ` +
        `zapiš soubor do tools/kresleni-plochy.json › neni-kresleni s důvodem.`,
    ).toEqual([]);
  });

  it('standard-rucni-kresleni 5: hostitel služby opravdu předává události do interaction/', () => {
    for (const f of Object.keys(LIST.sluzba)) expect(code(f), f).toMatch(/from '[./]*\/interaction\//);
  });

  it('standard-rucni-kresleni 6: každá výjimka má etapu převodu, která je v plánu ve standardu', () => {
    const plan = readFileSync(STANDARD, 'utf8');
    for (const [path, why] of Object.entries(LIST.prevod)) {
      const stage = /etapa (RK\d+)/.exec(why)?.[1];
      expect(stage, `${path}: chybí „etapa RKn“`).toBeTruthy();
      expect(plan, `${path}: etapa ${stage} není v plánu převodu`).toContain(`**${stage}**`);
      expect(plan, `${path}: cesta není v plánu převodu`).toContain(path.replace(`${SRC}/`, ''));
    }
  });

  it('standard-rucni-kresleni 6: zápis v seznamu není zastaralý (soubor existuje a pořád sleduje myš)', () => {
    const stale = ['sluzba', 'neni-kresleni', 'prevod']
      .flatMap((g) => Object.keys(LIST[g]))
      .filter((k) => (k.endsWith('/') ? !existsSync(k) : !existsSync(k) || !MOVE.test(code(k))));
    expect(stale, 'Převedeno nebo smazáno – odeber zápis z tools/kresleni-plochy.json').toEqual([]);
  });

  it('standard-rucni-kresleni 2.4: tracker u kurzoru neukazuje absolutní souřadnice x, y', () => {
    const bad = outside.concat(files.filter((f) => f.startsWith(SERVICE)));
    const found = bad.filter((f) => groupOf(f) !== 'prevod' && ABS_XY.test(code(f)));
    expect(found, 'U kurzoru délka a úhel (ΔX / ΔY jen relativně) – standard 2.4').toEqual([]);
  });
});
