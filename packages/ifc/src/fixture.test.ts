// Zařizovací předměty v IFC (docs/navrh-zarizovaci-predmety.md kap. 6, akceptační list Z6 7): výrobek, vývody, předstěna.
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { mockupBath } from '../../core/src/fixture/test-bath.ts';
import { must } from '../../core/src/ai/scenario-helpers.ts';
import { loadTestKernel } from '../../core/src/testing/solid-kernel.ts';
import { exportIfcReport } from './export.ts';
import { ifcReader, stepProblems } from './testing.ts';

const T = 'navrh-zarizovaci-predmety 6';
let read: Awaited<ReturnType<typeof ifcReader>>;
beforeAll(async () => {
  await loadTestKernel();
  read = await ifcReader();
});
const rows = (text: string, entity: string) =>
  [...text.matchAll(new RegExp(`=${entity}\\((.*)\\);`, 'g'))].map((m) => m[1] ?? '');

describe(`${T}: zařizovací předměty v IFC`, () => {
  it(`${T}: vývody jsou porty předmětu – sprcha a umyvadlo teplá, studená, umyvadlo i WC odpad`, () => {
    const c = mockupBath();
    const { text } = exportIfcReport(c.ai.model());
    expect(stepProblems(text)).toEqual([]);
    const ports = rows(text, 'IFCDISTRIBUTIONPORT');
    const n = (k: string) => ports.filter((p) => p.includes(`.${k}.`)).length;
    expect([n('DOMESTICHOTWATER'), n('DOMESTICCOLDWATER'), n('WASTEWATER')]).toEqual([2, 2, 2]);
    expect(rows(text, 'IFCRELNESTS')).toHaveLength(3);
    const ifc = read(text);
    expect(ifc.lines(WebIFC.IFCDISTRIBUTIONPORT)).toHaveLength(6);
    ifc.close();
    expect(rows(exportIfcReport(c.ai.model(), { ports: false }).text, 'IFCDISTRIBUTIONPORT')).toEqual([]);
  });

  it(`${T}: výrobce, kód a popis nese typ, předstěna je PLUMBINGWALL`, () => {
    const c = mockupBath();
    const typeId = must(c.ai.model().items[c.wc]).typeId;
    c.ai.call('itemType.update', { typeId, maker: 'Laufen', code: 'H820', description: 'WC bez okraje' });
    c.ai.call('wallFront.create', { wallId: c.top, to: 2400 });
    const { text } = exportIfcReport(c.ai.model());
    expect(stepProblems(text)).toEqual([]);
    expect(rows(text, 'IFCPROPERTYSINGLEVALUE').filter((p) => /Laufen|H820/.test(p))).toHaveLength(2);
    expect(rows(text, 'IFCSANITARYTERMINALTYPE').filter((p) => p.includes('WC bez okraje'))).toHaveLength(1);
    expect(rows(text, 'IFCWALL').filter((p) => p.includes('.PLUMBINGWALL.'))).toHaveLength(1);
  });
});
