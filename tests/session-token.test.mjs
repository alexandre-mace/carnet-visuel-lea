import assert from "node:assert/strict"
import { test } from "node:test"
import {
  SESSION_MAX_AGE_SECONDS,
  createSessionToken,
  isPasswordValid,
  isSessionTokenValid,
  readSessionConfig,
} from "../lib/session-token.ts"

const config = { secret: "s".repeat(32), password: "correct horse" }

test("a token issued by the site is accepted", () => {
  assert.equal(isSessionTokenValid(createSessionToken(config), config), true)
})

test("a hand-written cookie is refused", () => {
  const future = String(Date.now() + 60_000)
  for (const forged of ["true", "", undefined, ".", future, `${future}.`, `${future}.true`, "a.b.c"]) {
    assert.equal(isSessionTokenValid(forged, config), false, String(forged))
  }
})

test("extending the expiry breaks the signature", () => {
  const [expiresAt, signature] = createSessionToken(config).split(".")
  assert.equal(isSessionTokenValid(`${Number(expiresAt) + 1}.${signature}`, config), false)
})

test("a token expires on the server, whatever the cookie says", () => {
  const issuedAt = Date.now() - SESSION_MAX_AGE_SECONDS * 1000
  assert.equal(isSessionTokenValid(createSessionToken(config, issuedAt), config), false)
})

test("changing the secret or the password closes open sessions", () => {
  const token = createSessionToken(config)
  assert.equal(isSessionTokenValid(token, { ...config, secret: "t".repeat(32) }), false)
  assert.equal(isSessionTokenValid(token, { ...config, password: "other" }), false)
})

test("without a strong secret and a password, nobody gets in", () => {
  assert.equal(readSessionConfig({ ADMIN_PASSWORD: "x" }), null)
  assert.equal(readSessionConfig({ ADMIN_PASSWORD: "x", SESSION_SECRET: "short" }), null)
  assert.equal(readSessionConfig({ SESSION_SECRET: "s".repeat(32) }), null)
  assert.equal(isSessionTokenValid(createSessionToken(config), null), false)
})

test("the password is compared whole, accents included", () => {
  assert.equal(isPasswordValid("correct horse", config), true)
  assert.equal(isPasswordValid("correct hors", config), false)
  assert.equal(isPasswordValid("correct hôrse", config), false)
})
