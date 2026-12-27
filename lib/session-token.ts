import { createHash, createHmac, timingSafeEqual } from "node:crypto"

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7

type SessionConfig = { secret: string; password: string }

function safeEqual(a: string, b: string) {
  // Comparer les empreintes : même longueur des deux côtés, donc rien ne fuit sur celle du secret.
  const digest = (value: string) => createHash("sha256").update(value).digest()
  return timingSafeEqual(digest(a), digest(b))
}

function sign(expiresAt: string, { secret, password }: SessionConfig) {
  // Le mot de passe entre dans la clé : le changer ferme toutes les sessions ouvertes.
  const key = createHmac("sha256", secret).update(password).digest()
  return createHmac("sha256", key).update(`admin:${expiresAt}`).digest("base64url")
}

export function readSessionConfig(env: Record<string, string | undefined>): SessionConfig | null {
  const secret = env.SESSION_SECRET ?? ""
  const password = env.ADMIN_PASSWORD ?? ""
  if (secret.length < 32 || !password) return null
  return { secret, password }
}

export function isPasswordValid(candidate: string, config: SessionConfig) {
  return safeEqual(candidate, config.password)
}

export function createSessionToken(config: SessionConfig, now = Date.now()) {
  const expiresAt = String(now + SESSION_MAX_AGE_SECONDS * 1000)
  return `${expiresAt}.${sign(expiresAt, config)}`
}

export function isSessionTokenValid(
  token: string | undefined,
  config: SessionConfig | null,
  now = Date.now()
) {
  if (!token || !config) return false
  const [expiresAt, signature, ...rest] = token.split(".")
  if (!expiresAt || !signature || rest.length > 0 || !/^\d+$/.test(expiresAt)) return false
  return safeEqual(signature, sign(expiresAt, config)) && Number(expiresAt) > now
}
