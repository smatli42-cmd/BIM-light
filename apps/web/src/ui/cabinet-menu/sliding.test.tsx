// Posuvné dveře v panelu nábytku (docs/navrh-posuvne-dvere.md 5): kování obrázkem, míry v polích, řez s kótami podle
// právě nastavených hodnot. Klik v panelu dá totéž co příkaz cabinet.setSliding.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { menuRig } from '../../testing/menu-rig.tsx';
import { byId, fire, ids, installDom } from '../../testing/tiny-dom.ts';
import { cabinetElevation } from '../cabinet-panel/elevation.ts';
import { Slide } from '../cabinet-panel/face-pic.tsx';

installDom();
const { MenuPanel } = await import('./MenuPanel.tsx');
const P = 'navrh-posuvne-dvere 5';

function rig() {
  const r = menuRig(MenuPanel);
  r.s.run('cabinet.setCorpus', { cabinetId: r.id, plinth: 80 });
  r.show('nic', 'pridat', 'posuvne');
  return {
    ...r,
    sl: () => r.c().sliding,
    write(testid: string, value: number | string) {
      const el = byId(r.root, testid);
      Object.assign(el, { value: String(value) });
      for (const k of ['input', 'change', 'blur']) fire(el, k, { currentTarget: el });
      r.draw();
    },
  };
}

describe(P, () => {
  it(`${P}: obrázek kování nasadí dveře a další klik je přestaví`, () => {
    const r = rig();
    r.click('cm-fn-posMezi');
    expect(r.sl()).toMatchObject({ system: 'board', fill: 'board' });
    r.click('cm-fn-posRam');
    expect(r.sl()).toMatchObject({ system: 'frame', fill: 'mirror' });
    r.click('cm-fn-posPred');
    expect(r.sl()).toMatchObject({ system: 'front' });
  });

  it(`${P}: mezera v hloubce a překrytí na šířku jsou dvě různá pole`, () => {
    const r = rig();
    r.click('cm-fn-posMezi');
    r.write('cm-sliding-gap', 25);
    expect(r.sl()).toMatchObject({ gap: 25, overlap: 30 });
    r.write('cm-sliding-overlap', 40);
    expect(r.sl()).toMatchObject({ gap: 25, overlap: 40 });
  });

  it(`${P}: odsazení a kolejnice jdou přepsat a vrátit podle kování jedním krokem`, () => {
    const r = rig();
    r.click('cm-fn-posMezi');
    expect(ids(r.root)).not.toContain('cm-sliding-auto');
    r.write('cm-sliding-setback', 20);
    r.write('cm-sliding-top-w', 90);
    r.write('cm-sliding-top-h', 45);
    r.write('cm-sliding-bottom-w', 60);
    r.write('cm-sliding-bottom-h', 9);
    const own = {
      setback: 20,
      topRailWidth: 90,
      topRailHeight: 45,
      bottomRailWidth: 60,
      bottomRailHeight: 9,
    };
    expect(r.sl()).toMatchObject(own);
    r.click('cm-sliding-auto');
    for (const k of Object.keys(own)) expect(r.sl()).not.toHaveProperty(k);
    r.s.undo();
    expect(r.sl()).toMatchObject(own);
  });

  it(`${P}: čelo v editoru – posuvná křídla mají směr posunu, ne stranu pantu (deska i zrcadlo)`, () => {
    const r = rig();
    for (const tile of ['cm-fn-posMezi', 'cm-fn-posRam']) {
      r.click(tile);
      const fronts = cabinetElevation(r.s.model, r.c()).fronts.filter((f) => !f.drawer);
      expect(fronts.map((f) => f.slide)).toEqual([1, -1]);
      expect(fronts.every((f) => f.hinge === undefined)).toBe(true);
    }
  });

  it(`${P}: šipka posunu na čele má ve stylech barvu čáry (úklid stylů ji jednou smazal)`, () => {
    const arrow = Slide({ r: { x: 0, y: 0, w: 100, h: 200 }, dir: 1 });
    const css = readFileSync('apps/web/src/styles/cabinet-pics.css', 'utf8');
    expect(css).toMatch(new RegExp(`\\.${arrow.props.class} \\{\\s+stroke: var`));
  });

  it(`${P}: spotřebič v dráze křídel ohlásí skříň nahoře v panelu`, () => {
    const r = rig();
    r.click('cm-fn-posMezi');
    expect(ids(r.root)).not.toContain('sliding-warnings');
    const put = { template: 'oven', mount: { kind: 'slot', cabinetId: r.id, path: [0] } };
    expect(r.s.run('item.place', put).ok).toBe(true);
    r.draw();
    expect(ids(r.root)).toContain('sliding-warnings');
  });
});
