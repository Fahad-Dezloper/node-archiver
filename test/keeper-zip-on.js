import { assert } from "chai";
import Zip from "../lib/plugins/zip.js";

function stubEngine(returnValue) {
  const calls = [];
  const engine = {
    calls,
    on: function () {
      calls.push({ receiver: this, args: Array.prototype.slice.call(arguments) });
      return returnValue;
    },
  };
  return engine;
}

describe("keeper: Zip.on", function () {
  it("forwards on() to this.engine.on with the engine as receiver", function () {
    const zip = new Zip();
    const engine = stubEngine();
    zip.engine = engine;
    const listener = function () {};
    zip.on("entry", listener);
    assert.lengthOf(engine.calls, 1);
    assert.strictEqual(engine.calls[0].receiver, engine);
    assert.notStrictEqual(engine.calls[0].receiver, zip);
  });

  it("passes every argument through to this.engine.on in order and unchanged", function () {
    const zip = new Zip();
    const engine = stubEngine();
    zip.engine = engine;
    const listener = function () {};
    const extra = { marker: true };
    zip.on("entry", listener, extra, 42);
    assert.lengthOf(engine.calls, 1);
    assert.lengthOf(engine.calls[0].args, 4);
    assert.strictEqual(engine.calls[0].args[0], "entry");
    assert.strictEqual(engine.calls[0].args[1], listener);
    assert.strictEqual(engine.calls[0].args[2], extra);
    assert.strictEqual(engine.calls[0].args[3], 42);
  });

  it("returns whatever this.engine.on returns", function () {
    const zip = new Zip();
    const sentinel = { sentinel: true };
    zip.engine = stubEngine(sentinel);
    assert.strictEqual(zip.on("entry", function () {}), sentinel);
  });

  it("returns the real engine, not the Zip instance, so chaining continues on the engine", function () {
    const zip = new Zip();
    const first = function () {};
    const second = function () {};
    const result = zip.on("keeper-event", first);
    assert.strictEqual(result, zip.engine);
    assert.notStrictEqual(result, zip);
    result.on("keeper-event", second);
    assert.deepEqual(zip.engine.listeners("keeper-event"), [first, second]);
  });
});
