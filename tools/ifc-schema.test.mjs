// Soubor IFC proti schématu IFC4 (docs/revize/2026-12-29-vystupy.md část 2): druhy a počty atributů, povinné hodnoty,
// výčty a třídy odkazů podle typů knihovny web-ifc. Všechny ukázky pouští `node tools/kontrola-vystupu.mjs`.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildSample, findSample, sequentialIds } from '../packages/core/src/index.ts';
import { exportIfcReport } from '../packages/ifc/src/index.ts';
import { parseStep, readSchema, SchemaCheck } from '../packages/ifc/src/outputs/schema.ts';

const dts = readFileSync(new URL('../node_modules/web-ifc/ifc-schema.d.ts', import.meta.url), 'utf8');
const check = new SchemaCheck(readSchema(dts));

describe('základy 1: IFC podle schématu IFC4', () => {
  // atika = oplechování, strechy = kusy rovin bez objemu, strecha-podlazi = pás stěny nulové výšky.
  it.each(['atika', 'strechy', 'strecha-podlazi', 'vikyr-siroky'])(
    'základy 1: ukázka %s nemá chybu',
    (key) => {
      const text = exportIfcReport(buildSample(findSample(key), sequentialIds())).text;
      expect(check.problems(parseStep(text))).toEqual([]);
    },
  );

  it('návrhy 12-30 / A14: vpusti, adresa stavby a stavebník projdou schématem', () => {
    const m = buildSample(findSample('odvodneni'), sequentialIds());
    const values = { address: 'Smyšlená 12\nVymyšlenov', clientName: 'Jan Vzorový' };
    const project = { ...m.project, info: { values, custom: [] } };
    const { text } = exportIfcReport({ ...m, project });
    expect(text).toContain('IFCPOSTALADDRESS');
    expect(check.problems(parseStep(text))).toEqual([]);
  });

  it('základy 1: kontrola pozná špatný výčet, chybějící hodnotu, prázdný seznam i cizí odkaz', () => {
    const lines = [
      "#1=IFCMATERIAL('Beton',$,$);",
      '#2=IFCCLOSEDSHELL(());',
      '#3=IFCFACETEDBREP(#1);',
      "#4=IFCPROPERTYSINGLEVALUE('A',$,'text',$);",
      "#5=IFCPROPERTYSINGLEVALUE($,$,IFCLABEL('text'),$);",
      "#6=IFCCOVERING('0123456789012345678901',$,$,$,$,$,$,$,.COPING.);",
    ];
    const found = check.problems(parseStep(lines.join('\n'))).map((s) => s.split(':')[0]);
    expect(found).toEqual([
      'IfcClosedShell.CfsFaces',
      'IfcFacetedBrep.Outer',
      'IfcPropertySingleValue.NominalValue',
      'IfcPropertySingleValue.Name',
      'IfcCovering.PredefinedType',
    ]);
  });
});
