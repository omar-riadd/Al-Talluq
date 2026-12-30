import crypto from "node:crypto";
import { isIP } from "node:net";
import { promisify } from "node:util";

const scrypt = promisify(crypto.scrypt);
const COST = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

// ---------------------------------------------------------------- passwords

export const MIN_PASSWORD = 12;

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password.normalize("NFKC"), salt, 32, COST);
  return `scrypt$${COST.N}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function checkPassword(password, stored) {
  const [, n, salt, key] = stored.split("$");
  const expected = Buffer.from(key, "base64url");
  const actual = await scrypt(password.normalize("NFKC"), Buffer.from(salt, "base64url"), 32, {
    ...COST,
    N: Number(n),
  });
  return crypto.timingSafeEqual(actual, expected);
}

/** Checked when an email is unknown, so both cases take the same time. */
export const DUMMY_HASH = await hashPassword(crypto.randomUUID());

// ---------------------------------------------------------------- tokens and stored secrets

export const newToken = () => crypto.randomBytes(32).toString("base64url");
export const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

export function sameText(a, b) {
  const [x, y] = [a, b].map((v) => crypto.createHash("sha256").update(String(v)).digest());
  return crypto.timingSafeEqual(x, y);
}

export function seal(key, text) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(text), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

export function unseal(key, sealed) {
  const data = Buffer.from(sealed, "base64url");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, data.subarray(0, 12));
  decipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]);
}

// ---------------------------------------------------------------- one-time codes (RFC 6238)

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function newTotpSecret() {
  return [...crypto.randomBytes(32)].map((b) => BASE32[b & 31]).join("");
}

function decodeBase32(text) {
  const bits = [...text].map((c) => BASE32.indexOf(c).toString(2).padStart(5, "0")).join("");
  return Buffer.from(bits.match(/.{8}/g).map((b) => Number.parseInt(b, 2)));
}

export const totpStep = (now = Date.now()) => Math.floor(now / 30000);

export function totpCode(secret, step) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = crypto.createHmac("sha1", decodeBase32(secret)).update(counter).digest();
  const offset = digest[19] & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1e6).padStart(6, "0");
}

/** The time step a code belongs to, or null. A step at or before `lastStep` was already used. */
export function matchTotp(secret, code, lastStep, now = Date.now()) {
  const step = totpStep(now);
  for (const candidate of [step, step - 1, step + 1]) {
    if (candidate > lastStep && sameText(totpCode(secret, candidate), code)) return candidate;
  }
  return null;
}

// ---------------------------------------------------------------- visitors

/** One visitor for the limits: an IPv4 address, or a whole IPv6 /64 (what one customer owns). */
export function visitorKey(address) {
  const ip = address?.replace(/^::ffff:(?=\d+\.)/i, "") ?? "";
  if (isIP(ip) !== 6) return ip || "unknown";
  const [head, tail] = new URL(`http://[${ip}]/`).hostname.slice(1, -1).split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const zeros = tail === undefined ? [] : Array(8 - left.length - right.length).fill("0");
  return `${[...left, ...zeros, ...right].slice(0, 4).join(":")}::/64`;
}

/** Stops a spreadsheet from running a cell as a formula, then quotes it. */
export function csvCell(value) {
  const text = String(value ?? "");
  const safe = /^\s*[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}
