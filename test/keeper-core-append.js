import { PassThrough } from "readable-stream";
import { assert } from "chai";
import { Archiver, JsonArchive } from "../index.js";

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
      assert.lengthOf(errors, 1);
      assert.strictEqual(errors[0].code, "QUEUECLOSED");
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
      assert.lengthOf(errors, 1);
      assert.strictEqual(errors[0].code, "QUEUECLOSED");
      assert.lengthOf(pushed, 0);
      assert.strictEqual(archive._entriesCount, 0);
    });
  });

  describe("requires-entry-name", function () {
    it("emits ENTRYNAMEREQUIRED for a missing or empty name, before checking the source", function () {
      var archive = new Archiver();
      var errors = collectErrors(archive);
      var pushed = stubQueue(archive);
      assert.strictEqual(archive.append("text", {}), archive);
      assert.strictEqual(archive.append("text", { name: "" }), archive);
      // invalid source too: only the name error is reported
      assert.strictEqual(archive.append(42, {}), archive);
      assert.lengthOf(errors, 3);
      errors.forEach(function (err) {
        assert.strictEqual(err.code, "ENTRYNAMEREQUIRED");
      });
      assert.lengthOf(pushed, 0);
      assert.strictEqual(archive._entriesCount, 0);
    });
  });

  describe("rejects-directory-when-unsupported", function () {
    it("emits DIRECTORYNOTSUPPORTED with the entry name when _supportsDirectory is falsy", function () {
      var archive = new Archiver();
      assert.isNotOk(archive._supportsDirectory);
      var errors = collectErrors(archive);
      var pushed = stubQueue(archive);
      var ret = archive.append(null, { name: "dir", type: "directory" });
      assert.strictEqual(ret, archive);
      assert.lengthOf(errors, 1);
      assert.strictEqual(errors[0].code, "DIRECTORYNOTSUPPORTED");
      assert.deepEqual(errors[0].data, { name: "dir/" });
      assert.lengthOf(pushed, 0);
      assert.strictEqual(archive._entriesCount, 0);
    });
  });

  describe("requires-buffer-or-stream-source", function () {
    it("emits INPUTSTEAMBUFFERREQUIRED with the entry name for a source that is neither Buffer nor stream", function () {
      var archive = new Archiver();
      var errors = collectErrors(archive);
      var pushed = stubQueue(archive);
      assert.strictEqual(archive.append(42, { name: "n.txt" }), archive);
      assert.strictEqual(archive.append({}, { name: "o.txt" }), archive);
      assert.lengthOf(errors, 2);
      assert.strictEqual(errors[0].code, "INPUTSTEAMBUFFERREQUIRED");
      assert.deepEqual(errors[0].data, { name: "n.txt" });
      assert.strictEqual(errors[1].code, "INPUTSTEAMBUFFERREQUIRED");
      assert.deepEqual(errors[1].data, { name: "o.txt" });
      assert.lengthOf(pushed, 0);
      assert.strictEqual(archive._entriesCount, 0);
    });
  });

  describe("sets-source-type", function () {
    it("sets data.sourceType to buffer for Buffer, string and null sources and to stream for streams", function () {
      var archive = new Archiver();
      var errors = collectErrors(archive);
      var pushed = stubQueue(archive);
      archive.append(Buffer.from("x"), { name: "b.txt" });
      archive.append("text", { name: "s.txt" });
      archive.append(null, { name: "n.txt" });
      archive.append(new PassThrough(), { name: "p.txt" });
      assert.lengthOf(errors, 0);
      assert.deepEqual(
        pushed.map(function (t) {
          return t.data.sourceType;
        }),
        ["buffer", "buffer", "buffer", "stream"],
      );
    });
  });

  describe("emits-errors-instead-of-throwing", function () {
    it("does not throw for invalid input or a closed queue and emits error events instead", function () {
      var archive = new Archiver();
      var errors = collectErrors(archive);
      stubQueue(archive);
      assert.doesNotThrow(function () {
        archive.append("text", {});
        archive.append(null, { name: "d", type: "directory" });
        archive.append(42, { name: "x.txt" });
      });
      var closed = new JsonArchive();
      var closedErrors = collectErrors(closed);
      closed.abort();
      assert.doesNotThrow(function () {
        closed.append("text", { name: "a.txt" });
      });
      assert.deepEqual(
        errors.map(function (e) {
          return e.code;
        }),
        ["ENTRYNAMEREQUIRED", "DIRECTORYNOTSUPPORTED", "INPUTSTEAMBUFFERREQUIRED"],
      );
      assert.deepEqual(
        closedErrors.map(function (e) {
          return e.code;
        }),
        ["QUEUECLOSED"],
      );
    });
  });

  describe("queues-entry-and-counts", function () {
    it("increments _entriesCount and pushes { data, source } onto the queue", function () {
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
    it("returns the archiver instance on success and error paths so calls chain", function () {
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
});
