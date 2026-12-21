import { PassThrough } from "stream";
import { assert } from "chai";
import Tar from "../lib/plugins/tar.js";

function spyFinalize(plugin, { callThrough = false, returnValue } = {}) {
  const calls = [];
  const original = plugin.engine.finalize.bind(plugin.engine);
  plugin.engine.finalize = function () {
    calls.push(Array.prototype.slice.call(arguments));
    if (callThrough) {
      original();
    }
    return returnValue;
  };
  return calls;
}

function nextTick() {
  return new Promise((resolve) => setImmediate(resolve));
}

describe("keeper: Tar.finalize", function () {
  it("calls engine.finalize once with no arguments and the engine writes the trailer and ends", function (done) {
    const plugin = new Tar();
    const calls = spyFinalize(plugin, { callThrough: true });
    const chunks = [];
    plugin.on("data", (chunk) => chunks.push(chunk));
    plugin.on("end", function () {
      try {
        assert.strictEqual(calls.length, 1);
        assert.strictEqual(calls[0].length, 0);
        const out = Buffer.concat(chunks);
        assert.isAtLeast(out.length, 1024);
        const trailer = out.subarray(out.length - 1024);
        assert.isTrue(trailer.every((b) => b === 0));
        done();
      } catch (err) {
        done(err);
      }
    });
    plugin.finalize();
  });

  it("ignores arguments such as a callback and does not forward them to the engine", async function () {
    const plugin = new Tar();
    const calls = spyFinalize(plugin);
    let callbackCalled = false;
    plugin.finalize(function () {
      callbackCalled = true;
    }, "extra");
    await nextTick();
    assert.strictEqual(calls.length, 1);
    assert.isFalse(calls[0].some((a) => typeof a === "function"));
    assert.notInclude(calls[0], "extra");
    assert.isFalse(callbackCalled);
  });

  it("returns undefined rather than the engine's return value", function () {
    const plugin = new Tar();
    const sentinel = { sentinel: true };
    spyFinalize(plugin, { returnValue: sentinel });
    const result = plugin.finalize();
    assert.isUndefined(result);
  });

  it("has no guard: calling finalize twice calls engine.finalize twice without throwing", async function () {
    const plugin = new Tar();
    const calls = spyFinalize(plugin);
    assert.doesNotThrow(() => {
      plugin.finalize();
      plugin.finalize();
    });
    await nextTick();
    assert.strictEqual(calls.length, 2);
  });

  it("calls engine.finalize synchronously even while an appended entry is still pending", function () {
    const plugin = new Tar();
    const calls = spyFinalize(plugin);
    const source = new PassThrough();
    let appendDone = false;
    plugin.append(
      source,
      { name: "pending.txt", sourceType: "stream", date: new Date() },
      function () {
        appendDone = true;
      },
    );
    plugin.finalize();
    assert.strictEqual(calls.length, 1);
    assert.isFalse(appendDone);
  });
});
