// Projekt otevřený v této kartě (RD-26): zámek prohlížeče (Web Locks) na klíč projektu. Druhá karta ho nedostane
// a otevře projekt jako kopii, takže si karty nepřepíšou verze ani soubor. Zámek zmizí sám se zavřením nebo
// pádem karty. Prohlížeč bez zámků se chová jako dřív (všechno volné).
import { storageName } from './channel.ts';

const lockName = (key: string) => storageName(`bim-light-projekt:${key}`);
const locks = () => (typeof navigator === 'undefined' ? undefined : navigator.locks);

/** Zámky této karty: klíč projektu → uvolnění. */
const held = new Map<string, () => void>();

/** Zabere projekt pro tuto kartu; false = drží ho jiná karta. */
export async function claimProject(key: string): Promise<boolean> {
  const api = locks();
  if (!api || held.has(key)) return true;
  return new Promise<boolean>((resolve) => {
    api
      .request(lockName(key), { ifAvailable: true }, (lock) => {
        if (!lock) return resolve(false);
        return new Promise<void>((release) => {
          held.set(key, release);
          resolve(true);
        });
      })
      .catch(() => resolve(true));
  });
}

/** Tato karta drží jen projekt, který má otevřený; ostatní pustí. */
export function holdOnly(key: string) {
  for (const [k, release] of held)
    if (k !== key) {
      held.delete(k);
      release();
    }
  void claimProject(key);
}

/** Klíče projektů otevřených v jiných kartách. */
export async function openElsewhere(): Promise<ReadonlySet<string>> {
  const all = await locks()
    ?.query()
    .catch(() => undefined);
  const prefix = lockName('');
  const names = (all?.held ?? []).flatMap((l) => (l.name?.startsWith(prefix) ? [l.name] : []));
  return new Set(names.map((n) => n.slice(prefix.length)).filter((k) => !held.has(k)));
}

const runName = (run: string) => storageName(`bim-light-beh:${run}`);

/** Zámek běhu stránky (záznam kroků): drží se do konce stránky, po pádu zmizí sám. */
export async function holdRun(run: string): Promise<void> {
  const api = locks();
  if (!api) return;
  await new Promise<void>((resolve) => {
    api
      .request(runName(run), () => {
        resolve();
        return new Promise<void>(() => undefined);
      })
      .catch(() => resolve());
  });
}

/** Běhy otevřených karet; null = prohlížeč zámky neumí. */
export async function liveRuns(): Promise<ReadonlySet<string> | null> {
  const all = await locks()
    ?.query()
    .catch(() => undefined);
  if (!all) return null;
  const prefix = runName('');
  // I zámek, o který karta teprve žádá: právě se spouští.
  return new Set(
    [...(all.held ?? []), ...(all.pending ?? [])].flatMap((l) =>
      l.name?.startsWith(prefix) ? [l.name.slice(prefix.length)] : [],
    ),
  );
}
