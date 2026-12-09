// Pokyn uživatele 2026-12-09, migrace: existující projekt dostane tenké čáry schodiště a zábradlí, ale co
// uživatel nastavil jinak než z výroby, zůstane.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { parseProject, serializeProject } from '../persistence/project-file.ts';
import { DISPLAY_PACKAGE_FORMAT, parseDisplayPackage } from './package.ts';
import { defaultLineMeanings } from './items/meanings.ts';
import { displayV13toV14, projectV83toV84 } from './migrate-v83.ts';
import { createDefaultDisplay } from './presets/create.ts';

const K = 'pokyn uživatele 2026-12-09, migrace 83 → 84';
type Obj = Record<string, unknown>;

/** Nastavení zobrazení tak, jak ho uložil program verze 13 (bez významů schodiště). */
function old(change: (d: Obj) => void = () => {}): Obj {
  const d = JSON.parse(JSON.stringify(createDefaultDisplay(sequentialIds()))) as Obj;
  const { stairs: _s, stairsAbove: _a, stairsHidden: _h, ...v13 } = d['lineMeanings'] as Obj;
  d['lineMeanings'] = v13;
  d['schemaVersion'] = 13;
  change(d);
  return d;
}

const meaningsOf = (d: Obj) => d['lineMeanings'] as Record<string, unknown>;
const stylesOf = (d: Obj) => d['styles'] as Record<string, Obj>;
const firstStyle = (d: Obj) => Object.values(stylesOf(d))[0] as Obj;

describe(K, () => {
  it(`${K}: tovární nastavení = stejné jako nový projekt (pero 1), styly beze změny`, () => {
    const before = old();
    const after = displayV13toV14(before);
    expect(meaningsOf(after)).toEqual(defaultLineMeanings());
    expect(after['styles']).toEqual(before['styles']);
  });

  it(`${K}: ručně změněné významy „nad řezem“ a „zakrytá“ schodiště převezme, ostatní nechá`, () => {
    const after = displayV13toV14(
      old((d) => {
        meaningsOf(d)['above'] = { pen: 3, lineType: 'dashed' };
        meaningsOf(d)['hidden'] = { pen: 2, lineType: 'dashed' };
      }),
    );
    expect(meaningsOf(after)['stairsAbove']).toEqual({ pen: 3, lineType: 'dashed' });
    expect(meaningsOf(after)['stairsHidden']).toEqual({ pen: 2, lineType: 'dashed' });
    expect(meaningsOf(after)['above']).toEqual({ pen: 3, lineType: 'dashed' });
    expect(meaningsOf(after)['stairs']).toEqual({ pen: 1, lineType: 'element' });
  });

  it(`${K}: změněný jen typ čáry nad řezem – typ zůstane, tovární pero se ztenčí`, () => {
    const after = displayV13toV14(old((d) => (meaningsOf(d)['above'] = { pen: 5, lineType: 'dashed' })));
    expect(meaningsOf(after)['stairsAbove']).toEqual({ pen: 1, lineType: 'dashed' });
  });

  it(`${K}: přepis významu ve stylu a hodnota položky platí dál`, () => {
    const items = { 'stair.above': { pen: 4 } };
    const after = displayV13toV14(
      old((d) => Object.assign(firstStyle(d), { lineMeanings: { above: { pen: 2 } }, items })),
    );
    expect(firstStyle(after)['lineMeanings']).toEqual({ above: { pen: 2 }, stairsAbove: { pen: 2 } });
    expect(firstStyle(after)['items']).toEqual(items);
  });

  it(`${K}: vlastní pero kategorie schodiště zůstane (významy odkazují na pero prvku)`, () => {
    const after = displayV13toV14(
      old((d) => ((d['categoryGraphics'] as Obj)['stair'] = { hatch: 'material', projectionPen: 4 })),
    );
    expect(meaningsOf(after)['stairs']).toEqual({ pen: 'projection', lineType: 'element' });
    expect(meaningsOf(after)['stairsHidden']).toEqual({ pen: 'projection', lineType: 'dashed' });
  });

  it(`${K}: styl s vlastním perem kategorie nepřebije ručně změněné pero zakrytých čar projektu`, () => {
    const after = displayV13toV14(
      old((d) => {
        meaningsOf(d)['hidden'] = { pen: 2, lineType: 'dashed' };
        firstStyle(d)['categoryGraphics'] = { stair: { projectionPen: 4 } };
      }),
    );
    expect(firstStyle(after)['lineMeanings']).toEqual({ stairs: { pen: 'projection' } });
    expect(meaningsOf(after)['stairsHidden']).toEqual({ pen: 2, lineType: 'dashed' });
  });

  it(`${K}: celý soubor projektu i balíček zobrazení verze 13 se otevřou`, () => {
    const model = createEmptyProject(sequentialIds(), 'Stará');
    const raw = JSON.parse(serializeProject(model)) as Obj;
    raw['display'] = old();
    raw['schemaVersion'] = 83;
    const project = parseProject(JSON.stringify(raw));
    expect(project.ok && project.model.display.lineMeanings.stairs).toEqual({ pen: 1, lineType: 'element' });
    const pack = parseDisplayPackage(JSON.stringify({ ...old(), format: DISPLAY_PACKAGE_FORMAT }));
    expect(pack.ok && pack.settings.lineMeanings?.stairsAbove.pen).toBe(1);
    expect(projectV83toV84({}).display).toBeUndefined();
  });
});
