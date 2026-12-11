// Testovací scény výkresů (návrh výkresových listů, etapa V1): informace o projektu vyplněné vymyšlenými údaji
// (repo je veřejné – žádná skutečná jména, adresy ani čísla autorizace).
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

/** Vymyšlené údaje projektu (jedno volání project.setInfo, jako by je zadala AI). */
function fillProjectInfo(c: SampleContext) {
  c.run('project.setInfo', {
    values: {
      projectName: 'Rodinný dům U Lip',
      jobNumber: 'Z-2026-014',
      stage: 'DSP',
      documentKind: 'Dokumentace pro povolení stavby',
      status: 'Rozpracováno',
      date: '2026-12-11',
      documentVersion: 'A',
      buildingName: 'Novostavba rodinného domu',
      site: 'Lipová Lhota',
      region: 'Vzorový kraj',
      cadastralArea: 'Lipová Lhota',
      parcels: '123/4\n123/5',
      address: 'Lipová Lhota č. p. 000',
      subject: 'Nová stavba\nRodinný dům s jedním bytem',
      clientName: 'Pavla Vzorová',
      clientAddress: 'Ukázková 1\n000 00 Vzorov',
      officeName: 'Ateliér Vzor',
      officeAddress: 'Náměstí Příkladů 2\n000 00 Vzorov',
      officeId: '00000000',
      officeEmail: 'atelier@example.com',
      officeWeb: 'example.com',
      chiefDesigner: 'Ing. arch. Jan Vzorný',
      authorizationNumber: '00000',
      authorizationField: 'A.1 – architektura',
      drawnBy: 'J. Vzorný',
      checkedBy: 'P. Příkladová',
    },
  });
}

export const PROJECT_INFO_SCENE: Sample = {
  key: 'informace-o-projektu',
  title: 'Informace o projektu – panel ⌂ vpravo, skupiny polí, vlastní pole, kancelářský standard',
  kind: 'scena',
  date: '2026-12-11',
  description:
    'Jen s ?flags=vykresy. Malý dům s vyplněnými (vymyšlenými) údaji projektu a vlastním polem „Číslo ' +
    'smlouvy“. Zkus: v pravé liště domeček ⌂ Informace o projektu – skupiny Projekt, Stavba, Investor, ' +
    'Zpracovatel, Projektanti… se sbalují, (i) u pole napoví. Změň stupeň na DPS nebo „vlastní…“, datum ' +
    'kalendářem, parcelní čísla na víc řádků; + Přidat pole, přejmenuj ho, šipkami posuň, ✕ smaže. Ctrl+Z ' +
    'vrátí každou změnu. Uložit jako standard… stáhne kancelář a projektanty, Načíst ze standardu… je vrátí.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 0), vec(0, 8000), vec(10000, 8000), vec(10000, 0)],
      closed: true,
    });
    fillProjectInfo(c);
    c.run('project.addInfoField', { label: 'Číslo smlouvy', group: 'project', value: 'SoD 7/2026' });
  },
};
