// Port mostu naživo na požádání (navrh-most-nazivo, oprava 2026-12-09): most se spouští v každém okně Claude Code
// ve složce BIM-light, ale port drží jen okno, které program potřebuje. Otevře ho první nástroj app_* (app_list
// „volá“, app_use, …); když se do 2 min žádná stránka nepřipojí, port se zavře. Odpojení poslední stránky = zavřít
// po 2 min (čas na opětovné připojení); dokud je stránka připojená, port drží. Most s volbou `stay` (proměnná
// BIM_LIGHT_LIVE_STAY=1, okno AI pro práci v programu) otevře port hned při startu a drží ho do konce. Spouštění serveru a hodiny jdou
// zvenku – test běží bez sítě s falešnými hodinami (live-port.test.ts).
import { LIVE_PORTS } from '@bim-light/core';
import type { LivePages } from './live-pages.ts';
import { startLiveServer, type LiveServer } from './live-server.ts';

/** Jak dlouho drží port bez připojené stránky (po app_list i po odpojení), ms. */
export const IDLE_MS = 120_000;

export interface LivePortOptions {
  readonly ports?: readonly number[];
  /** Spuštění serveru (v testu náhrada bez sítě). */
  readonly start?: (pages: LivePages, ports: readonly number[]) => Promise<LiveServer | null>;
  readonly idleMs?: number;
  /** Port otevřít hned a držet ho, dokud most neskončí. */
  readonly stay?: boolean;
}

/** Stálý most a všechny porty obsazené: jak často zkusit znovu, ms. */
export const STAY_RETRY_MS = 30_000;

/** Zpráva pro AI, když jsou všechny porty obsazené (app_list › bridgeError). */
export const fullMessage = (count: number) =>
  `Všech ${count} portů mostu drží jiná okna Claude Code (s programem pracovat nejde). Řekni uživateli: ` +
  'zavři nebo archivuj okno Claude Code, které program nepotřebuje, a zkus to znovu (app_list).';

export class LivePort {
  private server: LiveServer | null = null;
  private opening: Promise<void> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Do kdy držet port bez stránky (ms). */
  private until = 0;
  private full = false;
  private ended = false;
  private readonly ports: readonly number[];

  constructor(
    private readonly pages: LivePages,
    private readonly o: LivePortOptions = {},
  ) {
    this.ports = o.ports?.length ? o.ports : LIVE_PORTS;
    pages.onCount((n, looked) => {
      // Lhůtu obnoví jen připojená stránka; ta, která most jen zkouší, ji neprodlužuje.
      if (!looked) this.renew();
      if (n > 0) this.cancelIdle();
      else this.armIdle();
    });
  }

  /** Stálý most: otevře port hned; když jsou všechny obsazené, zkouší to dál. Jiný most = nic. */
  async stay(): Promise<void> {
    if (!this.o.stay || this.ended) return;
    await this.open();
    if (this.server) return;
    const retry = setTimeout(() => void this.stay(), STAY_RETRY_MS);
    (retry as { unref?: () => void }).unref?.();
  }

  /** Port, na kterém most poslouchá; 0 = zavřeno (nebo obsazeno). */
  port(): number {
    return this.server?.port ?? 0;
  }

  /** Při posledním otevření byly všechny porty obsazené: srozumitelná zpráva pro app_list; jinak null. */
  fullError(): string | null {
    return this.full && !this.server ? fullMessage(this.ports.length) : null;
  }

  /** Nástroj potřebuje program: otevřít port (když není) a bez stránky ho držet IDLE_MS. */
  async open(): Promise<void> {
    if (!this.server) {
      this.opening ??= this.start().finally(() => (this.opening = null));
      await this.opening;
    }
    if (!this.server || this.pages.connected()) return;
    this.renew();
    if (this.pages.list().length === 0) this.armIdle();
  }

  private async start() {
    const start = this.o.start ?? ((p, ports) => startLiveServer(p, { ports }));
    // Chyba spuštění (třeba neplatný port v BIM_LIGHT_LIVE_PORTS) = most bez portu, ne pád nástroje app_*.
    this.server = await start(this.pages, this.ports).catch((e: unknown) => {
      console.error(`BIM-light most naživo: port nejde otevřít (${String(e)})`);
      return null;
    });
    this.full = !this.server;
    if (this.server) console.error(`BIM-light most naživo: ws://127.0.0.1:${this.server.port}`);
  }

  private renew() {
    this.until = Date.now() + (this.o.idleMs ?? IDLE_MS);
  }

  /** Zavřít port, až lhůta bez připojené stránky vyprší. */
  private armIdle() {
    if (!this.server || this.o.stay) return;
    this.cancelIdle();
    this.timer = setTimeout(() => void this.close(), Math.max(0, this.until - Date.now()));
    (this.timer as { unref?: () => void }).unref?.();
  }

  private cancelIdle() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  /** Zavře port (nečinnost nebo konec mostu); další nástroj app_* ho otevře znovu. */
  async close(): Promise<void> {
    this.ended = true;
    await this.opening; // zavření během otevírání počká, ať port neunikne
    this.cancelIdle();
    const s = this.server;
    this.server = null;
    if (!s) return;
    this.pages.stopCalling();
    await s.close();
    console.error('BIM-light most naživo: port zavřen (žádná stránka)');
  }
}
