// Shims for old embedded browsers (interactive whiteboards ship Chromium 70-90). Plain JSON data only.
const g = globalThis as Record<string, unknown>;
if (typeof g.structuredClone !== 'function') g.structuredClone = (v: unknown) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
if (typeof (Object as { hasOwn?: unknown }).hasOwn !== 'function') Object.defineProperty(Object as ObjectConstructor, 'hasOwn', { value: (o: object, k: PropertyKey) => Object.prototype.hasOwnProperty.call(o, k) });
if (typeof crypto !== 'undefined' && typeof crypto.randomUUID !== 'function') {
  (crypto as unknown as Record<string, unknown>).randomUUID = () =>
    '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0]! & (15 >> (Number(c) / 4)))).toString(16));
}
