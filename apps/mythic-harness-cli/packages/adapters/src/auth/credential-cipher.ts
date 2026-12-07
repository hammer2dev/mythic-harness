import {
  createLegacyCredentialCipher,
  type CredentialCipher,
} from "@mythic-harness/shared/credential-security";
export type MythicHarnessCredentialCipher = CredentialCipher;
export interface MythicHarnessCredentialCipherOptions {
  env?: Record<string, string | undefined>;
}
/** 仅兼容旧格式；正式凭据仓库默认使用系统安全存储。 */
export function createMythicHarnessCredentialCipher(options: MythicHarnessCredentialCipherOptions = {}) {
  return createLegacyCredentialCipher(options.env);
}
export function isEncryptedMythicHarnessCredentialValue(value: string): boolean {
  return value.startsWith("enc:");
}
