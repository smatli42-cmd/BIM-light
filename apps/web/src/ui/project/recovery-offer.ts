// Které projekty nabídnout k obnově po startu stránky (sekce 17, RD-26). Projekt otevřený v jiné kartě se nenabízí:
// ta o práci nepřišla. Po obnovení stránky ale může zámek držet ještě stará stránka (pomalý počítač, velký projekt),
// proto se zamčené projekty hlídají dál a nabídnou se hned, jak se uvolní.
import type { ArchiveMeta } from '@bim-light/core';

export interface OfferSource {
  /** Projekty s neuloženou prací, od nejnovějšího. */
  recoverable(): Promise<ArchiveMeta[]>;
  /** Klíče projektů otevřených v jiných kartách. */
  elsewhere(): Promise<ReadonlySet<string>>;
  wait(ms: number): Promise<void>;
}

const RECHECK_MS = 500;
/** Jak dlouho se na uvolnění čeká (15 s); déle drží zámek jen opravdu otevřená karta. */
const TRIES = 30;

/**
 * Volá `show` se seznamem hned a pak při každé změně. Nabízí jen práci z doby před startem: projekty neuložené
 * nebo zamčené při první kontrole, ne to, co uživatel rozdělá až potom.
 */
export async function watchRecovery(src: OfferSource, show: (list: ArchiveMeta[]) => void): Promise<void> {
  let list = await src.recoverable();
  let elsewhere = await src.elsewhere();
  const before = new Set([...list.map((m) => m.key), ...elsewhere]);
  const locked = new Set(elsewhere);
  show(list.filter((m) => !elsewhere.has(m.key)));
  for (let i = 0; i < TRIES && locked.size > 0; i++) {
    await src.wait(RECHECK_MS);
    elsewhere = await src.elsewhere();
    const freed = [...locked].filter((k) => !elsewhere.has(k));
    if (!freed.length) continue;
    for (const k of freed) locked.delete(k);
    // Stará stránka mohla práci dopsat až po první kontrole, proto se seznam čte znovu.
    list = await src.recoverable();
    show(list.filter((m) => before.has(m.key) && !elsewhere.has(m.key)));
  }
}
