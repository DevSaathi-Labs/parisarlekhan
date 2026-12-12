const MAX_NO_NAVSTART_RETRIES = 2;

export async function runLighthouseWithRetry(runLighthouse, url, options) {
  for (let attempt = 0; ; attempt += 1) {
    const result = await runLighthouse(url, options);
    const runtimeError = result?.lhr?.runtimeError;
    const isNoNavStart =
      runtimeError?.code === 'NO_NAVSTART' ||
      runtimeError?.message?.includes('NO_NAVSTART');

    if (!isNoNavStart || attempt >= MAX_NO_NAVSTART_RETRIES) {
      return result;
    }

    console.warn(`[lhci] retrying ${url} after NO_NAVSTART (${attempt + 1}/${MAX_NO_NAVSTART_RETRIES})`);
  }
}
