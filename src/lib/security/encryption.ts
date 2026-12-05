import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { AppError } from "../shared/errors";

function getEncryptionKey(): Buffer {
  const secret = process.env.SECRET_ENCRYPTION_KEY?.trim();
  if (!secret) {
    throw new AppError(
      "SECRET_ENCRYPTION_KEY must be set in .env.local to store or read encrypted integration tokens",
      500,
      "MISSING_ENCRYPTION_KEY"
    );
  }
  return createHash("sha256").update(secret).digest();
}

export function encryptSecret(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptSecret(ciphertext: string): string {
  const parts = ciphertext.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new AppError("Unsupported ciphertext format", 500, "INVALID_CIPHERTEXT");
  }
  const [, ivB64, tagB64, payloadB64] = parts;
  const key = getEncryptionKey();
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivB64, "base64")
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(payloadB64, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}
