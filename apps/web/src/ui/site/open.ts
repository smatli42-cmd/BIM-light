// Otevření oken situace a zápis stažených dat příkazy jádra; jedno stažení = jeden krok Zpět.
import { jtskToPlan, type Id } from '@bim-light/core';
import { browserPlatform } from '../../platform/browser.ts';
import type { Session } from '../../session/session.ts';
import { siteUi } from '../../session/site-ui.ts';
import { openInActive } from '../../session/windows.ts';
import { todayIn } from '../terrain/open.ts';
import type { Net } from '../terrain/wizard-data.ts';
import { BackdropAdder, type Got } from './add.ts';
import { BackdropCheck, type Fresh } from './check.ts';

/** Založí situaci a otevře ji. */
export function newSite(s: Session) {
  const r = s.run('situace.create', {});
  const id = r.ok ? r.created[0] : undefined;
  if (id) openInActive(s, id);
}

const from = (day: string) => ({ origin: 'cuzk', fetched: day }) as const;

/** Příkaz a jeho parametry; počítají se až po předchozích krocích. */
type Step = readonly [string, () => unknown];

/** Příkazy jako jeden krok Zpět; když některý neprojde, projekt se nezmění. */
function runAll(s: Session, label: string, steps: readonly Step[]): boolean {
  const mark = s.editor.mark();
  for (const [name, params] of steps)
    if (!s.run(name, params()).ok) {
      s.editor.rollback(mark);
      return false;
    }
  s.editor.squash(mark, label);
  return true;
}

/** Uloží stažené podklady, výřez a měřítko pohledu; když některý příkaz neprojde, projekt se nezmění. */
export function saveBackdrops(s: Session, viewId: Id, day: string, got: Got): boolean {
  const { box, parcels, photo, georef, scale } = got;
  const steps: Step[] = [];
  if (georef) steps.push(['project.setGeoreference', () => georef]);
  if (parcels)
    steps.push(['site.setParcels', () => ({ parcels: parcels.map((p) => ({ ...p, ...from(day) })), box })]);
  if (photo) steps.push(['site.addBackdrop', () => ({ viewId, image: { ...photo, ...from(day) } })]);
  steps.push([
    'situace.setFrame',
    () => {
      const g = s.model.project.georef;
      return {
        viewId,
        scale,
        frame: { min: jtskToPlan(g, [box.x0, box.y0]), max: jtskToPlan(g, [box.x1, box.y1]) },
      };
    },
  ]);
  return runAll(s, 'Přidat podklady', steps);
}

export function openAdd(s: Session, viewId: Id, net: Net = browserPlatform) {
  // Zamčený pohled by stažené podklady nepřijal; řekne to dřív, než něco odejde.
  if (s.model.views[viewId]?.locked)
    return void s.toast(
      'Situace je zamčená na styl. Odemkni ji v Obsah › Pohledy, pak přidej podklady.',
      'bad',
    );
  const day = todayIn(browserPlatform.now());
  siteUi(s).adder = new BackdropAdder(
    () => s.model,
    viewId,
    net,
    day,
    () => {
      // Všechno je v projektu: okno se zavře samo.
      if (siteUi(s).adder?.finished) siteUi(s).adder = null;
      s.changed();
    },
    (got) => saveBackdrops(s, viewId, day, got),
  );
  s.changed();
}

export function closeAdd(s: Session) {
  siteUi(s).adder?.close();
  siteUi(s).adder = null;
  s.changed();
}

function replaceStep(day: string, f: Fresh): Step {
  if ('parcels' in f)
    return [
      'site.setParcels',
      () => ({ parcels: f.parcels.map((p) => ({ ...p, ...from(day) })), box: f.box }),
    ];
  return [
    'site.replaceBackdrop',
    () => ({ backdropId: f.key, image: { box: f.box, data: f.data, ...from(day) } }),
  ];
}

/** Zkontrolovat: hned se zeptá ČÚZK, projekt nemění. */
export function openCheck(s: Session, net: Net = browserPlatform) {
  const day = todayIn(browserPlatform.now());
  const check = new BackdropCheck(
    () => s.model,
    net,
    () => s.changed(),
    (list) =>
      runAll(
        s,
        'Nahradit podklady novějšími',
        list.map((f) => replaceStep(day, f)),
      ),
  );
  siteUi(s).check = check;
  s.changed();
  return check.start();
}

export function closeCheck(s: Session) {
  siteUi(s).check?.close();
  siteUi(s).check = null;
  s.changed();
}
