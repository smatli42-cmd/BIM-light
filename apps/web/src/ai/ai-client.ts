// Spojení s API Claude z prohlížeče (K6, navrh-schodiste-ai B2): oficiální SDK, vlastní klíč uživatele.
// Volání jde přímo z prohlížeče na api.anthropic.com (SDK pošle hlavičku pro přímý přístup z prohlížeče –
// `dangerouslyAllowBrowser`); přijatelné jen proto, že klíč je uživatelův a nikam jinam se neposílá.
// Server sám přepne na náhradní model, když hlavní požadavek odmítne (fallbacks: 'default').
// Chyby převádí na srozumitelnou českou hlášku; model projektu se při chybě nikdy nemění (AI pracuje na kopii).
import Anthropic from '@anthropic-ai/sdk';
import type {
  BetaMessage,
  BetaMessageParam,
  BetaTextBlockParam,
  BetaTool,
} from '@anthropic-ai/sdk/resources/beta/messages/messages';
import type { AiModel } from './ai-models.ts';

export interface AiRequest {
  readonly system: string;
  readonly tools: readonly BetaTool[];
  readonly messages: readonly BetaMessageParam[];
}

/** Jedno volání API; testy a e2e ho nahrazují (žádné klíče v testech). */
export type AiSend = (req: AiRequest, signal: AbortSignal) => Promise<BetaMessage>;

export const MAX_TOKENS = 16000;

export function createSend(apiKey: string, model: AiModel): AiSend {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2 });
  return (req, signal) => {
    const system: BetaTextBlockParam[] = [{ type: 'text', text: req.system }];
    return client.beta.messages.create(
      {
        model: model.id,
        max_tokens: MAX_TOKENS,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: model.effort },
        // Mezipaměť promptu: nástroje, pokyny i dosavadní rozhovor se v dalším kole čtou levně.
        cache_control: { type: 'ephemeral' },
        system,
        tools: [...req.tools],
        messages: [...req.messages],
      },
      { signal },
    );
  };
}

/** Přerušil uživatel (tlačítko Přerušit)? */
export const isAbort = (e: unknown) =>
  e instanceof Anthropic.APIUserAbortError || (e instanceof Error && e.name === 'AbortError');

/** Srozumitelná hláška k chybě volání API. */
export function describeApiError(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError)
    return 'Neplatný klíč k API – zkontroluj ho v Nastavení AI (nebo vytvoř nový v Claude Console).';
  if (e instanceof Anthropic.PermissionDeniedError)
    return 'Klíč nemá oprávnění k tomuto modelu – zkus jiný model nebo klíč.';
  if (e instanceof Anthropic.RateLimitError)
    return 'Překročený limit API (příliš mnoho požadavků za minutu nebo vyčerpaný kredit) – zkus to za chvíli.';
  if (e instanceof Anthropic.PaymentRequiredError)
    return 'Na účtu API chybí kredit – dobij ho v Claude Console (Billing).';
  if (e instanceof Anthropic.BadRequestError) return `API požadavek odmítlo: ${e.message}`;
  if (e instanceof Anthropic.APIConnectionError)
    return 'Chyba sítě – nepodařilo se spojit s api.anthropic.com. Zkontroluj připojení.';
  if (
    e instanceof Anthropic.OverloadedError ||
    e instanceof Anthropic.ServiceUnavailableError ||
    e instanceof Anthropic.InternalServerError
  )
    return 'Služba Claude je teď přetížená nebo má potíže – zkus to za chvíli.';
  if (e instanceof Anthropic.APIError) return `Chyba API (${e.status ?? '?'}): ${e.message}`;
  return `Chyba: ${e instanceof Error ? e.message : String(e)}`;
}
