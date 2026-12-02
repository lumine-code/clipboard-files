const assert = require("node:assert/strict");
const path = require("node:path");
const { describe, it } = require("node:test");
const { pathToFileURL } = require("node:url");
const { codecs } = require("../index");

// Absolute local paths so the file URLs are valid on every platform the suite
// runs on; the names exercise spaces, percent signs, hashes and non-ASCII.
const base = path.resolve(path.sep, "clipboard-files spec");
const samplePaths = [
  path.join(base, "plain.txt"),
  path.join(base, "with space.txt"),
  path.join(base, "percent%20sign.txt"),
  path.join(base, "hash#tag.txt"),
  path.join(base, "unicode-znak-ż.txt"),
];

describe("codecs", () => {
  describe("uri-list", () => {
    it("round-trips paths through CRLF-terminated file URIs", () => {
      const data = codecs.encodeUriList(samplePaths);
      const text = data.toString("utf8");
      assert.ok(text.endsWith("\r\n"));
      assert.deepEqual(codecs.decodeUriList(data), samplePaths);
    });

    it("skips comments, blank lines and non-file URIs", () => {
      const uri = pathToFileURL(samplePaths[0]).href;
      const data = Buffer.from(`# comment\r\n\r\nhttps://example.com/a\r\n${uri}\r\n`);
      assert.deepEqual(codecs.decodeUriList(data), [samplePaths[0]]);
    });

    it("tolerates LF-only separators and trailing NUL bytes", () => {
      const uris = samplePaths.map((entry) => pathToFileURL(entry).href);
      const data = Buffer.from(`${uris.join("\n")}\0`);
      assert.deepEqual(codecs.decodeUriList(data), samplePaths);
    });
  });

  describe("gnome-copied-files", () => {
    it("round-trips a copy", () => {
      const data = codecs.encodeGnomeCopiedFiles(samplePaths, codecs.DROP_EFFECT_COPY);
      assert.ok(data.toString("utf8").startsWith("copy\n"));
      assert.deepEqual(codecs.decodeGnomeCopiedFiles(data), {
        paths: samplePaths,
        dropEffect: codecs.DROP_EFFECT_COPY,
      });
    });

    it("round-trips a cut", () => {
      const data = codecs.encodeGnomeCopiedFiles(samplePaths, codecs.DROP_EFFECT_MOVE);
      assert.ok(data.toString("utf8").startsWith("cut\n"));
      assert.equal(codecs.decodeGnomeCopiedFiles(data).dropEffect, codecs.DROP_EFFECT_MOVE);
    });

    it("strips trailing NUL padding while preserving the verb's contents", () => {
      assert.deepEqual(codecs.decodeGnomeCopiedFiles(Buffer.from("cut\0\0")), {
        paths: [],
        dropEffect: codecs.DROP_EFFECT_MOVE,
      });
      assert.deepEqual(codecs.decodeGnomeCopiedFiles(Buffer.from("cu\0t\0")), {
        paths: [],
        dropEffect: codecs.DROP_EFFECT_NONE,
      });
    });

    it("encodes a link as a copy, the only verb GNOME has for it", () => {
      const data = codecs.encodeGnomeCopiedFiles(samplePaths, codecs.DROP_EFFECT_LINK);
      assert.ok(data.toString("utf8").startsWith("copy\n"));
    });

    it("tolerates the Nautilus 3.26-3.30 text-prefixed variant", () => {
      const uri = pathToFileURL(samplePaths[1]).href;
      const data = Buffer.from(`x-special/nautilus-clipboard\ncut\n${uri}\n`);
      assert.deepEqual(codecs.decodeGnomeCopiedFiles(data), {
        paths: [samplePaths[1]],
        dropEffect: codecs.DROP_EFFECT_MOVE,
      });
    });

    it("returns none for payloads without a verb", () => {
      assert.deepEqual(codecs.decodeGnomeCopiedFiles(Buffer.from("garbage")), {
        paths: [],
        dropEffect: codecs.DROP_EFFECT_NONE,
      });
      assert.deepEqual(codecs.decodeGnomeCopiedFiles(Buffer.alloc(0)), {
        paths: [],
        dropEffect: codecs.DROP_EFFECT_NONE,
      });
    });
  });

  describe("kde-cutselection", () => {
    it("round-trips both effects as single bytes", () => {
      assert.equal(codecs.encodeKdeCutSelection(codecs.DROP_EFFECT_MOVE).toString(), "1");
      assert.equal(codecs.encodeKdeCutSelection(codecs.DROP_EFFECT_COPY).toString(), "0");
      assert.equal(codecs.decodeKdeCutSelection(Buffer.from("1")), codecs.DROP_EFFECT_MOVE);
      assert.equal(codecs.decodeKdeCutSelection(Buffer.from("0")), codecs.DROP_EFFECT_COPY);
    });
  });
});
