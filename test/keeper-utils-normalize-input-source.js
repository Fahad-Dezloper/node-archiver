import { PassThrough, Readable } from "readable-stream";
import { assert } from "chai";
import { normalizeInputSource } from "../lib/utils.js";

describe("utils normalizeInputSource", function () {
  it("returns a new zero-length Buffer for a null source", function () {
    var first = normalizeInputSource(null);
    var second = normalizeInputSource(null);

    assert.isTrue(Buffer.isBuffer(first));
    assert.lengthOf(first, 0);
    assert.notStrictEqual(first, second);
  });

  it("converts a string source to a UTF-8 Buffer", function () {
    var actual = normalizeInputSource("héllo €");

    assert.isTrue(Buffer.isBuffer(actual));
    assert.isTrue(actual.equals(Buffer.from("héllo €", "utf8")));
    assert.strictEqual(actual.toString("utf8"), "héllo €");
  });

  it("pipes a stream source into a new PassThrough stream", function (done) {
    var source = Readable.from(["abc", "def"], { objectMode: false });
    var actual = normalizeInputSource(source);

    assert.notStrictEqual(actual, source);
    assert.instanceOf(actual, PassThrough);

    var chunks = [];
    actual.on("data", function (chunk) {
      chunks.push(Buffer.from(chunk));
    });
    actual.on("end", function () {
      assert.strictEqual(Buffer.concat(chunks).toString(), "abcdef");
      done();
    });
    actual.on("error", done);
  });

  it("returns undefined unchanged for an undefined source", function () {
    assert.strictEqual(normalizeInputSource(undefined), undefined);
  });

  it("returns other values unchanged without conversion", function () {
    var buffer = Buffer.from("data");
    var object = { foo: "bar" };

    assert.strictEqual(normalizeInputSource(buffer), buffer);
    assert.strictEqual(normalizeInputSource(42), 42);
    assert.strictEqual(normalizeInputSource(object), object);
  });
});
