import { assert } from "chai";
import Tar from "../lib/plugins/tar.js";

function spy(returnValue) {
  const calls = [];
  const fn = function () {
    calls.push({ self: this, args: Array.prototype.slice.call(arguments) });
    return returnValue;
  };
  fn.calls = calls;
  return fn;
}

describe("keeper: Tar#unpipe", function () {
  it("delegates unpipe to the compressor and returns its result when gzip is set", function () {
    const tar = new Tar({ gzip: true });
    const compressorResult = { from: "compressor" };
    const engineResult = { from: "engine" };
    const compressorUnpipe = spy(compressorResult);
    const engineUnpipe = spy(engineResult);
    tar.compressor.unpipe = compressorUnpipe;
    tar.engine.unpipe = engineUnpipe;
    const dest = { name: "dest" };

    const result = tar.unpipe(dest);

    assert.strictEqual(result, compressorResult);
    assert.lengthOf(compressorUnpipe.calls, 1);
    assert.strictEqual(compressorUnpipe.calls[0].self, tar.compressor);
    assert.deepEqual(compressorUnpipe.calls[0].args, [dest]);
    assert.strictEqual(compressorUnpipe.calls[0].args[0], dest);
    assert.lengthOf(engineUnpipe.calls, 0);
  });

  it("delegates unpipe to the tar engine and returns its result without a compressor", function () {
    const tar = new Tar();
    assert.strictEqual(tar.compressor, false);
    const engineResult = { from: "engine" };
    const engineUnpipe = spy(engineResult);
    tar.engine.unpipe = engineUnpipe;
    const dest = { name: "dest" };

    const result = tar.unpipe(dest);

    assert.strictEqual(result, engineResult);
    assert.lengthOf(engineUnpipe.calls, 1);
    assert.strictEqual(engineUnpipe.calls[0].self, tar.engine);
    assert.strictEqual(engineUnpipe.calls[0].args[0], dest);
  });

  it("forwards every argument unchanged and in order, including no arguments", function () {
    const tar = new Tar();
    const engineUnpipe = spy(undefined);
    tar.engine.unpipe = engineUnpipe;
    const a = { name: "a" };
    const b = { name: "b" };
    const c = "c";

    tar.unpipe(a, b, c);
    tar.unpipe();

    assert.lengthOf(engineUnpipe.calls, 2);
    assert.lengthOf(engineUnpipe.calls[0].args, 3);
    assert.strictEqual(engineUnpipe.calls[0].args[0], a);
    assert.strictEqual(engineUnpipe.calls[0].args[1], b);
    assert.strictEqual(engineUnpipe.calls[0].args[2], c);
    assert.lengthOf(engineUnpipe.calls[1].args, 0);
  });
});
