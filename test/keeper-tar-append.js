import { PassThrough, Writable } from "stream";
import { assert } from "chai";
import Tar from "../lib/plugins/tar.js";

// Replaces the tar-stream engine with a recorder so each test can see
// exactly what append passes to engine.entry.
function stubEngine(tar) {
  const calls = [];
  tar.engine = {
    entry(...args) {
      const call = { args, entryStream: null };
      calls.push(call);
      const cb = args[args.length - 1];
      if (args.length === 3) {
        setImmediate(() => cb(null));
        return undefined;
      }
      const chunks = [];
      call.entryStream = new Writable({
        write(chunk, enc, next) {
          chunks.push(chunk);
          next();
        },
      });
      call.entryStream.on("finish", () => {
        call.body = Buffer.concat(chunks);
        cb(null);
      });
      return call.entryStream;
    },
  };
  return calls;
}

describe("keeper: Tar.append", function () {
  it("copies data.date into data.mtime on the caller's object, undefined when date is missing", function (done) {
    const tar = new Tar();
    stubEngine(tar);
    const date = new Date("Jan 03 2013 14:26:38 GMT");
    const data = { name: "a.txt", sourceType: "buffer", date };
    tar.append(Buffer.from("a"), data, function () {
      assert.strictEqual(data.mtime, date);
      const noDate = { name: "b.txt", sourceType: "buffer" };
      tar.append(Buffer.from("b"), noDate, function () {
        assert.property(noDate, "mtime");
        assert.isUndefined(noDate.mtime);
        done();
      });
    });
  });

  it("passes a buffer source straight to engine.entry and calls back with error and data", function (done) {
    const tar = new Tar();
    const calls = stubEngine(tar);
    const source = Buffer.from("hello");
    const data = { name: "a.txt", sourceType: "buffer" };
    tar.append(source, data, function (err, result) {
      assert.lengthOf(calls, 1);
      assert.strictEqual(calls[0].args[0], data);
      assert.strictEqual(calls[0].args[1], source);
      assert.isNull(err);
      assert.strictEqual(result, data);
      assert.strictEqual(arguments.length, 2);
      done();
    });
  });

  it("pipes a stream with stats into an entry stream and overwrites data.size with stats.size", function (done) {
    const tar = new Tar();
    const calls = stubEngine(tar);
    const source = new PassThrough();
    let piped = null;
    const origPipe = source.pipe.bind(source);
    source.pipe = function (dest) {
      piped = dest;
      return origPipe(dest);
    };
    const data = {
      name: "s.txt",
      sourceType: "stream",
      size: 999,
      stats: { size: 5 },
    };
    tar.append(source, data, function (err, result) {
      assert.lengthOf(calls, 1);
      assert.lengthOf(calls[0].args, 2);
      assert.strictEqual(calls[0].args[0], data);
      assert.strictEqual(piped, calls[0].entryStream);
      assert.strictEqual(data.size, 5);
      assert.strictEqual(calls[0].body.toString(), "hello");
      assert.isNull(err);
      assert.strictEqual(result, data);
      done();
    });
    source.end("hello");
  });

  it("buffers a stream without stats with collectStream and writes the buffer as the entry body", function (done) {
    const tar = new Tar();
    const calls = stubEngine(tar);
    const source = new PassThrough();
    const data = { name: "s.txt", sourceType: "stream" };
    tar.append(source, data, function (err, result) {
      assert.lengthOf(calls, 1);
      assert.lengthOf(calls[0].args, 3);
      assert.isTrue(Buffer.isBuffer(calls[0].args[1]));
      assert.strictEqual(calls[0].args[1].toString(), "hello world");
      assert.isNull(err);
      assert.strictEqual(result, data);
      done();
    });
    source.write("hello ");
    source.end("world");
  });

  it("calls back with only the error and writes no entry when collecting a stream fails", function (done) {
    const tar = new Tar();
    const calls = stubEngine(tar);
    const source = new PassThrough();
    const failure = new Error("collect failed");
    const data = { name: "s.txt", sourceType: "stream" };
    tar.append(source, data, function () {
      assert.strictEqual(arguments.length, 1);
      assert.strictEqual(arguments[0], failure);
      assert.lengthOf(calls, 0);
      done();
    });
    source.emit("error", failure);
  });

  it("writes nothing and never calls back for an unknown sourceType", function (done) {
    const tar = new Tar();
    const calls = stubEngine(tar);
    let called = false;
    tar.append(Buffer.from("x"), { name: "x", sourceType: "file" }, function () {
      called = true;
    });
    setTimeout(function () {
      assert.isFalse(called);
      assert.lengthOf(calls, 0);
      done();
    }, 50);
  });
});
