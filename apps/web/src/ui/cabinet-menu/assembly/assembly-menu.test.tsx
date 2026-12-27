// Levý panel sestavy (docs/maketa-menu-nabytku.md, etapa 6): klik v panelu udělá totéž co jeden příkaz a je jedním krokem
// Zpět. Kusy, společné díly od kusu do kusu, pracovní deska s rohy a spoji, vestavby a nastavení celé sestavy.
import { worktopGeometry, type Cabinet, type Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { assemblyPick, setAssemblyPick, windowAssembly } from '../../../session/assembly-editor.ts';
import { asmKind, asmMenuOf, closeAsmPage } from '../../../session/assembly-menu.ts';
import { cutoutClick } from '../../../session/assembly-cutout.ts';
import { asmToolHint } from '../../../session/assembly-tool.ts';
import { softItem, softTool } from '../../../session/assembly-soft.ts';
import { openCabinetEditor } from '../../../session/section-windows.ts';
import { Session } from '../../../session/session.ts';
import { asmRig } from '../../../testing/asm-rig.tsx';
import { byId, installDom, must } from '../../../testing/tiny-dom.ts';
import { TARGETS } from '../targets.ts';
import { ASM_CATALOG, ASM_GROUPS } from './catalog.ts';
import { itemsOnTop } from './deck.ts';

installDom();
const { AssemblyMenu } = await import('./AssemblyMenu.tsx');
const M = 'maketa-menu-nabytku 6 / panel sestavy';
const rig = () => asmRig(AssemblyMenu);
type Rig = ReturnType<typeof rig>;

/** Kolik kroků Zpět přibylo. */
const steps = (r: Rig, run: () => void) => {
  const was = r.s.editor.mark().seq;
  run();
  return r.s.editor.mark().seq - was;
};
const outlinePoints = (r: Rig) =>
  must(must(worktopGeometry(r.s.model, must(r.s.model.worktops[r.top]))).outline[0]).outer.length;
const xOf = (r: Rig, id: Id) => Math.round((r.s.model.cabinets[id] as Cabinet).position.x);

describe(`${M}: kusy`, () => {
  it(`${M}: Doprava vymění kus se sousedem jedním krokem, na konci řekne proč ne`, () => {
    const r = rig();
    const [a, b] = r.lower as [Id, Id];
    r.show('kus', 'nastavit');
    expect(steps(r, () => r.click('asm-move-right'))).toBe(1);
    expect([xOf(r, a), xOf(r, b)]).toEqual([600, 0]);
    r.click('asm-move-left');
    expect(steps(r, () => r.click('asm-move-left'))).toBe(0);
    expect(xOf(r, a)).toBe(0);
  });

  it(`${M}: šířka kusu v poli posune zbytek řady, Vyjmout ho pustí ze sestavy a nechá stát`, () => {
    const r = rig();
    const [a, b] = r.lower as [Id, Id];
    r.show('kus', 'nastavit');
    r.fill('asm-piece-width', 800);
    expect(xOf(r, b)).toBe(800);
    r.click('asm-piece-leave');
    expect(r.a().memberIds).not.toContain(a);
    expect(r.s.model.cabinets[a]).toBeDefined();
    expect(asmKind(r.s, r.a())).toBeNull();
  });

  it(`${M}: Nová skříňka přijde vedle vybraného kusu a je hned vybraná`, () => {
    const r = rig();
    r.show('kus', 'pridat');
    r.click('cm-fn-pridatKus', 'asm-new-side-left');
    r.fill('asm-new-width', 300);
    expect(steps(r, () => r.click('asm-new-kitchen-base'))).toBe(1);
    const made = must(r.s.model.cabinets[assemblyPick(r.id) ?? '']);
    expect(made.corpus?.width).toBe(300);
    expect(xOf(r, made.id)).toBe(-300);
    expect(r.s.model.worktops[r.top]?.cabinetIds).toContain(made.id);
  });

  it(`${M}: řádek kusu vybere, křížek vyjme a Připojit sestavu ji vlije do téhle`, () => {
    const r = rig();
    const at = { storeyId: r.a().storeyId, point: { x: 6000, y: 0 }, width: 1200, kind: 'wardrobe' };
    r.s.run('assembly.createRow', at);
    const other = must(Object.values(r.s.model.furnitureAssemblies).find((o) => o.id !== r.id));
    const n = r.a().memberIds.length + other.memberIds.length;
    r.show('nic', 'pridat', 'sestavy');
    r.click(`asm-merge-${other.id}`);
    expect(r.a().memberIds).toHaveLength(n);
    r.show('nic', 'pridat', 'kusy');
    const row = must(r.ids().find((t) => t.startsWith('asm-row-') && !t.endsWith('-x')));
    r.click(`${row}-x`);
    expect(r.a().memberIds).toHaveLength(n - 1);
  });
});

describe(`${M}: společné díly`, () => {
  it(`${M}: první a poslední kus natáhne díl mezi nimi, druhý klik na dlaždici nástroj odloží`, () => {
    const r = rig();
    const [, b, c] = r.lower as [Id, Id, Id];
    r.show('nic', 'pridat', 'spolecne');
    r.click('asm-span-range', 'cm-fn-sSokl');
    expect(r.ids()).toContain('cm-tool');
    r.click('cm-fn-sSokl');
    expect(r.ids()).not.toContain('cm-tool');
    r.click('cm-fn-sSokl');
    setAssemblyPick(r.s, r.id, c);
    expect(steps(r, () => setAssemblyPick(r.s, r.id, b))).toBe(1);
    const made = must(r.s.model.cabinets[assemblyPick(r.id) ?? '']);
    expect(made.shared).toMatchObject({ kind: 'plinth', from: b, to: c });
  });

  it(`${M}: Přes celou sestavu z rozdělaného rozsahu; konec soklu má Rovný a Vratka`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'spolecne');
    r.click('asm-span-range', 'cm-fn-sKryci', 'cm-range-all');
    expect(asmKind(r.s, r.a())).toBe('spolecny');
    r.fill('shared-overhang', 25);
    const top = must(r.s.model.cabinets[assemblyPick(r.id) ?? '']);
    expect(top.shared).toMatchObject({ kind: 'topCover', params: { overhang: 25 } });
    r.show('sokl', 'nastavit');
    r.click('shared-returns-own');
    expect(r.ids()).toEqual(expect.arrayContaining(['shared-end-left', 'shared-end-right', 'shared-depth']));
  });
});

describe(`${M}: pracovní deska`, () => {
  it(`${M}: roh se vybere v obrázku a poloměr je v kresbě desky`, () => {
    const r = rig();
    r.show('deska', 'nastavit', 'rohy');
    const flat = outlinePoints(r);
    r.click('top-corner-2');
    r.fill('top-radius', 80);
    expect(r.s.model.worktops[r.top]?.corners).toHaveLength(1);
    const now = outlinePoints(r);
    expect(now).toBeGreaterThan(flat);
    r.click('top-corners-sharp');
    expect(r.s.model.worktops[r.top]?.corners).toBeUndefined();
  });

  it(`${M}: rovný spoj přidá dlaždice, míra od levého konce ho posune a křížek zruší (kontrola-menu 5 bod 1)`, () => {
    const r = rig();
    const joints = () => r.s.model.worktops[r.top]?.joints;
    r.show('nic', 'pridat', 'pracdeska');
    r.click('cm-fn-spojR');
    expect(joints()).toEqual([1200]);
    r.fill('top-joint-1', 900);
    expect(joints()).toEqual([900]);
    r.click('top-joint-add');
    expect(joints()).toEqual([900, 1650]);
    r.click('top-joint-1-x');
    expect(joints()).toEqual([1650]);
  });

  it(`${M}: Výřez klikem do půdorysu přijde na místo kliknutí a nástroj skončí`, () => {
    const r = rig();
    r.show('deska', 'pridat');
    r.click('cm-fn-vyrez');
    expect(steps(r, () => cutoutClick(r.s, r.id, 'plan', { x: 900, y: 300 }))).toBe(1);
    expect(r.s.model.worktops[r.top]?.cutouts?.[0]).toMatchObject({ x: 900, y: 300, width: 500 });
    expect(cutoutClick(r.s, r.id, 'plan', { x: 900, y: 300 })).toBe(false);
  });

  it(`${M}: Zpět vrátí desku s nástrojem Výřez v ruce: další klik ho odloží a platí zase pro výběr`, () => {
    const r = rig();
    r.show('deska', 'pridat');
    r.click('cm-fn-vyrez');
    r.s.run('worktop.delete', { worktopIds: [r.top] });
    expect(cutoutClick(r.s, r.id, 'plan', { x: 900, y: 300 })).toBe(false);
    expect(asmToolHint(r.id)).toBeNull();
  });

  it(`${M}: deska nad volnou skříňkou bez sestavy (od AI) se otevře a sestava vznikne`, () => {
    const s = new Session();
    const storeyId = Object.keys(s.model.storeys)[0] as Id;
    const at = { template: 'kitchen-base', storeyId, point: { x: 0, y: 0 } };
    const made = s.run('cabinet.createFromTemplate', at);
    const c = must(s.model.cabinets[made.ok ? (made.created[0] as Id) : '']);
    s.run('worktop.create', { cabinetIds: [c.id] });
    openCabinetEditor(s, c.id);
    must(TARGETS.pracDeska).run({ s, c });
    const a = must(Object.values(s.model.furnitureAssemblies)[0]);
    expect(asmKind(s, a)).toBe('deska');
  });

  it(`${M}: jediná skříňka dostane desku i sestavu jedním krokem a otevře se editor sestavy`, () => {
    const s = new Session();
    const storeyId = Object.keys(s.model.storeys)[0] as Id;
    const made = s.run('cabinet.createFromTemplate', {
      ...{ template: 'kitchen-base', storeyId, point: { x: 0, y: 0 } },
    });
    const c = must(s.model.cabinets[made.ok ? (made.created[0] as Id) : '']);
    openCabinetEditor(s, c.id);
    must(TARGETS.varna).run({ s, c });
    expect(Object.keys(s.model.furnitureAssemblies)).toHaveLength(0);
    const was = s.editor.mark().seq;
    must(TARGETS.pracDeska).run({ s, c });
    expect(s.editor.mark().seq - was).toBe(1);
    const a = must(Object.values(s.model.furnitureAssemblies)[0]);
    expect(windowAssembly(s, s.active)?.id).toBe(a.id);
    expect(asmKind(s, a)).toBe('deska');
    must(TARGETS.varna).run({ s, c });
    expect(softTool(s, a)).toMatchObject({ template: 'hob' });
    s.undo();
    expect(Object.keys(s.model.worktops)).toHaveLength(0);
    expect(Object.keys(s.model.furnitureAssemblies)).toHaveLength(0);
  });
});

describe(`${M}: vestavby a nastavení`, () => {
  it(`${M}: trouba jde do vybrané skříňky s čelem i bez; bez výběru panel řekne, co kliknout`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'vestavby');
    expect(r.ids()).toContain('cm-page');
    expect(r.ids().filter((t) => t.startsWith('asm-into-')).length).toBeGreaterThan(3);
    r.click(must(r.ids().find((t) => t.startsWith('asm-into-'))));
    expect(asmMenuOf(r.s, r.a()).page).toBe('vestavby');
    r.click('cm-fn-trouba');
    const slot = () => Object.values(r.s.model.items).filter((x) => x.mount?.kind === 'slot');
    expect(slot()).toHaveLength(1);
    // Vložený spotřebič má vybranou přihrádku a pod ní, proč se do niky nevejde.
    expect(r.ids()).toContain('space-appliance');
    r.click('cm-fn-integr');
    const c = must(r.s.model.cabinets[assemblyPick(r.id) ?? '']);
    expect(JSON.stringify(c)).toContain('"integrated"');
  });

  it(`${M}: trouba bez vybrané skříňky je nástroj: klik na skříňku ji osadí, druhý klik na obrázek ho odloží`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'vestavby');
    r.click('cm-fn-trouba');
    expect(asmToolHint(r.id)).toContain('Klikněte na skříňku');
    r.click('cm-fn-trouba');
    expect(asmToolHint(r.id)).toBeNull();
    r.click('cm-fn-trouba');
    expect(steps(r, () => r.click(must(r.ids().find((t) => t.startsWith('asm-into-')))))).toBe(1);
    expect(asmToolHint(r.id)).toBeNull();
    expect(Object.values(r.s.model.items).some((x) => x.mount?.kind === 'slot')).toBe(true);
  });

  it(`${M}: digestoř přijde nad varnou desku, výška nad deskou je pole; Delete v panelu smaže varnou desku`, () => {
    const r = rig();
    r.show('varna', 'nastavit');
    const hob = must(softItem(r.s, r.a()));
    expect(r.ids()).toEqual(expect.arrayContaining(['cm-item-left', 'cm-item-width', 'cm-item-move']));
    r.click('asm-hood-add');
    const lift = must(r.ids().find((t) => t.startsWith('asm-hood-lift-')));
    r.fill(lift, 700);
    expect(byId(r.root, lift).value).toBe('700');
    const free = must(r.ids().find((t) => t.startsWith('asm-hood-free-')));
    const kusy = r.a().memberIds.length;
    r.click(free);
    expect(r.a().memberIds).toHaveLength(kusy - 1);
    expect(r.ids()).not.toContain(free);
    r.show('varna', 'nastavit');
    r.click('cm-delete');
    expect(itemsOnTop(r.s.model, must(r.s.model.worktops[r.top])).map((x) => x.id)).toEqual([hob.id]);
  });

  it(`${M}: rozměry celé linky, název a rozpustit`, () => {
    const r = rig();
    r.show('nic', 'nastavit');
    r.fill('asm-size-width', 2700);
    r.fill('asm-size-height', 920);
    const z1 = must(worktopGeometry(r.s.model, must(r.s.model.worktops[r.top]))).z1;
    expect(Math.round(z1)).toBe(920);
    expect(byId(r.root, 'asm-size-width').value).toMatch(/2\s?700/);
    r.show('nic', 'nastavit', 'poloha');
    expect(r.ids()).toContain('asm-name');
    expect(closeAsmPage(r.s, r.a())).toBe(true);
    r.draw();
    expect(steps(r, () => r.s.run('assembly.dissolve', { assemblyId: r.id }))).toBe(1);
  });

  it(`${M}: hledání najde funkci i podle běžného slova a přehled má devět skupin makety`, async () => {
    const { searchAsm } = await import('./AddTab.tsx');
    expect(searchAsm('polštář').map((x) => x.id)).toEqual(['sedak', 'operak']);
    expect(searchAsm('indukce').map((x) => x.id)).toEqual(['varna']);
    expect(ASM_CATALOG.map((g) => ASM_GROUPS[g].name)).toHaveLength(9);
    const r = rig();
    r.show('nic', 'pridat');
    expect(r.ids()).toEqual(expect.arrayContaining(ASM_CATALOG.map((g) => `cm-group-${g}`)));
  });
});
