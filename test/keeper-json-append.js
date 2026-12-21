import { PassThrough } from "stream";
import { assert } from "chai";
import crc32 from "buffer-crc32";
import Json from "../lib/plugins/json.js";

describe("keeper: Json.append", function () {
  it("records size and unsigned crc32 for a buffer source and calls back", function (done) {
    var json = new Json();
    var source = Buffer.from("hello json plugin");
    var data = { name: "a.txt", sourceType: "buffer" };
    json.append(source, data, function (err, entry) {
      assert.isNull(err);
      assert.strictEqual(entry.size, source.length);
      assert.strictEqual(entry.crc32, crc32.unsigned(source));
      assert.lengthOf(json.files, 1);
      assert.strictEqual(json.files[0], data);
      done();
    });
  });

  it("collects a stream source before recording size and crc32", function (done) {
    var json = new Json();
    var stream = new PassThrough();
    var data = { name: "s.txt", sourceType: "stream" };
    json.append(stream, data, function (err, entry) {
      assert.isNull(err);
      var expected = Buffer.from("part one, part two");
      assert.strictEqual(entry.size, expected.length);
      assert.strictEqual(entry.crc32, crc32.unsigned(expected));
      assert.lengthOf(json.files, 1);
      assert.strictEqual(json.files[0], data);
      done();
    });
    assert.lengthOf(json.files, 0);
    stream.write("part one, ");
    stream.end("part two");
  });

  it("calls back with only the error and records nothing when the stream fails", function (done) {
    var json = new Json();
    var stream = new PassThrough();
    var data = { name: "bad.txt", sourceType: "stream", crc32: 99 };
    json.append(stream, data, function (err, entry) {
      assert.strictEqual(arguments.length, 1);
      assert.instanceOf(err, Error);
      assert.strictEqual(err.message, "boom");
      assert.isUndefined(entry);
      assert.lengthOf(json.files, 0);
      assert.strictEqual(data.crc32, 0);
      assert.notProperty(data, "size");
      done();
    });
    stream.destroy(new Error("boom"));
  });

  it("sets data.crc32 to 0 synchronously before reading the source", function () {
    var json = new Json();
    var data = { name: "link", sourceType: "symlink", crc32: 12345 };
    json.append(null, data, function () {});
    assert.strictEqual(data.crc32, 0);

    var stream = new PassThrough();
    var streamData = { name: "s.txt", sourceType: "stream", crc32: 12345 };
    json.append(stream, streamData, function () {});
    assert.strictEqual(streamData.crc32, 0);
  });

  it("never calls back nor records an entry for an unknown source type", function (done) {
    var json = new Json();
    var called = false;
    var data = { name: "link", sourceType: "symlink", linkname: "target" };
    json.append(Buffer.from("x"), data, function () {
      called = true;
    });
    setTimeout(function () {
      assert.isFalse(called);
      assert.lengthOf(json.files, 0);
      assert.strictEqual(data.crc32, 0);
      assert.notProperty(data, "size");
      done();
    }, 20);
  });

  it("sets data.size to 0 when the source has no truthy length", function (done) {
    var json = new Json();
    var data = { name: "empty.txt", sourceType: "buffer", size: 7 };
    json.append(Buffer.alloc(0), data, function (err, entry) {
      assert.isNull(err);
      assert.strictEqual(entry.size, 0);
      assert.strictEqual(entry.crc32, crc32.unsigned(Buffer.alloc(0)));
      done();
    });
  });

  it("passes and stores the same mutated data object", function (done) {
    var json = new Json();
    var data = { name: "same.txt", sourceType: "buffer" };
    json.append(Buffer.from("abc"), data, function (err, entry) {
      assert.isNull(err);
      assert.strictEqual(entry, data);
      assert.strictEqual(json.files[0], data);
      assert.strictEqual(data.size, 3);
      assert.strictEqual(data.crc32, crc32.unsigned(Buffer.from("abc")));
      done();
    });
  });
});
