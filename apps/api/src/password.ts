import { argon2idAsync } from '@noble/hashes/argon2.js';
const encode = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/=+$/, '');
const decode = (value: string) =>
  Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
// Pure JS: no native binary or runtime Wasm compilation, including Workers.
export async function passwordHash(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const digest = await argon2idAsync(password, salt, {
    m: 19456,
    t: 2,
    p: 1,
    dkLen: 32,
  });
  return `$argon2id$v=19$m=19456,t=2,p=1$${encode(salt)}$${encode(digest)}`;
}
export async function verifyPassword(password: string, encoded: string) {
  const parts =
    /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/.exec(
      encoded,
    );
  if (!parts) return false;
  const [, m, t, p, salt, expected] = parts;
  const memory = Number(m),
    iterations = Number(t),
    parallel = Number(p);
  if (
    memory < 19456 ||
    memory > 65536 ||
    iterations < 2 ||
    iterations > 6 ||
    parallel < 1 ||
    parallel > 4
  )
    return false;
  const reference = decode(expected!);
  if (reference.length !== 32 || decode(salt!).length < 16) return false;
  const actual = await argon2idAsync(password, decode(salt!), {
    m: memory,
    t: iterations,
    p: parallel,
    dkLen: 32,
    maxmem: 72 * 1024 * 1024,
  });
  let difference = 0;
  for (let i = 0; i < reference.length; i++)
    difference |= reference[i]! ^ actual[i]!;
  actual.fill(0);
  return difference === 0;
}
