import { encode } from 'uqr';

/** Real, scannable QR module matrix for `text` (medium error correction, 2-module quiet zone). */
export function buildQrMatrix(text: string): boolean[][] {
  return encode(text, { ecc: 'M', border: 2 }).data;
}
