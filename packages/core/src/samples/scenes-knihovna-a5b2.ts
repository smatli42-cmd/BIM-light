// Testovací scéna Knihovna › Nábytek A5b-2 (docs/maketa-moje-atypy.md body 6–9): vymyšlená předsíň – botník B01
// a dvě jeho kopie z knihovny (příkaz atypLibrary.place). Knihovna je mimo projekt, scéna ji neplní: kopie proto
// hlásí „V knihovně už není“ – Uložit znovu založí položku a další stavy jdou vyzkoušet krok po kroku.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { atypPackage } from '../atyp-library/pack.ts';
import type { Sample, SampleContext } from './types.ts';

function copies(c: SampleContext, src: Id) {
  const entry = {
    format: 'bim-light-atyp',
    id: 'ukazka-botnik',
    name: 'Botník 900',
    kind: 'cabinet',
    version: 1,
    savedAt: '2026-12-21T10:00:00.000Z',
    package: atypPackage(c.model, src),
  };
  for (const x of [1400, 2600]) c.run('atypLibrary.place', { entry, storeyId: c.storeyId, point: vec(x, 0) });
}

export const KNIHOVNA_A5B2_SCENE: Sample = {
  key: 'knihovna-a5b2',
  title: 'Knihovna A5b-2 – stav kopie, Co se změní, import, Starší verze',
  kind: 'scena',
  date: '2026-12-21',
  description:
    'Předsíň (vymyšlené rozměry): botník B01 a dvě jeho kopie z knihovny. Zkus: vyber kopii → v info boxu ' +
    '„V knihovně už není“ → Uložit znovu. Druhou kopii pak uvidíš jako upravenou nebo starší: změň šířku první ' +
    'kopie a Uložit jako v2 → druhá kopie hlásí novější verzi → Co se změní… (oranžové kusy, varování šířky) → ' +
    'Aktualizovat. V Knihovně › Nábytek přetáhni dlaždici na kategorii; v panelu Položka Starší verze a Vybrat ' +
    've výkresu. Exportovat… a Importovat… ukáže stav položek a volbu Nahradit / Ponechat obě / Přeskočit.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(-600, -600), vec(4000, -600), vec(4000, 1800), vec(-600, 1800)],
      closed: true,
    });
    const [b] = c.run('cabinet.create', {
      storeyId: c.storeyId,
      point: vec(0, 0),
      ...{ width: 900, height: 1000, depth: 350, doors: 2, shelves: 2 },
    });
    c.run('cabinet.update', { cabinetId: b as Id, mark: 'B01', name: 'Botník' });
    copies(c, b as Id);
  },
};
