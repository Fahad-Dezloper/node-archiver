import { assert } from "chai";
import { Transform } from "readable-stream";
import Json from "../lib/plugins/json.js";

describe("keeper: Json constructor", function () {
  it("passes a shallow copy of the options to the parent constructor", function () {
    // Own properties are honoured by the parent stream.
    var own = new Json({ highWaterMark: 7 });
    assert.equal(own.readableHighWaterMark, 7);
    assert.equal(own.writableHighWaterMark, 7);

    // Inherited properties are dropped by the object spread, which shows the
    // parent receives a new object rather than the caller's object itself.
    var inherited = Object.create({ highWaterMark: 7 });
    var json = new Json(inherited);
    var reference = new Transform({});
    assert.notEqual(json.readableHighWaterMark, 7);
    assert.equal(json.readableHighWaterMark, reference.readableHighWaterMark);
    assert.equal(json.writableHighWaterMark, reference.writableHighWaterMark);
  });

  it("does not throw when constructed without options", function () {
    var json;
    assert.doesNotThrow(function () {
      json = new Json();
    });
    var reference = new Transform({});
    assert.equal(json.readableHighWaterMark, reference.readableHighWaterMark);
    assert.equal(json.writableHighWaterMark, reference.writableHighWaterMark);
    assert.equal(json.readableObjectMode, false);
    assert.equal(json.writableObjectMode, false);
  });

  it("starts each instance with its own empty files array", function () {
    var a = new Json({});
    var b = new Json({});
    assert.isArray(a.files);
    assert.lengthOf(a.files, 0);
    assert.isArray(b.files);
    assert.lengthOf(b.files, 0);
    assert.notStrictEqual(a.files, b.files);
  });
});
