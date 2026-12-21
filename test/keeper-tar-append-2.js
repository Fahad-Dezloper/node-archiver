import { PassThrough } from "stream";
import { assert } from "chai";
import Tar from "../lib/plugins/tar.js";

const testDate = new Date("Jan 03 2013 14:26:38 GMT");

function stubEngine(tar, entryError) {
  const calls = [];
  tar.engine = {
    entry: function (data, buffer, cb) {
      calls.push({ data: data, buffer: buffer });
      cb(entryError);
    },
  };
  return calls;
}

describe("keeper: tar plugin append", function () {
  it("forwards a source error to callback alone and adds no entry", function (done) {
    const tar = new Tar();
    const calls = stubEngine(tar);
    const source = new PassThrough();
    const sourceError = new Error("source failed");
    tar.append(
      source,
      { name: "a.txt", sourceType: "stream", date: testDate },
      function () {
        assert.strictEqual(arguments.length, 1);
        assert.strictEqual(arguments[0], sourceError);
        assert.lengthOf(calls, 0);
        done();
      },
    );
    source.emit("error", sourceError);
  });

  it("passes the entry data and the source buffer to engine.entry", function (done) {
    const tar = new Tar();
    const calls = stubEngine(tar);
    const buffer = Buffer.from("hello tar");
    const data = { name: "b.txt", sourceType: "buffer", date: testDate };
    tar.append(buffer, data, function () {
      assert.lengthOf(calls, 1);
      assert.strictEqual(calls[0].data, data);
      assert.strictEqual(calls[0].buffer, buffer);
      done();
    });
  });

  it("calls back with the engine error and the entry data, or undefined and the data", function (done) {
    const engineError = new Error("engine failed");
    const failing = new Tar();
    stubEngine(failing, engineError);
    const data1 = { name: "c.txt", sourceType: "buffer", date: testDate };
    failing.append(Buffer.from("c"), data1, function (err, data) {
      assert.strictEqual(err, engineError);
      assert.strictEqual(data, data1);
      const ok = new Tar();
      stubEngine(ok);
      const data2 = { name: "d.txt", sourceType: "buffer", date: testDate };
      ok.append(Buffer.from("d"), data2, function (err, data) {
        assert.isUndefined(err);
        assert.strictEqual(data, data2);
        done();
      });
    });
  });
});
