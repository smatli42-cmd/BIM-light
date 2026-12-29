// Kontrola stěn nesmí hlásit, co chybou není (revize 12-29): panel Kontrola plný planých hlášení nikdo nečte.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { fixture } from '../testing/fixture.ts';
import { checkWalls } from './walls.ts';

const kinds = (f: ReturnType<typeof fixture>) => checkWalls(f.model).map((i) => i.kind);
const sample = (key: string) => checkWalls(buildSample(findSample(key)!, sequentialIds())).map((i) => i.kind);

describe('revize 12-29 / kontrola stěn: planá hlášení', () => {
  it('dvě stěny vedle sebe s mezerou (dilatace, dvojitá stěna) nenapojené nejsou', () => {
    const f = fixture();
    f.line(vec(0, 0), vec(4000, 0));
    f.line(vec(0, 350), vec(4000, 350));
    expect(kinds(f)).toEqual([]);
  });

  it('rovnoběžná stěna v pokračování s mezerou 60 mm nenapojená je', () => {
    const f = fixture();
    f.line(vec(0, 0), vec(4000, 0));
    f.line(vec(4060, 0), vec(8000, 0));
    expect(new Set(kinds(f))).toEqual(new Set(['unconnected']));
  });

  it('roh, kterému uživatel zakázal napojení, se nehlásí', () => {
    expect(sample('napojeni-sten')).toEqual([]);
  });

  it('nová stěna místo vybouraného úseku navazuje na stávající, bouraná se s novou nespojuje', () => {
    expect(sample('z10-vybourani')).toEqual([]);
  });

  it('stěna z obrysu konce nemá, napojit ji nejde', () => {
    expect(sample('stena-obrys')).toEqual([]);
  });

  it.each(['vikyr-siroky', 'vikyr-typ'])('čelo vikýře ve výřezu zdi pod ním se nepřekrývá: %s', (key) => {
    expect(sample(key)).toEqual([]);
  });

  it('jiná stěna přes zeď s vikýřem se hlásí dál', () => {
    const m = buildSample(findSample('vikyr-siroky')!, sequentialIds());
    const front = Object.values(m.elements).find((w) => 'generator' in w && w.generator?.key === 'front')!;
    const { generator: _, ...plain } = front as typeof front & { generator?: unknown };
    const bad = { ...m, elements: { ...m.elements, [front.id]: plain as typeof front } };
    expect(checkWalls(bad).map((i) => i.kind)).toContain('overlap');
  });
});
