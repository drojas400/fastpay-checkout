/**
 * @jest-environment node
 */
import { webcrypto } from 'node:crypto';
import { encryptCardAsJwe } from './cardEncryption';

const crypto = webcrypto as unknown as Crypto;
const card = { number: '4242424242424242', cvc: '123', exp_month: '12', exp_year: '29', card_holder: 'Dewin Rojas' };

const toPem = (der: ArrayBuffer) => {
  const b64 = Buffer.from(der).toString('base64');
  return `-----BEGIN PUBLIC KEY-----\n${b64.match(/.{1,64}/g)!.join('\n')}\n-----END PUBLIC KEY-----`;
};
const fromB64Url = (value: string) => Uint8Array.from(Buffer.from(value, 'base64url'));

describe('encryptCardAsJwe', () => {
  it('produces a compact JWE that the key owner can decrypt back to the card', async () => {
    const { publicKey, privateKey } = await crypto.subtle.generateKey(
      { name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
      true,
      ['encrypt', 'decrypt'],
    );
    const pem = toPem(await crypto.subtle.exportKey('spki', publicKey));

    const jwe = await encryptCardAsJwe(card, pem, crypto);
    const [header, encryptedKey, iv, ciphertext, tag] = jwe.split('.');

    expect(JSON.parse(Buffer.from(header, 'base64url').toString())).toEqual({
      alg: 'RSA-OAEP-256',
      enc: 'A256GCM',
    });
    expect(jwe).not.toContain('4242');

    // Decrypt as the provider would, proving the format is correct.
    const contentKey = await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, privateKey, fromB64Url(encryptedKey));
    const aesKey = await crypto.subtle.importKey('raw', contentKey, 'AES-GCM', false, ['decrypt']);
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromB64Url(iv), additionalData: new TextEncoder().encode(header), tagLength: 128 },
      aesKey,
      new Uint8Array([...fromB64Url(ciphertext), ...fromB64Url(tag)]),
    );
    expect(JSON.parse(new TextDecoder().decode(plain))).toEqual(card);
  });
});
