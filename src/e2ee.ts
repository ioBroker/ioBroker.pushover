// End-to-end encryption of Pushover (https://pushover.net/api#e2ee): the text fields are encrypted with a 256-bit key
// which the receiving Pushover apps know, so the servers of Pushover only see the encrypted text.
// Each field: GZIP, AES-256-CBC (PKCS7) with a random IV of 16 bytes, HMAC-SHA256 with the same key over
// IV + ciphertext; sent as Base64 of IV + ciphertext + HMAC, together with the parameter encrypted=1.
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';

/** The fields which Pushover takes encrypted; everything else (sound, priority, the picture, ...) stays as it is */
export const ENCRYPTED_FIELDS = ['message', 'title', 'url', 'url_title'] as const;

const IV_BYTES = 16;
const HMAC_BYTES = 32;

/**
 * The key as the Pushover apps show it: 64 hex characters (spaces are ignored).
 *
 * @param key the key as text
 * @returns the 32 bytes of the key, or null if it is no such key
 */
export function parseE2eeKey(key: unknown): Buffer | null {
    if (typeof key !== 'string') {
        return null;
    }
    const hex = key.replace(/\s+/g, '');
    return /^[0-9a-fA-F]{64}$/.test(hex) ? Buffer.from(hex, 'hex') : null;
}

/**
 * Encrypts one field.
 *
 * @param text the text
 * @param key the 32 bytes of the key
 * @param iv the initialization vector, random by default (only tests give one)
 * @returns Base64 of IV + ciphertext + HMAC
 */
export function encryptField(text: string, key: Buffer, iv: Buffer = randomBytes(IV_BYTES)): string {
    const cipher = createCipheriv('aes-256-cbc', key, iv);
    const ciphertext = Buffer.concat([cipher.update(gzipSync(Buffer.from(text, 'utf8'))), cipher.final()]);
    const hmac = createHmac('sha256', key).update(iv).update(ciphertext).digest();
    return Buffer.concat([iv, ciphertext, hmac]).toString('base64');
}

/**
 * Decrypts one field, as the Pushover apps do.
 *
 * @param encrypted Base64 of IV + ciphertext + HMAC
 * @param key the 32 bytes of the key
 * @returns the text
 */
export function decryptField(encrypted: string, key: Buffer): string {
    const data = Buffer.from(encrypted, 'base64');
    if (data.length < IV_BYTES + 16 + HMAC_BYTES) {
        throw new Error('The encrypted text is too short');
    }
    const iv = data.subarray(0, IV_BYTES);
    const ciphertext = data.subarray(IV_BYTES, data.length - HMAC_BYTES);
    const hmac = createHmac('sha256', key).update(iv).update(ciphertext).digest();
    if (!timingSafeEqual(hmac, data.subarray(data.length - HMAC_BYTES))) {
        throw new Error('Wrong key or damaged text');
    }
    const decipher = createDecipheriv('aes-256-cbc', key, iv);
    return gunzipSync(Buffer.concat([decipher.update(ciphertext), decipher.final()])).toString('utf8');
}

/**
 * Encrypts message, title, url and url_title of a message (the ones which are not empty) and sets encrypted: 1.
 *
 * @param message the message for the Pushover client; it is changed
 * @param key the 32 bytes of the key
 */
export function encryptMessage(message: Record<string, unknown>, key: Buffer): void {
    for (const field of ENCRYPTED_FIELDS) {
        const value = message[field];
        if ((typeof value === 'string' && value !== '') || typeof value === 'number') {
            message[field] = encryptField(String(value), key);
        }
    }
    message.encrypted = 1;
}
