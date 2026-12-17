import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { Refused } from "./tables";

type Context = Record<string, string>;

const boundTo = (context: Context = {}) =>
  Buffer.from(
    JSON.stringify(Object.entries(context).sort(([left], [right]) => (left < right ? -1 : 1))),
  );

export class Vault {
  private keys = new Map<string, Buffer>();

  CreateKey() {
    const KeyId = crypto.randomUUID();
    this.keys.set(KeyId, randomBytes(32));
    return { KeyMetadata: { KeyId } };
  }

  Encrypt({
    KeyId,
    Plaintext,
    EncryptionContext,
  }: {
    KeyId: string;
    Plaintext: string;
    EncryptionContext?: Context;
  }) {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key(KeyId), iv).setAAD(
      boundTo(EncryptionContext),
    );
    const body = Buffer.concat([cipher.update(Buffer.from(Plaintext, "base64")), cipher.final()]);
    const sealed = Buffer.concat([iv, cipher.getAuthTag(), body]);
    return { KeyId, CiphertextBlob: sealed.toString("base64") };
  }

  Decrypt({
    KeyId,
    CiphertextBlob,
    EncryptionContext,
  }: {
    KeyId: string;
    CiphertextBlob: string;
    EncryptionContext?: Context;
  }) {
    const sealed = Buffer.from(CiphertextBlob, "base64");
    try {
      const decipher = createDecipheriv("aes-256-gcm", this.key(KeyId), sealed.subarray(0, 12))
        .setAAD(boundTo(EncryptionContext))
        .setAuthTag(sealed.subarray(12, 28));
      const opened = Buffer.concat([decipher.update(sealed.subarray(28)), decipher.final()]);
      return { KeyId, Plaintext: opened.toString("base64") };
    } catch (error) {
      throw error instanceof Refused ? error : new Refused("InvalidCiphertextException");
    }
  }

  private key(id: string): Buffer {
    const key = this.keys.get(id);
    if (!key) throw new Refused("NotFoundException", id);
    return key;
  }
}
