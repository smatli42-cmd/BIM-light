// Připojené stránky BIM-light (most naživo, navrh-most-nazivo část 4, M1). Stránka po připojení pošle `hello`,
// most odpoví `welcome` (nebo `refuse` při jiné verzi protokolu) a pak jí posílá volání nástrojů a čeká na
// odpovědi. Přenos je schovaný za PageSocket – test jde bez sítě s falešnou stránkou (live-pages.test.ts),
// skutečný WebSocket je v live-server.ts. Odpojení během volání = chyba `disconnected` (RC 6).
import {
  LIVE_PROTOCOL_VERSION,
  parsePageMessage,
  type LiveHello,
  type LiveReply,
  type ToolReply,
} from '@bim-light/core';
import { callName, Disconnects, type Waiting } from './disconnects.ts';
import { LateCalls } from './late-calls.ts';

/** Spojení se stránkou (WebSocket nebo jeho náhrada v testu). */
export interface PageSocket {
  send(text: string): void;
  close(code?: number, reason?: string): void;
  onMessage(fn: (text: string) => void): void;
  onClose(fn: () => void): void;
}

export interface PageInfo {
  readonly appId: string;
  readonly projectName: string;
  /** GlobalId otevřeného projektu (starší stránka ho neposílá). */
  readonly projectId?: string;
  readonly url: string;
  readonly appVersion: string;
  readonly schemaVersion: number;
  /** Projekt právě upravuje AI (otevřená dávka mostu nebo okna AI). */
  readonly busy: boolean;
  /** Uživatel ve stránce teprve vybírá okno Claude Code; na volání zatím neodpoví. */
  readonly waiting?: true;
}

export interface LivePagesOptions {
  /** Jméno klienta MCP (Claude Code), pro pruh „AI připojena (…)“ ve stránce. */
  readonly client: () => string;
  /** Port, na kterém most poslouchá (jde stránce ve `welcome`). */
  readonly port: () => number;
  /** Složka okna Claude Code a čas spuštění mostu – stránka podle nich ukáže, ke kterému oknu se připojuje. */
  readonly folder?: string;
  readonly startedAt?: string;
  /** Jak dlouho čekat na odpověď stránky (ms). */
  readonly timeoutMs?: number;
  /** Volat pořád, když žádná stránka není připojená (BIM_LIGHT_LIVE_STAY), ne jen 2 min po app_list. */
  readonly stay?: boolean;
  /** Hodiny (ms) – v testu pevné, pro platnost „volá vás“. */
  readonly now?: () => number;
}

/** Jak dlouho platí „volá vás“ po app_list bez stránky (ms). */
export const CALLING_MS = 120_000;

interface Page {
  info: PageInfo;
  /** Zkouší most sama na pozadí; dokud se nepřipojí, AI o ní neví. */
  readonly background: boolean;
  readonly socket: PageSocket;
  readonly pending: Map<number, (r: ToolReply) => void>;
  /** Volání bez odpovědi, i ta, na která už most čekat přestal. */
  readonly asked: Map<number, Waiting>;
}

const DISCONNECTED: ToolReply = {
  ok: false,
  error: {
    code: 'disconnected',
    message:
      'Stránka BIM-light se odpojila; rozpracovaná dávka se v programu vrátila. Zavolej app_list: ' +
      'stránka se obvykle do půl minuty připojí sama, jinak ji připojí uživatel (Soubor › Připojit AI); pak app_use.',
  },
};

const TIMEOUT =
  'Stránka BIM-light neodpověděla včas (nejspíš počítá něco delšího). ' +
  'Zápis se přesto mohl provést: zavolej app_state, pole lateCalls řekne, jestli se provedl (done) nebo ne (skipped). ' +
  'Nezopakuj ho dřív, než to víš.';

/** Název a GlobalId projektu ze zprávy stránky (GlobalId jen od novější stránky). */
const projectOf = (m: { projectName: string; projectId?: string | undefined }) => ({
  projectName: m.projectName,
  ...(m.projectId ? { projectId: m.projectId } : {}),
});

/** Tento most, jak ho vidí stránka v nabídce Připojit AI (app_list › bridge). */
export interface BridgeInfo {
  readonly port: number;
  readonly folder?: string;
  readonly startedAt?: string;
}

export class LivePages {
  private readonly pages = new Map<string, Page>();
  /** Zápisy bez včasné odpovědi a jak dopadly (app_state › lateCalls). */
  readonly late = new LateCalls();
  /** Kdy se která stránka odpojila a co počítala. */
  readonly disconnects = new Disconnects();
  private seq = 0;
  private callSeq = 0;
  /** Do kdy (ms) most „volá“ – stránka ho v nabídce Připojit AI zvýrazní; 0 = nevolá. */
  private callingUntil = 0;
  private callingTimer: ReturnType<typeof setTimeout> | null = null;
  private label = '';
  private countListeners: ((count: number, looked: boolean) => void)[] = [];

  constructor(private readonly options: LivePagesOptions) {}

  /** Čemu se AI v tomto okně věnuje (app_list › label) – v nabídce Připojit AI za složkou. */
  setLabel(label: string) {
    if (!label || label === this.label) return;
    this.label = label;
    this.announce();
  }

  /**
   * Změna počtu stránek u mostu (port na požádání – live-port.ts). `looked` = přišla nebo odešla stránka, která most jen
   * hledá a nepřipojila se (stránky to na pozadí zkoušejí opakovaně, port kvůli tomu nesmí zůstat otevřený).
   */
  onCount(fn: (count: number, looked: boolean) => void) {
    this.countListeners.push(fn);
  }

  private counted(looked = false) {
    for (const fn of this.countListeners) fn(this.pages.size, looked);
  }

  /** Je připojená aspoň jedna stránka (ne jen taková, která mosty teprve hledá)? */
  connected(): boolean {
    return this.list().some((p) => !p.waiting);
  }

  /** Nové spojení: stránka se zapíše až po platném `hello`. */
  attach(socket: PageSocket) {
    let page: Page | null = null;
    socket.onMessage((raw) => {
      const msg = parsePageMessage(raw);
      if (!msg) return;
      if (msg.type === 'hello') page = page ?? this.hello(socket, msg);
      else if (page && msg.type === 'status') {
        const { waiting, ...info } = page.info;
        this.skipped(page);
        page.info = { ...info, ...projectOf(msg), busy: msg.busy };
        // Stálý most přestal volat: ostatní stránky se k němu už samy nepřipojí.
        if (waiting && this.options.stay) this.announce();
      } else if (page && msg.type === 'reply') this.reply(page, msg);
    });
    socket.onClose(() => {
      if (!page) return;
      this.pages.delete(page.info.appId);
      // Stránka, která most jen zkoušela nebo čekala na výběr, se neodpojila od práce.
      if (!page.info.waiting) this.disconnects.add(page.info.appId, [...page.asked.values()]);
      for (const done of page.pending.values()) done(DISCONNECTED);
      page.pending.clear();
      this.late.closed(page.info.appId);
      if (this.options.stay && !page.info.waiting) this.announce();
      this.counted(!!page.info.waiting);
    });
  }

  private hello(socket: PageSocket, msg: LiveHello): Page | null {
    if (msg.protocol !== LIVE_PROTOCOL_VERSION) {
      const message = `Most umí protokol ${LIVE_PROTOCOL_VERSION}, stránka ${msg.protocol} – aktualizuj program nebo most.`;
      socket.send(JSON.stringify({ type: 'refuse', message }));
      socket.close(1008, 'protocol');
      return null;
    }
    const appId = `app-${++this.seq}`;
    const { url, appVersion, schemaVersion, busy } = msg;
    const page: Page = {
      info: {
        appId,
        ...projectOf(msg),
        url,
        appVersion,
        schemaVersion,
        busy,
        ...(msg.choosing ? { waiting: true } : {}),
      },
      background: !!msg.background,
      socket,
      pending: new Map(),
      asked: new Map(),
    };
    this.pages.set(appId, page);
    socket.send(this.welcome());
    this.counted(!!msg.choosing);
    return page;
  }

  private welcome(): string {
    const welcome = { type: 'welcome', protocol: LIVE_PROTOCOL_VERSION, client: this.options.client() };
    return JSON.stringify({ ...welcome, ...this.bridgeInfo(), ...(this.calling() ? { calling: true } : {}) });
  }

  private nowMs(): number {
    return this.options.now?.() ?? Date.now();
  }

  /** AI v tomto okně hledá stránku: 2 min „volá vás“; připojené stránky (otevřená nabídka) to dostanou hned. */
  startCalling(): string {
    this.callingUntil = this.nowMs() + CALLING_MS;
    this.announce();
    // Po vypršení se stránky (otevřená nabídka Připojit AI) dozví, že most už nevolá (MV1209-1).
    if (this.callingTimer) clearTimeout(this.callingTimer);
    this.callingTimer = setTimeout(() => this.stopCalling(), CALLING_MS);
    (this.callingTimer as { unref?: () => void }).unref?.();
    return new Date(this.callingUntil).toISOString();
  }

  /** Okno už pracuje ve stránce (app_use), nebo volání vypršelo – stránky to dostanou hned (MV1209-1). */
  stopCalling() {
    if (this.callingTimer) clearTimeout(this.callingTimer);
    this.callingTimer = null;
    if (!this.callingUntil) return;
    this.callingUntil = 0;
    this.announce();
  }

  /** Nové `welcome` všem stránkám (změna „volá vás“). */
  private announce() {
    for (const p of this.pages.values()) p.socket.send(this.welcome());
  }

  calling(): boolean {
    return (!!this.options.stay && !this.connected()) || this.nowMs() < this.callingUntil;
  }

  private reply(page: Page, msg: LiveReply) {
    const fallback = { code: 'error', message: 'Chyba stránky' };
    const r: ToolReply = msg.ok ? { ok: true, data: msg.data } : { ok: false, error: msg.error ?? fallback };
    this.late.replied(page.info.appId, msg.id, r);
    // Odpovídá v pořadí: na dřívější volání už neodpoví.
    for (const id of page.asked.keys()) if (id <= msg.id) page.asked.delete(id);
    this.skipped(page);
    const done = page.pending.get(msg.id);
    page.pending.delete(msg.id);
    done?.(r);
  }

  /** Stránka se ozvala: volání po lhůtě už nezačne, takže při odpojení nepočítala je. */
  private skipped(page: Page) {
    const now = Date.now();
    for (const [id, w] of page.asked) if (w.until < now) page.asked.delete(id);
  }

  /** Port mostu naživo; 0 = port zavřený (otevře ho nástroj app_*) nebo obsazený. */
  port(): number {
    return this.options.port();
  }

  bridgeInfo(): BridgeInfo {
    const { startedAt } = this.options;
    const folder = [this.options.folder, this.label].filter(Boolean).join(' – ');
    return { port: this.options.port(), ...(folder ? { folder } : {}), ...(startedAt ? { startedAt } : {}) };
  }

  list(): PageInfo[] {
    return [...this.pages.values()].filter((p) => !(p.background && p.info.waiting)).map((p) => p.info);
  }

  has(appId: string): boolean {
    return this.pages.has(appId);
  }

  /** Zavolá nástroj ve stránce; odpojení nebo nečinnost stránky = chyba, nikdy výjimka. */
  call(appId: string, tool: string, args: Record<string, unknown>, timeoutMs?: number): Promise<ToolReply> {
    const page = this.pages.get(appId);
    if (!page) return Promise.resolve(DISCONNECTED);
    const repeated = this.late.repeated(appId, tool, args);
    if (repeated) return Promise.resolve(repeated);
    const id = ++this.callSeq;
    this.late.sent(appId, id, tool, args);
    const ms = timeoutMs ?? this.options.timeoutMs ?? 60_000;
    const since = Date.now();
    page.asked.set(id, { tool: callName(tool, args), since, until: since + ms });
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        page.pending.delete(id);
        this.late.timedOut(appId, id, tool, args);
        resolve({ ok: false, error: { code: 'timeout', message: TIMEOUT } });
      }, ms);
      page.pending.set(id, (r) => {
        clearTimeout(timer);
        resolve(r);
      });
      page.socket.send(JSON.stringify({ type: 'call', id, tool, args, until: since + ms }));
    });
  }

  /** Zavře všechna spojení (konec mostu). */
  closeAll() {
    if (this.callingTimer) clearTimeout(this.callingTimer);
    for (const p of this.pages.values()) p.socket.close(1001, 'bridge-exit');
  }
}
