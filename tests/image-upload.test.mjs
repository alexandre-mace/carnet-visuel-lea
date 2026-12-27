import assert from "node:assert/strict"
import { test } from "node:test"
import { detectImageType } from "../lib/image-upload.ts"

const bytes = (text) => Uint8Array.from(text, (char) => char.charCodeAt(0))

test("the type is read from the content", () => {
  assert.equal(detectImageType(bytes("\xff\xd8\xff\xe0")), "image/jpeg")
  assert.equal(detectImageType(bytes("\x89PNG\r\n\x1a\n")), "image/png")
  assert.equal(detectImageType(bytes("RIFF\x00\x00\x00\x00WEBPVP8 ")), "image/webp")
})

test("anything else is refused, SVG and HTML included", () => {
  for (const content of ["", "<svg xmlns=", "<!doctype html>", "II*\x00", "RIFF\x00\x00\x00\x00WAVE"]) {
    assert.equal(detectImageType(bytes(content)), null, content)
  }
})
