// Přepínače podhledů na jednom místě: tvary hran (P4) a pohled na strop s panelem Přidat / Nastavit (P5). Panel P5
// hrany potřebuje, jeho přepínač je proto zapne také.
import { flag } from '../flags.ts';

/** Pohled na strop se otevírá sám, panel má Přidat / Nastavit, předlohy a dvě okna. */
export const stropOn = (): boolean => flag('podhledy-strop');

/** Tvary hran jdou nastavit. */
export const edgesOn = (): boolean => flag('podhledy-hrany') || stropOn();
