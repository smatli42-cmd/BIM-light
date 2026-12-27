// Soubor v jiném formátu dat, než má most (docs/postup-ci-prepinace.md 8): pracovní verze programu má starší formát
// než most z `main`. Uložení mostem by soubor převedlo a pracovní verze by ho už neotevřela – proto jen
// s výslovným overwrite a původní soubor zůstane vedle.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { backupFileName, projectSchema, SCHEMA_VERSION } from '@bim-light/core';
import { FileError } from './files.ts';

/** Kopie souboru vedle něj; existující zálohu nepřepíše. Vrací cestu kopie. */
function backup(path: string, schema: number): string {
  const name = backupFileName(basename(path), schema);
  const at = (n: number) => join(dirname(path), n ? name.replace(/\.bim$/, ` ${n + 1}.bim`) : name);
  let n = 0;
  while (existsSync(at(n))) n++;
  try {
    writeFileSync(at(n), readFileSync(path));
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    throw new FileError(`Soubor se nepřepsal, zálohu ${at(n)} nejde zapsat: ${why}`);
  }
  return at(n).replace(/\\/g, '/');
}

/** Před přepsáním `path`: jiný formát zastaví, s `overwrite` starší soubor zálohuje. Vrací pole do výsledku uložení. */
export function beforeOverwrite(path: string, overwrite: boolean): { backup?: string } {
  const schema = existsSync(path) ? projectSchema(readFileSync(path, 'utf8')) : undefined;
  if (schema === undefined || schema === SCHEMA_VERSION) return {};
  if (schema > SCHEMA_VERSION)
    throw new FileError(
      `Soubor ${path} má novější formát dat (${schema}) než most (${SCHEMA_VERSION}) – nepřepíšu ho; ulož jinam (path).`,
    );
  if (!overwrite)
    throw new FileError(
      `Soubor ${path} má starší formát dat (${schema}), uložením by dostal ${SCHEMA_VERSION}. Program, který ho uložil ` +
        '(třeba pracovní verze …/BIM-light/prace/), by ho pak neotevřel. Řekni to uživateli: buď ulož jinam (path), ' +
        'nebo převeď (overwrite: true; původní soubor zůstane vedle jako „před převodem“).',
    );
  return { backup: backup(path, schema) };
}
