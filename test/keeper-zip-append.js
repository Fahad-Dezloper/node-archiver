import { assert } from "chai";
import Zip from "../lib/plugins/zip.js";

function stubEngine(zip, returnValue) {
  const calls = [];
  zip.engine = {
    entry: function () {
      calls.push(Array.prototype.slice.call(arguments));
      return returnValue;
    },
  };
  return calls;
}

describe("keeper: Zip.append", function () {
  it("forwards source and data unchanged and in order to engine.entry", function () {
    const zip = new Zip();
    const calls = stubEngine(zip);
    const source = Buffer.from("hello");
    const data = { name: "hello.txt" };
    const callback = function () {};

    zip.append(source, data, callback);

    assert.lengthOf(calls, 1);
    assert.lengthOf(calls[0], 3);
    assert.strictEqual(calls[0][0], source);
    assert.strictEqual(calls[0][1], data);
    assert.deepEqual(data, { name: "hello.txt" });
  });

  it("passes the caller's callback to engine.entry without wrapping it", function (done) {
    const zip = new Zip();
    const calls = stubEngine(zip);
    const callback = function () {};

    zip.append(Buffer.from("x"), { name: "x.txt" }, callback);

    assert.strictEqual(calls[0][2], callback);

    const real = new Zip();
    real.append(Buffer.from("x"), { name: "x.txt", type: "fifo" }, function () {
      assert.lengthOf(arguments, 1);
      assert.instanceOf(arguments[0], Error);
      assert.equal(arguments[0].message, "fifo entries not currently supported");
      done();
    });
  });

  it("does no validation of its own and leaves rejection to the engine", function (done) {
    const zip = new Zip();
    const calls = stubEngine(zip);

    assert.doesNotThrow(function () {
      zip.append(42, null, function () {});
    });
    assert.lengthOf(calls, 1);

    const real = new Zip();
    real.append(Buffer.from("x"), { name: "x.txt", type: "fifo" }, function (err) {
      assert.instanceOf(err, Error);
      assert.equal(err.message, "fifo entries not currently supported");
      done();
    });
  });

  it("returns undefined and drops the value returned by engine.entry", function () {
    const zip = new Zip();
    const sentinel = { sentinel: true };
    stubEngine(zip, sentinel);

    assert.isUndefined(zip.append(Buffer.from("x"), { name: "x.txt" }, function () {}));

    const real = new Zip();
    assert.isUndefined(
      real.append(Buffer.from("x"), { name: "x.txt" }, function () {}),
    );
  });
});
