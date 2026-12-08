// Testovací scéna k nástroji Materiály (rozhodnutí uživatele 2026-12-08): místnost ze zateplených stěn,
// v projektu materiály přidané hromadně (material.createMany) a načtené z knihovny (material.load).
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';

export const MATERIALS_SCENE: Sample = {
  key: 'materialy',
  title: 'Materiály – záložka v Editoru typů, „…“ u výběru, knihovna',
  kind: 'scena',
  date: '2026-12-08',
  description:
    'Místnost ze zateplených stěn; v projektu jsou navíc dvě malby a tepelná omítka přidané jedním příkazem ' +
    'a XPS z knihovny. Zkus: Editor typů › záložka Materiály – vlevo materiály po kategoriích s λ, vpravo ' +
    'vlastnosti včetně λ, ρ, c a μ; + Nový, Duplikovat, Smazat (s náhradou, když se používá), Načíst ' +
    'z knihovny… (zaškrtni a Načíst vybrané). V záložce Stěny klikni u materiálu vrstvy na „…“: otevře se ' +
    'záložka Materiály s tím materiálem, založ nebo vyber jiný a dej Použít – vrstva ho dostane a okno se ' +
    'vrátí zpět (Esc = zpět bez změny). „…“ je i u trámů, povrchů, podbití, schodišť, překladu okna a ve ' +
    'vrstvách vybrané stěny. Panel Materiály vpravo má tlačítko + Nový.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Obvodová zateplená 465'),
      points: [vec(0, 0), vec(0, 4000), vec(6000, 4000), vec(6000, 0)],
      closed: true,
    });
    c.line(vec(3000, 0), vec(3000, 4000), { typeId: c.type('Příčka 125') });
    c.run('material.load', { keys: ['insulation-xps'] });
    c.run('material.createMany', {
      materials: [
        { name: 'Malba zelená', category: 'Povrchové úpravy', color: '#cfe0b8', hatchId: 'hatch.bez-srafy' },
        { name: 'Malba modrá', category: 'Povrchové úpravy', color: '#c4d6e8', hatchId: 'hatch.bez-srafy' },
        {
          name: 'Omítka tepelněizolační',
          category: 'Omítky',
          color: '#e8e0cc',
          hatchId: 'hatch.omitky',
          lambda: 0.09,
          density: 350,
          heatCapacity: 1000,
          mu: 6,
        },
      ],
    });
  },
};
