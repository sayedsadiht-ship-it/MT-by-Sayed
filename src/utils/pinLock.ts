export interface PinConfig {
  pinEnabled: boolean;
  pinHash: string;
  pinSalt: string;
  pinLength?: number;
  pinQuestion?: string;
  pinAnswerHash?: string;
  pinAnswerSalt?: string;
}

export const EMPTY_PIN_CONFIG: PinConfig = {
  pinEnabled: false,
  pinHash: '',
  pinSalt: '',
  pinLength: 0,
  pinQuestion: '',
  pinAnswerHash: '',
  pinAnswerSalt: '',
};

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}

export function isPinConfigActive(config?: PinConfig | null): boolean {
  return Boolean(
    config &&
      config.pinEnabled &&
      /^[a-f0-9]{64}$/.test(config.pinHash) &&
      /^[a-f0-9]{16,64}$/.test(config.pinSalt)
  );
}

export function isQaConfigured(config?: PinConfig | null): boolean {
  return Boolean(
    config &&
      config.pinQuestion &&
      config.pinQuestion.trim().length > 0 &&
      config.pinAnswerHash &&
      /^[a-f0-9]{64}$/.test(config.pinAnswerHash) &&
      config.pinAnswerSalt &&
      /^[a-f0-9]{16,64}$/.test(config.pinAnswerSalt)
  );
}

export function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  return sha256Hex(`${salt}:${pin}`);
}

export function normalizeAnswer(answer: string): string {
  return answer.trim().replace(/\s+/g, ' ').toLowerCase();
}

export async function hashAnswer(answer: string, salt: string): Promise<string> {
  return sha256Hex(`${salt}:${normalizeAnswer(answer)}`);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyPin(
  pin: string,
  salt: string,
  expectedHash: string
): Promise<boolean> {
  if (!isValidPinFormat(pin) || !salt || !expectedHash) return false;
  const actual = await hashPin(pin, salt);
  return timingSafeEqual(actual, expectedHash);
}

export async function verifyAnswer(
  answer: string,
  salt: string,
  expectedHash: string
): Promise<boolean> {
  const norm = normalizeAnswer(answer);
  if (!norm || !salt || !expectedHash) return false;
  const actual = await hashAnswer(norm, salt);
  return timingSafeEqual(actual, expectedHash);
}
