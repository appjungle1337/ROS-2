import { invariant } from './errors.js';

export function isPlainObject(value) {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function deepFreeze(value) {
  if (value === null || typeof value !== 'object' || Object.isFrozen(value)) return value;
  Object.freeze(value);
  const keys = Object.keys(value);
  for (let i = 0; i < keys.length; i += 1) deepFreeze(value[keys[i]]);
  return value;
}

// Same result as value.map(clonePlain) for a dense plain array; anything else (holes, Array subclasses)
// takes the map path, which preserves holes and species exactly as before.
function cloneArray(value) {
  if (Object.getPrototypeOf(value) !== Array.prototype) return value.map(clonePlain);
  const n = value.length;
  const out = [];
  for (let i = 0; i < n; i += 1) {
    if (!(i in value)) return value.map(clonePlain);
    out.push(clonePlain(value[i]));
  }
  return out;
}

export function clonePlain(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return cloneArray(value);
  invariant(isPlainObject(value), 'Authoritative state must contain only plain JSON-like objects and arrays.');
  const out = {};
  const keys = Object.keys(value);
  for (let i = 0; i < keys.length; i += 1) out[keys[i]] = clonePlain(value[keys[i]]);
  return out;
}

export function assertFiniteNumber(value, label) {
  invariant(typeof value === 'number' && Number.isFinite(value), `${label} must be a finite number.`, { value });
}

export function assertNonNegativeInteger(value, label) {
  invariant(Number.isInteger(value) && value >= 0, `${label} must be a non-negative integer.`, { value });
}

export function assertPositiveInteger(value, label) {
  invariant(Number.isInteger(value) && value > 0, `${label} must be a positive integer.`, { value });
}
