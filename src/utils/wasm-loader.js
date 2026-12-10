/**
 * @fileoverview Streaming WebAssembly loader using `WebAssembly.instantiateStreaming`
 * when served with `application/wasm`, with a safe `arrayBuffer` fallback.
 */

/**
 * Instantiates a WebAssembly module using streaming compilation.
 *
 * @param {string} url
 * @param {WebAssembly.Imports} [importObject={}]
 * @returns {Promise<WebAssembly.WebAssemblyInstantiatedSource>}
 */
export async function loadWasmStreaming(url, importObject = {}) {
  if (typeof WebAssembly.instantiateStreaming === 'function') {
    try {
      const responsePromise = fetch(url);
      return await WebAssembly.instantiateStreaming(responsePromise, importObject);
    } catch {
      // Fallback if server MIME type is not application/wasm
    }
  }

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch WASM module: ${url} (${res.status})`);
  }
  const bytes = await res.arrayBuffer();
  return WebAssembly.instantiate(bytes, importObject);
}
