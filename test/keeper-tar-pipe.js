import { assert } from "chai";
import Tar from "../lib/plugins/tar.js";

function fakeStream(name, returnValue) {
  const stream = {
    name,
    calls: [],
    pipe: function () {
      stream.calls.push({ self: this, args: Array.prototype.slice.call(arguments) });
      return returnValue !== undefined ? returnValue : arguments[0];
    },
  };
  return stream;
}

describe("keeper: Tar.pipe", function () {
  it("pipes engine into compressor, then compressor into destination with options, returning the destination", function () {
    const tar = new Tar({ gzip: true });
    const destination = { name: "destination" };
    const options = { end: false };
    const compressor = fakeStream("compressor");
    const engine = fakeStream("engine", compressor);
    tar.engine = engine;
    tar.compressor = compressor;

    const result = tar.pipe(destination, options);

    assert.lengthOf(engine.calls, 1);
    assert.strictEqual(engine.calls[0].self, engine);
    assert.strictEqual(engine.calls[0].args[0], compressor);
    assert.lengthOf(compressor.calls, 1);
    assert.strictEqual(compressor.calls[0].args[0], destination);
    assert.strictEqual(compressor.calls[0].args[1], options);
    assert.strictEqual(result, destination);
    assert.notStrictEqual(result, tar);
  });

  it("does not pass options to the engine-to-compressor pipe when compressing", function () {
    const tar = new Tar({ gzip: true });
    const destination = { name: "destination" };
    const options = { end: false };
    const compressor = fakeStream("compressor");
    const engine = fakeStream("engine", compressor);
    tar.engine = engine;
    tar.compressor = compressor;

    tar.pipe(destination, options);

    assert.deepEqual(engine.calls[0].args, [compressor]);
    assert.deepEqual(compressor.calls[0].args, [destination, options]);
  });

  it("forwards every argument to engine.pipe and returns its result without a compressor", function () {
    const tar = new Tar({ gzip: false });
    const destination = { name: "destination" };
    const options = { end: false };
    const extra = { name: "extra" };
    const marker = { name: "engine-pipe-result" };
    const engine = fakeStream("engine", marker);
    tar.engine = engine;

    assert.strictEqual(tar.compressor, false);
    const result = tar.pipe(destination, options, extra);

    assert.lengthOf(engine.calls, 1);
    assert.strictEqual(engine.calls[0].self, engine);
    assert.deepEqual(engine.calls[0].args, [destination, options, extra]);
    assert.strictEqual(result, marker);
  });
});
