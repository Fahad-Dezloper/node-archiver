import { PassThrough } from "readable-stream";
import { assert } from "chai";
import { Archiver, JsonArchive } from "../index.js";
import { ArchiverError } from "../lib/error.js";

// Replace the internal queue with a recorder so queued tasks are not processed.
function stubQueue(archive) {
  var pushed = [];
  archive._queue = {
    push: function (task) {
      pushed.push(task);
    },
  };
  return pushed;
}

function collectErrors(archive) {
  var errors = [];
  archive.on("error", function (err) {
    errors.push(err);
  });
  return errors;
}

function codes(errors) {
  return errors.map(function (e) {
    return e.code;
  });
}

describe("keeper: Archiver#append", function () {
  describe("rejects-after-finalize-or-abort", function () {
    it("emits QUEUECLOSED and queues nothing after finalize", function () {
      var archive = new JsonArchive();
      var errors = collectErrors(archive);
      archive.resume();
      archive.finalize().catch(function () {});
      var pushed = stubQueue(archive);
      var countBefore = archive._entriesCount;
      var ret = archive.append("text", { name: "a.txt" });
      assert.strictEqual(ret, archive);
      assert.deepEqual(codes(errors), ["QUEUECLOSED"]);
      assert.lengthOf(pushed, 0);
      assert.strictEqual(archive._entriesCount, countBefore);
    });

    it("emits QUEUECLOSED and queues nothing after abort", function () {
      var archive = new JsonArchive();
      var errors = collectErrors(archive);
      archive.abort();
      var pushed = stubQueue(archive);
      var ret = archive.append("text", { name: "a.txt" });
      assert.strictEqual(ret, archive);
      assert.deepEqual(codes(errors), ["QUEUECLOSED"]);
      assert.lengthOf(pushed, 0);
      assert.strictEqual(archive._entriesCount, 0);
    });
  });

  describe("emits-errors-instead-of-throwing", function () {
    it("reports validation failures as error events instead of throwing", function () {
      var archive = new Archiver();
      var errors = collectErrors(archive);
      var pushed = stubQueue(archive);
      assert.doesNotThrow(function () {
        archive.append("text", {});
        archive.append(null, { name: "d", type: "directory" });
        archive.append(42, { name: "x.txt" });
      });
      assert.deepEqual(codes(errors), [
        "ENTRYNAMEREQUIRED",
        "DIRECTORYNOTSUPPORTED",
        "INPUTSTEAMBUFFERREQUIRED",
      ]);
      assert.lengthOf(pushed, 0);
    });
  });

  describe("errors-carry-codes", function () {
    it("emits ArchiverError instances with codes, and the entry name for directory and source errors", function () {
      var archive = new Archiver();
      var errors = collectErrors(archive);
      stubQueue(archive);
      archive.append("text", {});
      archive.append(null, { name: "d", type: "directory" });
      archive.append(42, { name: "x.txt" });
      var closed = new JsonArchive();
      var closedErrors = collectErrors(closed);
      closed.abort();
      closed.append("text", { name: "a.txt" });
      var all = errors.concat(closedErrors);
      all.forEach(function (err) {
        assert.instanceOf(err, ArchiverError);
      });
      assert.deepEqual(codes(all), [
        "ENTRYNAMEREQUIRED",
        "DIRECTORYNOTSUPPORTED",
        "INPUTSTEAMBUFFERREQUIRED",
        "QUEUECLOSED",
      ]);
      assert.deepEqual(errors[1].data, { name: "d/" });
      assert.deepEqual(errors[2].data, { name: "x.txt" });
    });
  });

  describe("requires-non-empty-string-name", function () {
    it("emits ENTRYNAMEREQUIRED for a missing or empty name and queues nothing", function () {
      var archive = new Archiver();
      var errors = collectErrors(archive);
      var pushed = stubQueue(archive);
      assert.strictEqual(archive.append("text", {}), archive);
      assert.strictEqual(archive.append("text", { name: "" }), archive);
      assert.strictEqual(archive.append("text"), archive);
      assert.deepEqual(codes(errors), [
        "ENTRYNAMEREQUIRED",
        "ENTRYNAMEREQUIRED",
        "ENTRYNAMEREQUIRED",
      ]);
      assert.lengthOf(pushed, 0);
      assert.strictEqual(archive._entriesCount, 0);
    });
  });

  describe("rejects-directory-when-unsupported", function () {
    it("emits DIRECTORYNOTSUPPORTED when _supportsDirectory is falsy and queues nothing", function () {
      var archive = new Archiver();
      assert.isNotOk(archive._supportsDirectory);
      var errors = collectErrors(archive);
      var pushed = stubQueue(archive);
      var ret = archive.append(null, { name: "dir", type: "directory" });
      assert.strictEqual(ret, archive);
      assert.deepEqual(codes(errors), ["DIRECTORYNOTSUPPORTED"]);
      assert.strictEqual(errors[0].data.name, "dir/");
      assert.lengthOf(pushed, 0);
      assert.strictEqual(archive._entriesCount, 0);
    });
  });

  describe("requires-buffer-or-stream-source", function () {
    it("emits INPUTSTEAMBUFFERREQUIRED for a source that is neither Buffer nor stream", function () {
      var archive = new Archiver();
      var errors = collectErrors(archive);
      var pushed = stubQueue(archive);
      assert.strictEqual(archive.append(42, { name: "n.txt" }), archive);
      assert.strictEqual(archive.append({}, { name: "o.txt" }), archive);
      assert.deepEqual(codes(errors), [
        "INPUTSTEAMBUFFERREQUIRED",
        "INPUTSTEAMBUFFERREQUIRED",
      ]);
      assert.lengthOf(pushed, 0);
      assert.strictEqual(archive._entriesCount, 0);
    });
  });

  describe("sets-source-type", function () {
    it("sets data.sourceType to buffer for Buffer sources and to stream for stream sources", function () {
      var archive = new Archiver();
      var errors = collectErrors(archive);
      var pushed = stubQueue(archive);
      archive.append(Buffer.from("x"), { name: "b.txt" });
      archive.append("text", { name: "s.txt" });
      archive.append(new PassThrough(), { name: "p.txt" });
      assert.lengthOf(errors, 0);
      assert.deepEqual(
        pushed.map(function (t) {
          return t.data.sourceType;
        }),
        ["buffer", "buffer", "stream"],
      );
    });
  });

  describe("counts-and-queues-entry", function () {
    it("increments _entriesCount by one and pushes { data, source } onto the queue", function () {
      var archive = new Archiver();
      var pushed = stubQueue(archive);
      var buf = Buffer.from("hello");
      archive.append(buf, { name: "h.txt" });
      assert.strictEqual(archive._entriesCount, 1);
      assert.lengthOf(pushed, 1);
      assert.hasAllKeys(pushed[0], ["data", "source"]);
      assert.strictEqual(pushed[0].source, buf);
      assert.strictEqual(pushed[0].data.name, "h.txt");
      archive.append("more", { name: "m.txt" });
      assert.strictEqual(archive._entriesCount, 2);
      assert.lengthOf(pushed, 2);
    });
  });

  describe("returns-this-for-chaining", function () {
    it("returns the archiver instance after errors and after a successful push", function () {
      var archive = new Archiver();
      collectErrors(archive);
      var pushed = stubQueue(archive);
      var ret = archive
        .append("a", { name: "a.txt" })
        .append("b", {})
        .append(42, { name: "c.txt" })
        .append("d", { name: "d.txt" });
      assert.strictEqual(ret, archive);
      assert.strictEqual(archive.append("e", { name: "e.txt" }), archive);
      assert.lengthOf(pushed, 3);
    });
  });

  describe("validation-order", function () {
    it("checks closed queue, then name, then directory support, then source, emitting only the first failure", function () {
      var archive = new Archiver();
      var errors = collectErrors(archive);
      var pushed = stubQueue(archive);
      // no name, directory type, invalid source: only the name error
      archive.append(42, { name: "", type: "directory" });
      // directory and invalid source: only the directory error
      archive.append(42, { name: "d", type: "directory" });
      assert.deepEqual(codes(errors), [
        "ENTRYNAMEREQUIRED",
        "DIRECTORYNOTSUPPORTED",
      ]);
      // closed queue with every other problem: only QUEUECLOSED
      var closed = new JsonArchive();
      closed._supportsDirectory = false;
      var closedErrors = collectErrors(closed);
      closed.abort();
      closed.append(42, { name: "", type: "directory" });
      assert.deepEqual(codes(closedErrors), ["QUEUECLOSED"]);
      assert.lengthOf(pushed, 0);
    });
  });
});
