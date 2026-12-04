// Uloží vzorový projekt kódem rozbaleného starého jádra (volá make-sample.mjs, běží v samostatném procesu).
// Argumenty: kořen rozbaleného repa, výstupní soubor projektu, výstupní soubor balíčku zobrazení.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const [root, out, displayOut] = process.argv.slice(2);
const src = (p) => pathToFileURL(`${root}/packages/core/src/${p}`).href;
const { fixture, room } = await import(src('testing/fixture.ts'));
const { serializeProject } = await import(src('persistence/project-file.ts'));
const { exportDisplayPackage } = await import(src('style/package.ts'));
const f = fixture();
room(f);
writeFileSync(displayOut, exportDisplayPackage(f.model.display));
writeFileSync(out, serializeProject(f.model));
console.log(`${out}: schéma ${f.model.schemaVersion}, prvků ${Object.keys(f.model.elements).length}`);
