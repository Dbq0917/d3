import assert from "node:assert";
import {describe, it} from "vitest";
import {gzipSync} from "node:zlib";
import {rollup} from "rollup";
import terser from "@rollup/plugin-terser";
import {fileURLToPath} from "node:url";

const entry = fileURLToPath(new URL("../src/index.js", import.meta.url));
const BUDGET_BYTES = 90 * 1024;

describe("bundle budget", () => {
  it("minifies the whole app to under 90 KiB with no d3 dependency", async () => {
    const build = await rollup({
      input: entry,
      plugins: [terser()],
      onwarn: (warning) => {
        if (warning.code !== "EMPTY_BUNDLE") throw new Error(warning.message);
      }
    });
    const {output} = await build.generate({format: "es"});
    const code = output[0].code;
    const raw = Buffer.byteLength(code);
    const gzipped = gzipSync(code).length;
    console.log(`bundle: ${raw} bytes raw (${(raw / 1024).toFixed(1)} KiB), ${gzipped} bytes gzip`);
    assert.ok(!/from\s*["']d3/.test(code), "bundle must not depend on d3 packages");
    assert.ok(raw < BUDGET_BYTES, `bundle ${raw} bytes exceeds ${BUDGET_BYTES}`);
    await build.close();
  });
});
