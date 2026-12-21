import zlib from "zlib";
import engine from "tar-stream";
import { assert } from "chai";
import Tar from "../lib/plugins/tar.js";

describe("keeper: Tar.constructor", function () {
  let originalPack;
  let originalCreateGzip;

  beforeEach(function () {
    originalPack = engine.pack;
    originalCreateGzip = zlib.createGzip;
  });

  afterEach(function () {
    engine.pack = originalPack;
    setCreateGzip(originalCreateGzip);
  });

  function setCreateGzip(fn) {
    Object.defineProperty(zlib, "createGzip", {
      value: fn,
      writable: false,
      enumerable: true,
      configurable: true,
    });
  }

  it("defaults gzip to false and creates no compressor when options is omitted or has no gzip key", function () {
    const noOptions = new Tar();
    assert.strictEqual(noOptions.options.gzip, false);
    assert.strictEqual(noOptions.compressor, false);

    const noGzipKey = new Tar({});
    assert.strictEqual(noGzipKey.options.gzip, false);
    assert.strictEqual(noGzipKey.compressor, false);
  });

  it("copies options into a new object and does not mutate the caller's options", function () {
    const input = { gzip: false };
    const tar = new Tar(input);
    assert.notStrictEqual(tar.options, input);
    assert.deepEqual(tar.options.gzipOptions, {});
    assert.deepEqual(input, { gzip: false });
    assert.notProperty(input, "gzipOptions");
  });

  it("replaces non-object gzipOptions with an empty object", function () {
    for (const value of [undefined, "fast", 9]) {
      const tar = new Tar({ gzipOptions: value });
      assert.deepEqual(tar.options.gzipOptions, {});
      assert.notStrictEqual(tar.options.gzipOptions, value);
    }
  });

  it("keeps a null gzipOptions as null and passes it to zlib.createGzip", function () {
    const plain = new Tar({ gzipOptions: null });
    assert.strictEqual(plain.options.gzipOptions, null);

    const calls = [];
    setCreateGzip(function (opts) {
      calls.push(opts);
      return originalCreateGzip.apply(this, arguments);
    });
    const gz = new Tar({ gzip: true, gzipOptions: null });
    assert.strictEqual(gz.options.gzipOptions, null);
    assert.lengthOf(calls, 1);
    assert.strictEqual(calls[0], null);
  });

  it("passes the full merged options object to tar-stream pack()", function () {
    const calls = [];
    engine.pack = function (opts) {
      calls.push(opts);
      return originalPack.apply(this, arguments);
    };
    const tar = new Tar({ gzip: true, gzipOptions: { level: 1 }, extra: "x" });
    assert.lengthOf(calls, 1);
    assert.strictEqual(calls[0], tar.options);
    assert.strictEqual(calls[0].gzip, true);
    assert.deepEqual(calls[0].gzipOptions, { level: 1 });
    assert.strictEqual(calls[0].extra, "x");
  });

  it("creates a zlib Gzip compressor with gzipOptions for any truthy gzip value", function () {
    const calls = [];
    setCreateGzip(function (opts) {
      calls.push(opts);
      return originalCreateGzip.apply(this, arguments);
    });
    const gzipOptions = { level: 1 };
    for (const value of [true, 1, "yes"]) {
      const tar = new Tar({ gzip: value, gzipOptions });
      assert.instanceOf(tar.compressor, zlib.Gzip);
    }
    assert.lengthOf(calls, 3);
    calls.forEach((opts) => assert.strictEqual(opts, gzipOptions));
  });

  it("routes compressor errors through _onCompressorError bound to the Tar instance", function () {
    const tar = new Tar({ gzip: true });
    const listeners = tar.compressor.listeners("error");
    assert.lengthOf(listeners, 1);
    assert.notStrictEqual(listeners[0], Tar.prototype._onCompressorError);

    const seen = [];
    tar.engine.on("error", (err) => seen.push(err));
    const err = new Error("boom");
    tar.compressor.emit("error", err);
    assert.deepEqual(seen, [err]);
    assert.strictEqual(seen[0], err);
  });
});
