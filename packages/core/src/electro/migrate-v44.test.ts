import { describe, expect, it } from 'vitest';
import { DEFAULT_ELECTRO_GROUPS } from './groups.ts';
import { projectV44toV45 } from './migrate-v44.ts';

const color = (id: string) => DEFAULT_ELECTRO_GROUPS.find((g) => g.id === id)?.color;
type Groups = Record<string, { color: string }>;

describe('rozhodnutí uživatele 2026-11-28 / elektro barvy: každá skupina má vlastní odstín', () => {
  it('rozhodnutí uživatele 2026-11-28 / elektro barvy: žádné dvě skupiny nemají stejnou barvu', () => {
    const colors = DEFAULT_ELECTRO_GROUPS.map((g) => g.color.toLowerCase());
    expect(new Set(colors).size).toBe(colors.length);
  });

  it('rozhodnutí uživatele 2026-11-28 / elektro barvy: rodina barev z legendy – data modrá vedle tyrkysového zabezpečení, řízení vínové vedle červeného silnoproudu', () => {
    expect(color('eg-security')).toBe('#21b8cf');
    expect(color('eg-power')).toBe('#f03d3d');
    expect(color('eg-data')).toBe('#1f73c7');
    expect(color('eg-control')).toBe('#a3234f');
  });

  it('základ 9: migrace 44 → 45 změní jen skupiny s původní barvou, upravenou barvu nechá', () => {
    const out = projectV44toV45({
      electroGroups: {
        'eg-data': { id: 'eg-data', name: 'Data', color: '#21B8CF', order: 3 },
        'eg-control': { id: 'eg-control', name: 'Řízení', color: '#123456', order: 7 },
        'eg-power': { id: 'eg-power', name: 'Silnoproud', color: '#f03d3d', order: 1 },
      },
    });
    const groups = out['electroGroups'] as Groups;
    expect(groups['eg-data']?.color).toBe('#1f73c7');
    expect(groups['eg-control']?.color).toBe('#123456');
    expect(groups['eg-power']?.color).toBe('#f03d3d');
  });
});
