// Scéna police (navrh-editor-skrine 7.2 body 1–3, E4a–c): šatní deska se zrcadlem a háčky, plovoucí police,
// dlouhá police s hláškou průhybu, regál bez zad se skleněnou policí, vitrína s rámovými a celoskleněnými dvířky.
import { describe, expect, it } from 'vitest';
import { cabinetParts } from '../cabinet/parts.ts';
import { shelfSpans } from '../cabinet/spans.ts';
import { drawSection } from '../section/draw.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from './index.ts';

describe('navrh-editor-skrine 7.2: scéna police', () => {
  it('navrh-editor-skrine 7.2 body 1–3: všechny kusy scény, hláška průhybu u P3, vitrína rozpadlá na vlysy a sklo', () => {
    const m = buildSample(findSample('police')!, sequentialIds());
    const by = (mark: string) => Object.values(m.cabinets).find((c) => c.mark === mark)!;
    expect(by('P1').boards.map((b) => b.role)).toEqual(['panel', 'mirror', 'shelfFixed']);
    expect(shelfSpans(m, by('P3'))[0]!.ok).toBe(false);
    expect(by('R1').boards.some((b) => b.role === 'back')).toBe(false);
    expect(by('R1').boards.some((b) => b.role === 'glass')).toBe(true);
    const rows = cabinetParts(m, by('V1'));
    expect(rows.find((r) => r.name === 'vlys svislý')?.width).toBe(50);
    expect(rows.find((r) => r.name === 'dvířka celoskleněná, sklo čiré')?.thickness).toBe(6);
    const view = Object.values(m.sections).find((s) => s.name === 'Předsíň')!;
    const roles = drawSection(m, view.id).primitives.map((p) => p.source.role);
    expect(roles.some((r) => r.startsWith('zrcadlo'))).toBe(true);
    expect(roles.some((r) => r.startsWith('sklo'))).toBe(true);
  });
});
