// Web Worker kompresi foto: decode + perkecil + encode di luar main thread supaya admin tetap responsif.
import { decodeAndEncode } from './resize';

self.onmessage = async (event: MessageEvent<{ id: number; file: Blob }>) => {
  const { id, file } = event.data;
  try {
    const value = await decodeAndEncode(file);
    self.postMessage({ id, ok: true, value });
  } catch (error) {
    self.postMessage({ id, ok: false, error: error instanceof Error ? error.message : String(error) });
  }
};
