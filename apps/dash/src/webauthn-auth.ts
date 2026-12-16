import {
  verifyWebAuthnAssertion,
  validateWebAuthnRegistration,
} from "../../../packages/crypto/src/webauthn.js";
import {
  consumeAuthChallenge,
  createOwnerPasskey,
  findOwnerPasskey,
  recordOwnerPasskeyUse,
  type OwnerAuthDatabase,
} from "../../../packages/db/src/owner-auth.js";

const PURPOSES = ["registration", "authentication", "step_up"] as const;
type CeremonyPurpose = (typeof PURPOSES)[number];

export interface WebAuthnConfig {
  origin: string;
  rpId: string;
  requireUserVerification?: boolean;
}

export interface RegistrationCompletion {
  challenge: string;
  credentialId: string;
  publicKeySpki: string;
  clientDataJson: string;
  authenticatorData: string;
  nickname?: string | null;
}

export interface AssertionCompletion {
  challenge: string;
  credentialId: string;
  clientDataJson: string;
  authenticatorData: string;
  signature: string;
}

export function isCeremonyPurpose(value: string): value is CeremonyPurpose {
  return PURPOSES.includes(value as CeremonyPurpose);
}

export async function completePasskeyRegistration(
  db: OwnerAuthDatabase,
  input: RegistrationCompletion,
  config: WebAuthnConfig,
  now = Date.now(),
): Promise<{ credentialId: string; signCount: number }> {
  const result = await validateWebAuthnRegistration({
    clientDataJson: input.clientDataJson,
    authenticatorData: input.authenticatorData,
    expectedChallenge: input.challenge,
    expectedOrigin: config.origin,
    expectedRpId: config.rpId,
    ...(config.requireUserVerification === undefined
      ? {}
      : { requireUserVerification: config.requireUserVerification }),
  });
  const consumed = await consumeAuthChallenge(db, input.challenge, "registration", now);
  if (!consumed) throw new Error("WebAuthn registration challenge expired or already used");
  await createOwnerPasskey(db, {
    credentialId: input.credentialId,
    publicKey: input.publicKeySpki,
    signCount: result.signCount,
    transports: [],
    backupEligible: false,
    backupState: false,
    ...(input.nickname === undefined ? {} : { nickname: input.nickname }),
    createdAt: now,
  });
  return { credentialId: input.credentialId, signCount: result.signCount };
}

export async function completePasskeyAssertion(
  db: OwnerAuthDatabase,
  input: AssertionCompletion,
  config: WebAuthnConfig,
  now = Date.now(),
): Promise<{ credentialId: string; signCount: number }> {
  const credential = await findOwnerPasskey(db, input.credentialId);
  if (!credential) throw new Error("Unknown WebAuthn credential");
  const result = await verifyWebAuthnAssertion({
    clientDataJson: input.clientDataJson,
    authenticatorData: input.authenticatorData,
    signature: input.signature,
    publicKeySpki: credential.publicKey,
    expectedChallenge: input.challenge,
    expectedOrigin: config.origin,
    expectedRpId: config.rpId,
    ...(config.requireUserVerification === undefined
      ? {}
      : { requireUserVerification: config.requireUserVerification }),
  });
  if (result.signCount < credential.signCount && result.signCount !== 0) {
    throw new Error("WebAuthn signature counter moved backwards");
  }
  const consumed = await consumeAuthChallenge(db, input.challenge, "authentication", now);
  if (!consumed) throw new Error("WebAuthn authentication challenge expired or already used");
  const recorded = await recordOwnerPasskeyUse(db, input.credentialId, result.signCount, now);
  if (!recorded) throw new Error("WebAuthn signature counter could not be recorded");
  return { credentialId: input.credentialId, signCount: result.signCount };
}

