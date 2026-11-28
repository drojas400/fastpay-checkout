/**
 * Encrypts card data as a compact JWE (alg RSA-OAEP-256, enc A256GCM) using
 * the browser's native Web Crypto API, as required by the payment provider's
 * encrypted tokenization. The plain card never leaves the browser unencrypted.
 */
export interface CardPayload {
  number: string;
  cvc: string;
  exp_month: string;
  exp_year: string;
  card_holder: string;
}

const base64Url = (bytes: ArrayBuffer | Uint8Array): string => {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  view.forEach((byte) => (binary += String.fromCharCode(byte)));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const pemToDer = (pem: string): Uint8Array<ArrayBuffer> => {
  const binary = atob(pem.replace(/-----[^-]+-----/g, '').replace(/\s/g, ''));
  const der = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) der[i] = binary.charCodeAt(i);
  return der;
};

export async function encryptCardAsJwe(
  card: CardPayload,
  publicKeyPem: string,
  cryptoImpl: Crypto = globalThis.crypto,
): Promise<string> {
  const { subtle } = cryptoImpl;
  const encoder = new TextEncoder();
  const rsaKey = await subtle.importKey(
    'spki',
    pemToDer(publicKeyPem),
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt'],
  );

  const protectedHeader = base64Url(encoder.encode(JSON.stringify({ alg: 'RSA-OAEP-256', enc: 'A256GCM' })));
  const contentKey = cryptoImpl.getRandomValues(new Uint8Array(32));
  const iv = cryptoImpl.getRandomValues(new Uint8Array(12));

  const encryptedKey = await subtle.encrypt({ name: 'RSA-OAEP' }, rsaKey, contentKey);
  const aesKey = await subtle.importKey('raw', contentKey, 'AES-GCM', false, ['encrypt']);
  const sealed = new Uint8Array(
    await subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: encoder.encode(protectedHeader), tagLength: 128 },
      aesKey,
      encoder.encode(JSON.stringify(card)),
    ),
  );

  const ciphertext = sealed.slice(0, -16);
  const tag = sealed.slice(-16);
  return [protectedHeader, base64Url(encryptedKey), base64Url(iv), base64Url(ciphertext), base64Url(tag)].join('.');
}
