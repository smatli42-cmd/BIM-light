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

// Hlídač celé sady 2D nástrojů (návrh Editor 2D -2, 4.6; ED1, docs/STAV-editor-2d.md): nástroj úprav, který
// přibude, je hned na každé ploše s 2D kresbou. Plocha bez motoru úprav nebo lišta bez celé sady test shodí.
describe('navrh-editor-2d-2 4.6: každá plocha s 2D kresbou nabízí celou sadu úprav', () => {
  const HOSTS = LIST['sada-2d-hostitel'];
  const BARS = LIST['sada-2d-lista'];
  const OTHER = LIST['sada-2d-jiny-ucel'];
  const engines = files.filter((f) => /new DraftEngine\(/.test(code(f)));

  it('navrh-editor-2d-2 4.6: hlídač něco kontroluje (najde půdorys, řez i papír)', () => {
    expect(Object.keys(HOSTS).length).toBeGreaterThanOrEqual(3);
    expect(engines.length).toBeGreaterThanOrEqual(3);
  });

  it('navrh-editor-2d-2 4.6: každý hostitel 2D kresby (new DraftEngine) je v seznamu sady', () => {
    const missing = engines.filter((f) => !(f in HOSTS) && !(f in OTHER));
    expect(
      missing,
      'Nová plocha kreslí 2D kresbu – připoj motor úprav (SurfaceEdit z interaction/tools/draft-edit/) a zapiš ' +
        'ji do tools/kresleni-plochy.json › sada-2d-hostitel (návrh Editor 2D -2, 4.6).',
    ).toEqual([]);
  });

  it('navrh-editor-2d-2 4.6: hostitel připojuje motor úprav (SurfaceEdit / DraftEditTool)', () => {
    for (const f of Object.keys(HOSTS)) {
      const own = /new SurfaceEdit\(/.test(code(f));
      const plan =
        f.endsWith('draft/draft-tool.ts') &&
        /new DraftEditTool\(/.test(code(`${SRC}/interaction/tools/index.ts`));
      expect(own || plan, `${f}: chybí úpravy 2D kresby (SurfaceEdit)`).toBe(true);
    }
  });

  it('navrh-editor-2d-2 4.6: každá lišta plochy vykreslí celý seznam DRAFT_EDIT_TOOLS', () => {
    for (const f of Object.keys(BARS))
      expect(code(f), `${f}: lišta bez sady úprav`).toMatch(/DRAFT_EDIT_TOOLS|<DraftEditButtons\b/);
  });

  it('navrh-editor-2d-2 4.6: každý nástroj sady má popis úpravy a nástroj v půdorysu', async () => {
    const { DRAFT_EDIT_TOOLS } = await import('../apps/web/src/interaction/tools/draft-edit/toolset.ts');
    const { EDIT_OPS } = await import('../apps/web/src/interaction/tools/draft-edit/ops.ts');
    const index = code(`${SRC}/interaction/tools/index.ts`);
    expect(DRAFT_EDIT_TOOLS.length).toBeGreaterThanOrEqual(13);
    for (const d of DRAFT_EDIT_TOOLS) {
      expect(EDIT_OPS[d.tool], `${d.tool}: chybí popis úpravy (ops.ts)`).toBeTruthy();
      expect(index, `${d.tool}: chybí nástroj v půdorysu`).toMatch(
        new RegExp(`${d.tool}: \\(s\\) => new DraftEditTool`),
      );
    }
  });
});

// Okno Editoru 2D (ED2) nemá vlastní kreslení: blok kreslí hostitel papíru (PaperDraft – DraftEngine + motor
// úprav ED1) a kóty vstup kót razítka. Druhá implementace by se rozešla s výkresem a půdorysem.
describe('navrh-editor-2d-2 ED2: okno Editoru 2D kreslí stejným motorem jako výkres', () => {
  const host = code(`${SRC}/interaction/editor2d/host.ts`);

  it('navrh-editor-2d-2 ED2: hostitel okna skládá PaperDraft a BlockDims, bez vlastního DraftEngine', () => {
    expect(host).toMatch(/new PaperDraft\(/);
    expect(host).toMatch(/new BlockDims\(/);
    expect(host).not.toMatch(/new DraftEngine\(|new SurfaceEdit\(/);
  });

  it('navrh-editor-2d-2 ED2: každý nástroj sady úprav má zkratku příkazového řádku', async () => {
    const { DRAFT_EDIT_TOOLS } = await import('../apps/web/src/interaction/tools/draft-edit/toolset.ts');
    for (const d of DRAFT_EDIT_TOOLS) expect(d.alias.length, `${d.tool}: chybí zkratka`).toBeGreaterThan(0);
  });
});

// Kreslení a kóty 2D (ED3, ED4): nové tvary, šrafa klikem, přesun / kopie / zrcadlení a kóty jedou motorem
// úprav – jsou tak na každé ploše (půdorys, řez, výkres, razítko, okno Editoru 2D). Kreslení mimo motor
// (vlastní DraftEngine) nebo hostitel bez vlastníka nové kresby test shodí.
describe('navrh-editor-2d-2 ED3, ED4: kreslení a kóty 2D jsou v sadě všech ploch', () => {
  it('navrh-editor-2d-2 ED3/ED4: každý nástroj ED3 / ED4 má popis úpravy, nástroj v půdorysu a zkratku', async () => {
    const { ED34_TOOLS } = await import('../apps/web/src/interaction/tools/draft-edit/toolset-ed34.ts');
    const { EDIT_OPS } = await import('../apps/web/src/interaction/tools/draft-edit/ops.ts');
    const index = code(`${SRC}/interaction/tools/index.ts`);
    expect(ED34_TOOLS.length).toBeGreaterThanOrEqual(15);
    for (const d of ED34_TOOLS) {
      expect(EDIT_OPS[d.tool], `${d.tool}: chybí popis (ops-draw / ops-move / ops-dim)`).toBeTruthy();
      expect(index, `${d.tool}: chybí nástroj v půdorysu`).toMatch(
        new RegExp(`${d.tool}: \\(s\\) => new DraftEditTool`),
      );
      expect(d.alias.length, `${d.tool}: chybí zkratka`).toBeGreaterThan(0);
    }
  });

  it('navrh-editor-2d-2 ED3/ED4: sada ploch obsahuje ED3 / ED4 (toolset.ts) a M, CO, MI jsou zkratky', () => {
    const toolset = code(`${SRC}/interaction/tools/draft-edit/toolset.ts`);
    expect(toolset).toMatch(/\.\.\.ED34_TOOLS/);
    const ed34 = code(`${SRC}/interaction/tools/draft-edit/toolset-ed34.ts`);
    for (const a of ["'M'", "'CO'", "'MI'"]) expect(ed34).toContain(a);
  });

  it('navrh-editor-2d-2 ED3/ED4: každý hostitel úprav dodá vlastníka nové kresby (owner)', () => {
    const hosts = files.filter((f) => /new SurfaceEdit\(/.test(code(f)));
    for (const f of hosts) {
      const c = code(f);
      const viaHelper =
        /paperEditHost\(/.test(c) && /owner:/.test(code(`${SRC}/ui/sheet/paper-draft-hosts.ts`));
      expect(/owner:/.test(c) || viaHelper, `${f}: hostitel úprav bez owner()`).toBe(true);
    }
    expect(code(`${SRC}/interaction/tools/draft-edit/plan-tool.ts`)).toMatch(/\bowner,/);
  });
});

// Standard 2.18 (pokyn uživatele 2026-12-16): plovoucí volba u bodu kreslení uhýbá kurzoru jedním pravidlem.
describe('standard-rucni-kresleni 2.18: volba u bodu uhýbá kurzoru', () => {
  it('standard-rucni-kresleni 2.18: volba úseku řetězu se umísťuje pravidlem dodgeCursor (interaction/dodge.ts)', () => {
    const menu = code(`${SRC}/ui/SegmentMenu.tsx`);
    expect(menu).toMatch(/dodgeCursor\(/);
    // Žádná další plovoucí volba u kotvy s pevným odsazením: nová volba u bodu použije totéž pravidlo.
    const fixed = files.filter(
      (f) => /segment-menu|segmentMenu\(\)/.test(code(f)) && !/dodgeCursor|SegmentMenu\.tsx$|tools\//.test(f),
    );
    expect(fixed.filter((f) => /\.tsx$/.test(f))).toEqual([]);
  });
});
