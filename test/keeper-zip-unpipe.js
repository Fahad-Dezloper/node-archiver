import { assert } from "chai";
import Zip from "../lib/plugins/zip.js";

describe("keeper: Zip.unpipe", function () {
  it("calls engine.unpipe with the engine as receiver", function () {
    const zip = new Zip();
    let receiver = null;
    let calls = 0;
    zip.engine.unpipe = function () {
      calls++;
      receiver = this;
    };

    zip.unpipe();

    assert.equal(calls, 1);
    assert.strictEqual(receiver, zip.engine);
  });

  it("forwards every argument unchanged and in order to engine.unpipe", function () {
    const zip = new Zip();
    const seen = [];
    zip.engine.unpipe = function () {
      seen.push(Array.prototype.slice.call(arguments));
    };
    const dest = {};
    const extra = { extra: true };

    zip.unpipe(dest, extra);
    zip.unpipe();

    assert.equal(seen.length, 2);
    assert.lengthOf(seen[0], 2);
    assert.strictEqual(seen[0][0], dest);
    assert.strictEqual(seen[0][1], extra);
    assert.lengthOf(seen[1], 0);
  });

  it("returns the value engine.unpipe returns, not the Zip instance", function () {
    const zip = new Zip();
    const sentinel = { sentinel: true };
    zip.engine.unpipe = function () {
      return sentinel;
    };

    const result = zip.unpipe();

    assert.strictEqual(result, sentinel);
    assert.notStrictEqual(result, zip);
  });
});
