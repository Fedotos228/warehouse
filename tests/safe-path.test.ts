import { expect, test } from "vitest"

import { safePath } from "@/lib/safe-path"

test.each([
  ["/units?q=501", "/units?q=501"],
  ["//evil.example", "/"],
  ["/\\evil.example", "/"],
  ["/\t/evil.example", "/"],
  ["https://evil.example", "/"],
  [null, "/"],
])("%j becomes %j", (input, expected) => {
  expect(safePath(input)).toBe(expected)
})
