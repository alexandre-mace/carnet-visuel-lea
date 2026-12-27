# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Photography portfolio/showroom built with Next.js 16 (App Router), React 19, and TypeScript. Features a public gallery and a password-protected admin panel for managing photos stored in Vercel Blob.

## Commands

- `npm run dev` — Start dev server with Turbopack
- `npm run build` — Production build with Turbopack
- `npm run start` — Start production server
- `npm run lint` — ESLint
- `npm test` — Session and upload checks (`node --test`, needs Node 22.18+)

## Architecture

**App Router structure (`app/`):**
- `page.tsx` — Public gallery (server component, fetches photos from Blob or fallback)
- `admin/page.tsx` — Admin dashboard (login gate via cookie check)
- `admin/actions.ts` — All server actions: auth (login/logout), photo CRUD (add/delete)
- `api/photos/route.ts` — GET endpoint returning photos JSON

**Data flow:**
- Photos stored in Vercel Blob (`photos/lists/{version}.json` index + `photos/images/{uuid}.{ext}`)
- `lib/blob-store.ts` handles all Blob operations. The list is never rewritten in place, because the CDN serves a rewritten file stale for up to a minute: `updatePhotos()` writes the next numbered version, starts again if that number is taken, and keeps the last five. `readPhotos()` throws on an outage; `getPhotosFromBlob()` hides it and is for display only
- `lib/photos.ts` provides fallback data when Blob token is not configured
- `lib/gallery.ts` caches the list for the public pages, because every `list()` is a metered Blob operation, and so that an outage leaves the photos up; server actions expire it with `updateTag()`. The admin reads the storage directly

**Auth:**
- Simple password auth against `ADMIN_PASSWORD` env var
- Session: HTTP-only cookie holding an expiry signed with `SESSION_SECRET` and the password (`lib/session-token.ts`), 7 days. Changing either closes every open session
- `requireAdmin()` guard (`lib/admin-session.ts`) at the top of every server action that writes; `isAdmin()` in the page
- Login attempts are rate-limited per IP by a Vercel Firewall rule on every `POST`, not in the code: a server action can be called from any path

**Forms pattern:**
- React Hook Form + Zod for client-side validation
- Server Actions called from `form.handleSubmit`, never through `requestSubmit()` inside it: the browser ignores a submit nested in another, and the form needed two clicks
- shadcn/ui components (`components/ui/`) with "new-york" style

**Styling:**
- Tailwind CSS v4 with CSS variables in oklch color space (defined in `globals.css`)
- Dark theme default

## Environment Variables

- `ADMIN_PASSWORD` — Admin login password (required)
- `SESSION_SECRET` — Signs the admin session, 32 characters or more (required, `openssl rand -base64 48`)
- `BLOB_READ_WRITE_TOKEN` — Vercel Blob token (optional; falls back to static data)

## Key Conventions

- Path alias: `@/*` maps to project root
- `cn()` utility from `lib/utils.ts` for className merging (clsx + tailwind-merge)
- Server components by default; client components marked with `"use client"`
- Upload limit: 2MB (configured in `next.config.ts` experimental serverActions)
- Image optimization configured for `images.unsplash.com`
