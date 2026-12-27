// Hlídač připomínek uživatele (pokyn koordinátora 2026-12-27, část tools/hlidac-zmen.mjs): test, jehož název odkazuje na
// připomínku nebo pokyn uživatele, nesmí potichu zmizet. Vzor: 0206daf8e smazal one-actions.test.ts a s ním rychlé
// skládání skříně, stačil k tomu řádek „Testy: …“. Přesun a přejmenování testu úbytek není; vypnutí (skip) je.
const FROM_USER =
  /(připomínk|pokyn|rozhodnut|nález|přán|žádost)\p{L}*\s+(uživatel|architekt)|uživatel\p{L}*\s+\d/iu;
const TEST =
  /^[ \t]*(?:it|test)((?:\.[a-zA-Z]+)*)(?:\((?:(?!^[ \t]*(?:it|test)\b)[^])*?\))?\s*\(\s*(['"`])((?:\\[^]|(?!\2)[^\\])*)\2/gm;
const CONST = /^[ \t]*(?:export )?const (\w+)(?:: string)? =\s*(['"`])((?:\\[^]|(?!\2)[^\\])*)\2/gm;
const OFF = /\.(skip|fixme|todo)\b/;

/** Testy ze zdrojového textu: název s dosazenými konstantami (platí nejbližší nad testem) a tělo. */
export function testsOf(source) {
  const text = source.replace(/\r/g, '');
  const consts = [...text.matchAll(CONST)].map((m) => ({ at: m.index, name: m[1], value: m[3] }));
  const fill = (title, at, depth = 0) =>
    title.replace(/\$\{(\w+)\}/g, (all, name) => {
      const c = consts.filter((x) => x.name === name && x.at < at).at(-1);
      return c && depth < 3 ? fill(c.value, c.at, depth + 1) : all;
    });
  const found = [...text.matchAll(TEST)];
  return found.map((m, i) => ({
    title: fill(m[3], m.index).replace(/\s+/g, ' '),
    off: OFF.test(m[1]),
    body: text.slice(m.index + m[0].length, found[i + 1]?.index ?? text.length),
  }));
}

const lines = (body) =>
  new Set(
    body
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 5),
  );

/** Stejný test pod jiným názvem: většina řádků těla zůstala. */
function sameBody(a, b) {
  const [x, y] = [lines(a.body), lines(b.body)];
  const both = [...x].filter((l) => y.has(l)).length;
  return both > 0 && both / Math.max(x.size, y.size) >= 0.6;
}

/** Názvy testů připomínek uživatele, které mezi texty souborů `before` a `after` ubyly. */
export function lostUserTests(before, after) {
  const old = before.flatMap(testsOf);
  const now = after.flatMap(testsOf).filter((t) => !t.off);
  const had = new Set(old.map((t) => t.title));
  const has = new Set(now.map((t) => t.title));
  const fresh = now.filter((t) => !had.has(t.title));
  return old
    .filter((t) => !t.off && FROM_USER.test(t.title) && !has.has(t.title))
    .filter((t) => {
      // Jeden nový test nahradí jen jeden starý.
      const i = fresh.findIndex((n) => sameBody(t, n));
      if (i >= 0) fresh.splice(i, 1);
      return i < 0;
    })
    .map((t) => t.title);
}

/** Řádek „Zrušil uživatel: <datum a jeho slova>“ ve zprávě commitu. */
export const userCancelled = (message) =>
  /^\s*zrušil uživatel:[^\n]*?(\d{4}-\d{2}-\d{2}|\d{1,2}\.\s*\d{1,2}\.(?:\s*\d{4})?)[^\n]*\p{L}{3}/imu.test(
    message,
  );
