import { assert } from "chai";
import Tar from "../lib/plugins/tar.js";

describe("keeper: Tar.on", function () {
  it("registers listeners on the engine, not on the Tar wrapper", function () {
    var tar = new Tar();
    var calls = [];
    function listener(value) {
      calls.push(value);
    }
    tar.on("keeper-event", listener);
    assert.include(tar.engine.listeners("keeper-event"), listener);
    tar.engine.emit("keeper-event", "payload");
    assert.deepEqual(calls, ["payload"]);
  });

  it("forwards every argument unchanged to engine.on", function () {
    var tar = new Tar();
    var received = null;
    tar.engine = {
      on: function () {
        received = Array.prototype.slice.call(arguments);
        return "result";
      },
    };
    function listener() {}
    var extra = { extra: true };
    tar.on("keeper-event", listener, extra, 42);
    assert.lengthOf(received, 4);
    assert.strictEqual(received[0], "keeper-event");
    assert.strictEqual(received[1], listener);
    assert.strictEqual(received[2], extra);
    assert.strictEqual(received[3], 42);
  });

  it("keeps listeners on the engine, not the compressor, when gzip is used", function () {
    var tar = new Tar({ gzip: true });
    assert.ok(tar.compressor);
    var calls = 0;
    function listener() {
      calls++;
    }
    tar.on("keeper-event", listener);
    assert.strictEqual(tar.engine.listenerCount("keeper-event"), 1);
    assert.strictEqual(tar.compressor.listenerCount("keeper-event"), 0);
    tar.compressor.emit("keeper-event");
    assert.strictEqual(calls, 0);
    tar.engine.emit("keeper-event");
    assert.strictEqual(calls, 1);
  });

  it("returns the engine, not the Tar instance", function () {
    var tar = new Tar();
    var result = tar.on("keeper-event", function () {});
    assert.strictEqual(result, tar.engine);
    assert.notStrictEqual(result, tar);
  });
});
