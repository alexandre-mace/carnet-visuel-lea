import assert from "node:assert/strict"
import { after, beforeEach, test } from "node:test"
import { startFakeBlobStore } from "./fake-blob-store.mjs"

const store = await startFakeBlobStore()
process.env.VERCEL_BLOB_API_URL = store.url
process.env.VERCEL_BLOB_RETRIES = "0"
process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_fake_fake"
const { getPhotosFromBlob, readPhotos, updatePhotos } = await import("../lib/blob-store.ts")

const photo = (id) => ({ id, src: `/${id}.jpg`, alt: id.toUpperCase() })
const add = (id) => updatePhotos((photos) => [photo(id), ...(photos ?? [])])
const savedIds = async () => (await readPhotos()).map((p) => p.id)

beforeEach(() => {
  store.files.clear()
  store.cdn.clear()
  Object.assign(store.state, { listStatus: 200, fileStatus: 200, unlisted: new Set() })
})
after(() => store.stop())

test("what is saved is read back", async () => {
  await add("a")
  assert.deepEqual(await readPhotos(), [photo("a")])
})

test("changes in a row are all kept, though the CDN serves a rewritten file as it was", async () => {
  for (const id of ["a", "b", "c"]) {
    await add(id)
    await readPhotos()
  }
  assert.deepEqual(await savedIds(), ["c", "b", "a"])
})

test("two changes at the same time are both kept", async () => {
  await add("a")
  await Promise.all([add("b"), add("c")])
  assert.deepEqual((await savedIds()).sort(), ["a", "b", "c"])
})

test("a list not visible yet is waited for, never written over", async () => {
  await add("a")
  await add("b")
  const [latest] = [...store.files.keys()].sort().reverse()
  store.state.unlisted.add(latest)
  setTimeout(() => store.state.unlisted.clear(), 300)
  await add("c")
  assert.deepEqual(await savedIds(), ["c", "b", "a"])
})

test("the list saved under the former name is carried over", async () => {
  store.files.set("photos/photos.json", Buffer.from(JSON.stringify({ photos: [photo("old")] })))
  assert.deepEqual(await savedIds(), ["old"])
  await add("new")
  assert.deepEqual(await savedIds(), ["new", "old"])
})

test("only the last few lists stay in the storage, past the tenth too", async () => {
  for (let i = 1; i <= 12; i++) await add(`p${i}`)
  assert.equal((await readPhotos()).length, 12)
  assert.deepEqual([...store.files.keys()].sort(), [8, 9, 10, 11, 12].map((n) => `photos/lists/${String(n).padStart(8, "0")}.json`))
})

test("no list saved yet reads as null", async () => {
  assert.equal(await readPhotos(), null)
})

test("an outage throws instead of passing for an empty list", async () => {
  await add("a")
  store.state.listStatus = 403
  await assert.rejects(readPhotos())
  await assert.rejects(add("b"))
  Object.assign(store.state, { listStatus: 200, fileStatus: 500 })
  await assert.rejects(readPhotos())
  await assert.rejects(add("b"))
  assert.equal(store.files.size, 1)
})

test("a corrupt list throws too", async () => {
  store.files.set("photos/photos.json", Buffer.from('{"photos":null}'))
  await assert.rejects(readPhotos())
})

test("the public page still survives an outage", async () => {
  store.state.listStatus = 403
  assert.equal(await getPhotosFromBlob(), null)
})
