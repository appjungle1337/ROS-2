import { canonicalStringify } from './canonical.js';

// FNV-1a 64-bit over the UTF-8 bytes of the text, as 16 lowercase hex digits.
// offset basis 0xcbf29ce484222325, prime 0x100000001b3 = 2^40 + 0x1b3.
//
// The 64-bit state is kept as two unsigned 32-bit halves (hi, lo) instead of a BigInt, and the UTF-8 bytes
// are produced inline instead of through TextEncoder. Output is identical to the BigInt form, including
// lone surrogates, which TextEncoder encodes as U+FFFD (EF BF BD).
//
// state * prime = state * 0x1b3 + (state << 40)  (mod 2^64):
//   lo' = (lo * 0x1b3) mod 2^32
//   hi' = (hi * 0x1b3 + carry(lo * 0x1b3) + (lo << 8)) mod 2^32
// lo * 0x1b3 < 2^41, so it is exact in a double.
const TWO_32 = 4294967296;

export function fnv1a64String(text) {
  const s = String(text);
  let hi = 0xcbf29ce4;
  let lo = 0x84222325;
  const n = s.length;

  for (let i = 0; i < n; i += 1) {
    let c = s.charCodeAt(i);
    if (c < 0x80) {
      lo = (lo ^ c) >>> 0;
      const t = lo * 0x1b3;
      hi = (Math.imul(hi, 0x1b3) + Math.floor(t / TWO_32) + (lo << 8)) >>> 0;
      lo = t >>> 0;
      continue;
    }

    // Multi-byte: work out the code point (or U+FFFD for a lone surrogate), then hash its UTF-8 bytes.
    if (c >= 0xd800 && c <= 0xdbff) {
      const d = i + 1 < n ? s.charCodeAt(i + 1) : 0;
      if (d >= 0xdc00 && d <= 0xdfff) {
        c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00);
        i += 1;
      } else {
        c = 0xfffd;
      }
    } else if (c >= 0xdc00 && c <= 0xdfff) {
      c = 0xfffd;
    }

    let count, b0, b1 = 0, b2 = 0, b3 = 0;
    if (c < 0x800) {
      count = 2; b0 = 0xc0 | (c >> 6); b1 = 0x80 | (c & 0x3f);
    } else if (c < 0x10000) {
      count = 3; b0 = 0xe0 | (c >> 12); b1 = 0x80 | ((c >> 6) & 0x3f); b2 = 0x80 | (c & 0x3f);
    } else {
      count = 4; b0 = 0xf0 | (c >> 18); b1 = 0x80 | ((c >> 12) & 0x3f); b2 = 0x80 | ((c >> 6) & 0x3f);
      b3 = 0x80 | (c & 0x3f);
    }
    for (let k = 0; k < count; k += 1) {
      const byte = k === 0 ? b0 : k === 1 ? b1 : k === 2 ? b2 : b3;
      lo = (lo ^ byte) >>> 0;
      const t = lo * 0x1b3;
      hi = (Math.imul(hi, 0x1b3) + Math.floor(t / TWO_32) + (lo << 8)) >>> 0;
      lo = t >>> 0;
    }
  }

  return hi.toString(16).padStart(8, '0') + lo.toString(16).padStart(8, '0');
}

export function hashCanonical(value) {
  return fnv1a64String(canonicalStringify(value));
}
