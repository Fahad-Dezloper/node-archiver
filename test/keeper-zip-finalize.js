import { assert } from "chai";
import { Writable } from "stream";
import Zip from "../lib/plugins/zip.js";

function stubEngine(impl) {
  const calls = [];
  return {
    calls,
    finalize: function () {
      calls.push(Array.prototype.slice.call(arguments));
      if (impl) {
        return impl.apply(this, arguments);
      }
    },
  };
}

describe("keeper: Zip.finalize", function () {
  it("calls engine.finalize exactly once with no arguments", function () {
    const zip = new Zip();
    const engine = stubEngine();
    zip.engine = engine;
    zip.finalize();
    assert.lengthOf(engine.calls, 1);
    assert.deepEqual(engine.calls[0], []);
  });

  it("returns undefined even when engine.finalize returns a value", function () {
    const zip = new Zip();
    zip.engine = stubEngine(function () {
      return "engine-result";
    });
    assert.isUndefined(zip.finalize());
  });

  it("does not forward its arguments or callback to engine.finalize", function () {
    const zip = new Zip();
    const engine = stubEngine();
    zip.engine = engine;
    let callbackCalled = false;
    const callback = function () {
      callbackCalled = true;
    };
    zip.finalize("extra", callback);
    assert.isAbove(engine.calls.length, 0);
    engine.calls.forEach(function (args) {
      assert.deepEqual(args, []);
    });
    assert.isFalse(callbackCalled);
  });

  it("returns synchronously before the output has been fully written", function (done) {
    const zip = new Zip();
    let finished = false;
    const sink = new Writable({
      write(chunk, encoding, cb) {
        cb();
      },
    });
    sink.on("finish", function () {
      finished = true;
      done();
    });
    zip.pipe(sink);
    zip.append(Buffer.from("hello"), { name: "a.txt" });
    const result = zip.finalize();
    assert.isFalse(finished);
    assert.isFalse(
      result != null && typeof result.then === "function",
      "finalize must not return a thenable",
    );
  });

  it("lets an error thrown by engine.finalize reach the caller", function () {
    const zip = new Zip();
    const error = new Error("engine boom");
    zip.engine = stubEngine(function () {
      throw error;
    });
    assert.throws(function () {
      zip.finalize();
    }, error);
  });
});
