import assert from "node:assert/strict"
import { after, beforeEach, test } from "node:test"
import { startFakeBlobStore } from "./fake-blob-store.mjs"

const store = await startFakeBlobStore()
process.env.VERCEL_BLOB_API_URL = store.url
process.env.VERCEL_BLOB_RETRIES = "0"
process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_fake_fake"
const { getPhotosFromBlob, readPhotos, savePhotosToBlob } = await import("../lib/blob-store.ts")

const photos = [{ id: "a", src: "/a.jpg", alt: "A" }]

beforeEach(() => {
  store.files.clear()
  Object.assign(store.state, { listStatus: 200, fileStatus: 200 })
})
after(() => store.stop())

test("what is saved is read back", async () => {
  await savePhotosToBlob(photos)
  assert.deepEqual(await readPhotos(), photos)
})

test("the list can be saved again over the previous one", async () => {
  await savePhotosToBlob(photos)
  const more = [{ id: "b", src: "/b.jpg", alt: "B" }, ...photos]
  await savePhotosToBlob(more)
  assert.deepEqual(await readPhotos(), more)
})

test("no list saved yet reads as null", async () => {
  assert.equal(await readPhotos(), null)
})

test("an outage throws instead of passing for an empty list", async () => {
  await savePhotosToBlob(photos)
  store.state.listStatus = 403
  await assert.rejects(readPhotos())
  Object.assign(store.state, { listStatus: 200, fileStatus: 500 })
  await assert.rejects(readPhotos())
})

test("a corrupt list throws too", async () => {
  store.files.set("photos/photos.json", Buffer.from('{"photos":null}'))
  await assert.rejects(readPhotos())
})

test("the public page still survives an outage", async () => {
  store.state.listStatus = 403
  assert.equal(await getPhotosFromBlob(), null)
})
