// Vzorové soubory vydání pracovní verze (docs/postup-ci-prepinace.md 8): co se ukládá při vydání a jak se
// kontroluje, že je dnešní program otevře beze ztráty. Vše jen z vymyšlených ukázek programu.
import { gunzipSync, gzipSync } from 'node:zlib';
import { childPath, walkData } from './format-tvar.mjs';

export const pack = (text) => gzipSync(text, { level: 9 });
export const unpack = (data) => gunzipSync(data).toString('utf8');

const strip = ({ format: _f, ...rest }) => rest;
const first = (record) => Object.values(record ?? {})[0];

/** Obecné cesty (tvar), které data ukázky používají. */
export function coverage(shape, data) {
  const seen = new Set();
  walkData(shape, data, { visit: (p) => seen.add(p) });
  return seen;
}

/** Ukázky, které dohromady pokryjí nejvíc polí formátu: [{ key, gain }]; další už přidají míň než `min` polí. */
export function pickSamples(seen, { max = 16, min = 20 } = {}) {
  const got = new Set();
  const out = [];
  while (out.length < max) {
    let best = null;
    for (const [key, paths] of Object.entries(seen)) {
      const gain = [...paths].filter((p) => !got.has(p)).length;
      if (gain >= min && (!best || gain > best.gain)) best = { key, gain };
    }
    if (!best) break;
    out.push(best);
    for (const p of seen[best.key]) got.add(p);
  }
  return out;
}

/** Soubory, které musí mít každé vydání vedle projektů (vše, co jde uložit mimo projekt). */
export const FIXED_FILES = [
  'atyp-sestava.json',
  'atyp-skrin.json',
  'predmet.json',
  'sablona.bimtpl',
  'vyber.bimmod',
  'zobrazeni.json',
];

const META = { id: 'vzor', name: 'Vzor', version: 1, savedAt: '2026-01-01T00:00:00.000Z' };

/** Soubory vydání z projektů `models` (klíč ukázky → model): { název: text }. */
export function fixturesOf(core, models) {
  const files = {};
  for (const [key, m] of Object.entries(models)) files[`projekt-${key}.bim`] = core.serializeProject(m);
  const list = Object.values(models);
  const having = (part) => list.find((m) => first(m[part])) ?? list[0];
  const cab = list.find((m) => Object.values(m.cabinets).some((c) => !c.shared)) ?? null;
  if (cab) {
    const c = Object.values(cab.cabinets).find((x) => !x.shared);
    const entry = {
      ...META,
      kind: core.atypKindOf(c),
      category: 'Vzor',
      package: core.atypPackage(cab, c.id),
    };
    files['atyp-skrin.json'] = core.serializeAtypEntry(entry);
    files['vyber.bimmod'] = core.serializeClipPackage(
      core.packSelection(cab, { cabinetIds: Object.keys(cab.cabinets), itemIds: Object.keys(cab.items) }),
    );
  }
  const asm = having('furnitureAssemblies');
  const a = first(asm?.furnitureAssemblies);
  if (a) {
    const entry = { ...META, kind: 'assembly', category: 'Vzor', package: core.assemblyPackage(asm, a.id) };
    files['atyp-sestava.json'] = core.serializeAtypEntry(entry);
  }
  const templates = list.flatMap((m) =>
    Object.values(m.itemTemplates).map((t) => core.templateFile(t, m.profiles)),
  );
  const item = templates.filter((t) => t.ok).sort((x, y) => size(y) - size(x))[0];
  if (item) files['predmet.json'] = JSON.stringify(item.value);
  // První ukázka pokrývá nejvíc polí (pickSamples).
  const rich = list[0];
  files['sablona.bimtpl'] = core.serializeTemplate({ ...META, description: '', project: rich });
  files['zobrazeni.json'] = core.exportDisplayPackage(rich.display);
  return files;
}
const size = (x) => JSON.stringify(x).length;

const fromTemplate = (f) => ({
  itemTemplates: { predmet: { ...f.template, id: 'predmet' } },
  profiles: Object.fromEntries(f.profiles.map((p) => [p.id, p])),
});
const okOr = (r) => {
  if (!r.ok) throw new Error(r.error ?? r.errors?.join('; '));
  return r;
};

/** Druhy souborů: `raw` = část modelu v uloženém JSON, `open` = tatáž část, jak ji otevře program. */
const KINDS = [
  {
    is: (name) => name.startsWith('projekt-'),
    raw: strip,
    open: (core, text, steps) => {
      const r = okOr(core.parseProject(text, steps));
      return { model: r.model, full: r.model, issues: r.issues };
    },
  },
  {
    is: (name) => name === 'sablona.bimtpl',
    raw: (j) => j.project,
    open: (core, text) => ({ model: okOr(core.parseTemplate(text)).template.project }),
  },
  {
    is: (name) => name.startsWith('atyp-'),
    raw: (j) => j.package.model,
    rest: (j) => ({ ...j.package, model: null }),
    open: (core, text) => {
      const { package: p } = okOr(core.parseAtypEntry(text)).entry;
      return { model: p.model, rest: { ...p, model: null } };
    },
  },
  {
    is: (name) => name === 'vyber.bimmod',
    raw: (j) => j.model,
    rest: (j) => ({ ...j, model: null }),
    open: (core, text) => {
      const p = core.readClipPackage(text);
      return { model: p.model, rest: { ...p, model: null } };
    },
  },
  {
    is: (name) => name === 'predmet.json',
    raw: fromTemplate,
    part: true,
    open: (core, text) => ({ model: fromTemplate(okOr(core.readTemplateFile(text)).value) }),
  },
  {
    is: (name) => name === 'zobrazeni.json',
    raw: (j) => ({ display: strip(j) }),
    part: true,
    open: (core, text) => ({ model: { display: okOr(core.parseDisplayPackage(text)).settings } }),
  },
];

/** Čísla verzí se převodem mění vždy. */
const VERSIONS = new Set(['schemaVersion', 'display.schemaVersion']);

/** Co se mezi uloženými a otevřenými daty ztratilo nebo změnilo: [{ path, what }] (obecné cesty tvaru). */
export function dataChanges(shape, before, after) {
  const out = new Map();
  const report = (path, what) => VERSIONS.has(path) || out.has(path) || out.set(path, { path, what });
  const nested = (v) => typeof v === 'object' && v !== null;
  function walk(a, b, path) {
    if (nested(a) && nested(b) && Array.isArray(a) === Array.isArray(b)) {
      for (const key of Object.keys(a)) {
        const child = childPath(shape, path, key) ?? (path ? `${path}.${key}` : key);
        if (a[key] === undefined) continue;
        if (b[key] === undefined) report(child, 'data se ztratila');
        else walk(a[key], b[key], child);
      }
    } else if (a !== b)
      report(
        path,
        `hodnota se změnila: ${JSON.stringify(a).slice(0, 40)} → ${JSON.stringify(b).slice(0, 40)}`,
      );
  }
  walk(before, after, '');
  return [...out.values()];
}

/** Kresba všech půdorysů, řezů a pohledů; pád nebo prázdná kresba všeho = chyba. */
function drawAll(core, m) {
  let marks = 0;
  for (const id of Object.keys(m.views)) marks += core.drawView(m, id).primitives.length;
  for (const id of Object.keys(m.sections)) marks += core.drawSection(m, id).primitives.length;
  if (!marks) throw new Error('nic se nevykreslilo');
}

/**
 * Otevře vzorový soubor dnešním programem. Vrací { errors } = chyby bez výjimky (neotevře se, poruší celistvost,
 * nesedí s formátem, nejde vykreslit) a { changes } = ztracená nebo změněná data, která potřebují důvod.
 */
export function checkFixture(core, name, text, shapes, { steps, draw = true } = {}) {
  const kind = KINDS.find((k) => k.is(name));
  if (!kind) return { errors: [`${name}: neznámý druh vzoru`], changes: [] };
  const errors = [];
  try {
    const json = JSON.parse(text);
    const opened = kind.open(core, text, steps);
    const model = JSON.parse(JSON.stringify(opened.model));
    for (const i of opened.issues ?? [])
      errors.push(`${name}: celistvost – ${i.message ?? JSON.stringify(i)}`);
    const seen = new Set();
    const bad = (path, what) => {
      // Soubor jen s částí modelu nemá ostatní části.
      if (kind.part && what === 'chybí povinné pole' && !path.includes('.')) return;
      if (!seen.has(path)) errors.push(`${name}: ${path} – ${what}`);
      seen.add(path);
    };
    walkData(shapes.now, model, { bad });
    if (kind.rest && JSON.stringify(kind.rest(json)) !== JSON.stringify(opened.rest))
      errors.push(`${name}: hlavička výběru se změnila`);
    if (draw && opened.full) drawAll(core, opened.full);
    return { errors, changes: dataChanges(shapes.before, kind.raw(json), model) };
  } catch (e) {
    return { errors: [...errors, `${name}: ${e instanceof Error ? e.message : String(e)}`], changes: [] };
  }
}

/** Záznamy tools/prevody-formatu.json, které platí pro vydání (změna přišla po něm), bez zdůvodněných změn. */
export function unexplained(changes, reasons, release, schema) {
  const valid = reasons.filter((r) => r.verze > release.schema && r.verze <= schema);
  return changes.filter(({ path }) => !valid.some((r) => path === r.cesta || path.startsWith(`${r.cesta}.`)));
}

/** Chybné záznamy v seznamu převodů. */
export const badReasons = (reasons) =>
  reasons.filter(
    (r) =>
      !Number.isInteger(r.verze) ||
      !r.cesta?.trim() ||
      !/^(převedeno|doplněno|zahozeno): \S.{4,}/.test(r.duvod ?? ''),
  );
