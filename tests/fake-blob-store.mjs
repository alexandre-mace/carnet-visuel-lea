import { createServer } from "node:http"

// Un faux Vercel Blob : l'API de liste, d'envoi et de suppression, et les fichiers eux-mêmes.
export async function startFakeBlobStore(port = 0) {
  const files = new Map()
  // Le CDN : un fichier déjà lu reste servi tel quel après une réécriture, quels que soient les paramètres.
  const cdn = new Map()
  // `unlisted` : des fichiers écrits que la liste ne montre pas encore.
  const state = { listStatus: 200, fileStatus: 200, unlisted: new Set(), listCalls: 0 }
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost")
    const origin = `http://localhost:${server.address().port}`
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const body = Buffer.concat(chunks)
    const json = (status, data) => {
      res.writeHead(status, { "content-type": "application/json" })
      res.end(JSON.stringify(data))
    }
    const describe = (pathname) => ({
      pathname,
      url: `${origin}/files/${pathname}`,
      downloadUrl: `${origin}/files/${pathname}?download=1`,
      size: files.get(pathname)?.length ?? 0,
      uploadedAt: new Date().toISOString(),
      contentType: "application/octet-stream",
      contentDisposition: "inline",
    })
    if (url.pathname.startsWith("/files/")) {
      const pathname = decodeURIComponent(url.pathname.slice("/files/".length))
      const file = cdn.get(pathname) ?? files.get(pathname)
      if (file && state.fileStatus === 200) cdn.set(pathname, file)
      res.writeHead(file ? state.fileStatus : 404)
      return res.end(state.fileStatus === 200 ? file : "unavailable")
    }
    if (req.method === "GET") {
      state.listCalls++
      if (state.listStatus !== 200) return json(state.listStatus, { error: { code: "forbidden" } })
      const wanted = url.searchParams.get("url")
      if (wanted) {
        return files.has(wanted) ? json(200, describe(wanted)) : json(404, { error: { code: "not_found" } })
      }
      const prefix = url.searchParams.get("prefix") ?? ""
      const blobs = [...files.keys()].filter((name) => name.startsWith(prefix) && !state.unlisted.has(name)).map(describe)
      return json(200, { blobs, hasMore: false })
    }
    if (req.method === "PUT") {
      const pathname = url.searchParams.get("pathname") ?? decodeURIComponent(url.pathname.slice(1))
      // Comme le vrai : réécrire un fichier existant se demande, et le cache dure au moins une minute.
      const maxAge = req.headers["x-cache-control-max-age"]
      if (files.has(pathname) && req.headers["x-allow-overwrite"] !== "1") {
        return json(400, { error: { code: "bad_request", message: "This blob already exists" } })
      }
      if (maxAge !== undefined && Number(maxAge) < 60) {
        return json(400, { error: { code: "bad_request", message: "cacheControlMaxAge is below one minute" } })
      }
      files.set(pathname, body)
      return json(200, describe(pathname))
    }
    if (url.pathname === "/delete") {
      for (const target of JSON.parse(body.toString()).urls) files.delete(target.split("/files/")[1])
      return json(200, null)
    }
    return json(404, { error: { code: "not_found" } })
  })
  await new Promise((resolve) => server.listen(port, resolve))
  return { files, cdn, state, url: `http://localhost:${server.address().port}`, stop: () => server.close() }
}
