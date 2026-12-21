import { PassThrough } from "stream";
import { assert } from "chai";
import Zip from "../lib/plugins/zip.js";

describe("keeper: Zip.pipe", function () {
  it("calls pipe on the engine with the engine as receiver", function () {
    var zip = new Zip();
    var calls = [];
    var fakeEngine = {
      pipe: function () {
        calls.push(this);
        return "result";
      },
    };
    zip.engine = fakeEngine;
    zip.pipe(new PassThrough());
    assert.lengthOf(calls, 1);
    assert.strictEqual(calls[0], fakeEngine);
    assert.notStrictEqual(calls[0], zip);
  });

  it("forwards every argument to engine.pipe in order and unchanged", function () {
    var zip = new Zip();
    var received = null;
    zip.engine = {
      pipe: function () {
        received = Array.prototype.slice.call(arguments);
        return null;
      },
    };
    var dest = new PassThrough();
    var opts = { end: false };
    var extra = "third";
    zip.pipe(dest, opts, extra);
    assert.isArray(received);
    assert.lengthOf(received, 3);
    assert.strictEqual(received[0], dest);
    assert.strictEqual(received[1], opts);
    assert.strictEqual(received[2], extra);
    assert.deepEqual(opts, { end: false });
  });

  it("returns the engine pipe result (the destination stream), not the Zip instance", function () {
    var zip = new Zip();
    // Like a Node stream engine, this engine's pipe returns the destination.
    zip.engine = {
      pipe: function (destination) {
        return destination;
      },
    };
    var dest = new PassThrough();
    var result = zip.pipe(dest);
    assert.strictEqual(result, dest);
    assert.notStrictEqual(result, zip);
  });
});
