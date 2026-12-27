import { cookies } from "next/headers"
import {
  SESSION_MAX_AGE_SECONDS,
  createSessionToken,
  isPasswordValid,
  isSessionTokenValid,
  readSessionConfig,
} from "@/lib/session-token"

const COOKIE_NAME = "admin_session"

export async function isAdmin() {
  const token = (await cookies()).get(COOKIE_NAME)?.value
  return isSessionTokenValid(token, readSessionConfig(process.env))
}

export async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("Non autorisé")
}

export async function openAdminSession(password: string): Promise<"ok" | "refused" | "not-configured"> {
  const config = readSessionConfig(process.env)
  if (!config) return "not-configured"
  if (!isPasswordValid(password, config)) return "refused"
  ;(await cookies()).set(COOKIE_NAME, createSessionToken(config), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  })
  return "ok"
}

export async function closeAdminSession() {
  ;(await cookies()).delete(COOKIE_NAME)
}
