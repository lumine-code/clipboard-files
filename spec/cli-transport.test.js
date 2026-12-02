const assert = require("node:assert/strict");
const os = require("node:os");
const path = require("node:path");
const { after, describe, it } = require("node:test");
const clipboard = require("../index");
const { createDefaultTransport } = require("../lib/linux");

// Runs only where a real Linux transport exists - in CI that is xclip under
// xvfb; locally it needs a display and wl-clipboard or xclip installed.
let available = false;
if (process.platform === "linux") {
  try {
    createDefaultTransport();
    available = true;
  } catch {
    available = false;
  }
}
const skip = available ? false : "Requires a Linux clipboard transport";

const base = path.join(os.tmpdir(), "clipboard-files-spec");
const samplePaths = [path.join(base, "alpha.txt"), path.join(base, "beta folder")];

describe("linux transport round-trip", { skip }, () => {
  after(async () => {
    await clipboard.clear();
  });

  it("round-trips copied paths", async () => {
    await clipboard.writeFilePaths(samplePaths, clipboard.DROP_EFFECT_COPY);
    assert.deepEqual(await clipboard.readFilePaths(), samplePaths);
    assert.equal(await clipboard.readDropEffect(), clipboard.DROP_EFFECT_COPY);
  });

  it("round-trips a cut", async () => {
    await clipboard.writeFilePaths(samplePaths, clipboard.DROP_EFFECT_MOVE);
    assert.deepEqual(await clipboard.readFilePaths(), samplePaths);
    assert.equal(await clipboard.readDropEffect(), clipboard.DROP_EFFECT_MOVE);
  });

  it("reads back nothing after a clear", async () => {
    await clipboard.writeFilePaths(samplePaths);
    await clipboard.clear();
    assert.deepEqual(await clipboard.readFilePaths(), []);
    assert.equal(await clipboard.readDropEffect(), clipboard.DROP_EFFECT_NONE);
  });
});
