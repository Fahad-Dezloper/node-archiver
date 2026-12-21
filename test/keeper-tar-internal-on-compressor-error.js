import { assert } from "chai";
import Tar from "../lib/plugins/tar.js";

describe("plugins/tar _onCompressorError", function () {
  it("emits the compressor error on the tar engine", function () {
    const tar = new Tar({ gzip: true });
    const seen = [];
    tar.engine.on("error", function (err) {
      seen.push(err);
    });
    const err = new Error("gzip failed");
    tar._onCompressorError(err);
    assert.lengthOf(seen, 1);
  });

  it("passes the same error object to engine listeners without changing it", function () {
    const tar = new Tar({ gzip: true });
    let received;
    tar.engine.on("error", function (err) {
      received = err;
    });
    const err = new Error("gzip failed");
    tar._onCompressorError(err);
    assert.strictEqual(received, err);
    assert.strictEqual(received.message, "gzip failed");
  });

  it("emits nothing on the compressor or plugin and leaves both streams alive", function () {
    const tar = new Tar({ gzip: true });
    tar.engine.on("error", function () {});
    const compressorEvents = [];
    const originalEmit = tar.compressor.emit;
    tar.compressor.emit = function (name) {
      compressorEvents.push(name);
      return originalEmit.apply(this, arguments);
    };
    const pluginEvents = [];
    tar.emit = function (name) {
      pluginEvents.push(name);
    };
    tar._onCompressorError(new Error("gzip failed"));
    assert.deepEqual(compressorEvents, []);
    assert.deepEqual(pluginEvents, []);
    assert.isFalse(tar.compressor.destroyed);
    assert.isFalse(tar.engine.destroyed);
  });

  it("throws the given error synchronously when the engine has no error listener", function () {
    const tar = new Tar({ gzip: true });
    const err = new Error("gzip failed");
    let thrown;
    try {
      tar._onCompressorError(err);
    } catch (e) {
      thrown = e;
    }
    assert.strictEqual(thrown, err);
  });
});
