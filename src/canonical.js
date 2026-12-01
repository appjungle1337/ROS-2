import { invariant } from './errors.js';
import { isPlainObject } from './util.js';

function encode(value, path) {
  if (value === null) return 'null';

  switch (typeof value) {
    case 'string':
      return JSON.stringify(value);
    case 'boolean':
      return value ? 'true' : 'false';
    case 'number': {
      invariant(Number.isFinite(value), `Non-finite number is not canonicalizable at ${path}.`, { value });
      return Object.is(value, -0) ? '0' : JSON.stringify(value);
    }
    case 'undefined':
      throw new TypeError(`Undefined is forbidden in authoritative data at ${path}. Use null or omit the field deliberately.`);
    case 'bigint':
    case 'function':
    case 'symbol':
      throw new TypeError(`Unsupported authoritative value at ${path}: ${typeof value}.`);
    case 'object':
      break;
    default:
      throw new TypeError(`Unsupported authoritative value at ${path}: ${typeof value}.`);
  }

  if (Array.isArray(value)) {
    return `[${value.map((item, index) => encode(item, `${path}[${index}]`)).join(',')}]`;
  }

  invariant(isPlainObject(value), `Only plain objects are allowed in authoritative data at ${path}.`);
  const keys = Object.keys(value).sort();
  const body = keys.map((key) => `${JSON.stringify(key)}:${encode(value[key], `${path}.${key}`)}`).join(',');
  return `{${body}}`;
}

// Fast path. Builds the same text as encode() in the same order, without building a path string for every
// node and without the intermediate arrays of map/join. On anything encode() would reject (or treat
// specially, such as array holes) it bails out, and canonicalStringify re-runs encode() so the result or the
// error is exactly the original one.
const BAIL = Symbol('canonical-bail');
const quotedKeys = new Map();

function quoteKey(key) {
  let quoted = quotedKeys.get(key);
  if (quoted === undefined) {
    quoted = JSON.stringify(key);
    if (quotedKeys.size < 4096) quotedKeys.set(key, quoted);
  }
  return quoted;
}

function encodeFast(value) {
  if (value === null) return 'null';
  switch (typeof value) {
    case 'string':
      return JSON.stringify(value);
    case 'boolean':
      return value ? 'true' : 'false';
    case 'number':
      if (!Number.isFinite(value)) throw BAIL;
      return value === 0 ? '0' : String(value);
    case 'object':
      break;
    default:
      throw BAIL;
  }

  if (Array.isArray(value)) {
    const n = value.length;
    if (n === 0) return '[]';
    let out = '[';
    for (let i = 0; i < n; i += 1) {
      if (!(i in value)) throw BAIL;
      if (i > 0) out += ',';
      out += encodeFast(value[i]);
    }
    return out + ']';
  }

  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) throw BAIL;
  const keys = Object.keys(value).sort();
  let out = '{';
  for (let i = 0; i < keys.length; i += 1) {
    if (i > 0) out += ',';
    out += quoteKey(keys[i]) + ':' + encodeFast(value[keys[i]]);
  }
  return out + '}';
}

export function canonicalStringify(value) {
  try {
    return encodeFast(value);
  } catch (error) {
    if (error !== BAIL) throw error;
  }
  return encode(value, '$');
}
