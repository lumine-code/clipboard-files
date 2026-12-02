const assert = require("node:assert/strict");
const os = require("node:os");
const path = require("node:path");
const { after, describe, it } = require("node:test");
const clipboard = require("../index");

const native = process.platform === "win32" || process.platform === "darwin";
const skip = native ? false : "Requires a Windows or macOS clipboard";

// The paths need not exist: the clipboard carries strings, not files.
const base = path.join(os.tmpdir(), "clipboard-files-spec");
const samplePaths = [
  path.join(base, "alpha.txt"),
  path.join(base, "beta folder"),
  path.join(base, "unicode-znak-ż.txt"),
];

describe("native clipboard round-trip", { skip }, () => {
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

  it("reads an empty clipboard as no paths and no effect", async () => {
    await clipboard.writeFilePaths(samplePaths);
    await clipboard.clear();
    assert.deepEqual(await clipboard.readFilePaths(), []);
    assert.equal(await clipboard.readDropEffect(), clipboard.DROP_EFFECT_NONE);
  });

  it("rejects malformed path lists before touching the clipboard", async () => {
    await assert.rejects(clipboard.writeFilePaths("not-an-array"), TypeError);
    await assert.rejects(clipboard.writeFilePaths([""]), TypeError);
    await assert.rejects(clipboard.writeFilePaths([42]), TypeError);
  });
});
