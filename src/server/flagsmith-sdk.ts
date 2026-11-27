import { Flagsmith } from "@flagsmith/nodejs";

const g = globalThis as unknown as { __fpSdk?: Flagsmith };

/** Singleton SDK client with events on (exposures + trackEvent). */
export function sdk(): Flagsmith {
  if (g.__fpSdk) return g.__fpSdk;
  const apiUrl = process.env.FLAGSMITH_API_URL, environmentKey = process.env.FLAGSMITH_ENVIRONMENT_KEY;
  if (!apiUrl || !environmentKey) throw new Error("FLAGSMITH_API_URL / FLAGSMITH_ENVIRONMENT_KEY not set");
  const base = apiUrl.replace(/\/?$/, "/");
  g.__fpSdk = new Flagsmith({
    environmentKey,
    apiUrl: base,
    enableEvents: true,
    // the SDK appends "v1/events" to this
    eventProcessorConfig: { eventsApiUrl: base.replace(/v1\/$/, "") },
  });
  return g.__fpSdk;
}
