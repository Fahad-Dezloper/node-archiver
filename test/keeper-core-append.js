import { PassThrough } from "stream";
import { assert } from "chai";
import { isStream } from "is-stream";
import { Archiver } from "../index.js";
import { ArchiverError } from "../lib/error.js";

// Builds a bare core Archiver whose internal queue only records pushed tasks,
// so append can be observed without any format module processing entries.
function createArchive(options) {
  options = { supportsDirectory: false, ...options };
  const archive = new Archiver();
  archive._supportsDirectory = options.supportsDirectory;
  const tasks = [];
  const errors = [];
  archive._queue = {
    push(task) {
      tasks.push(task);
    },
  };
  archive.on("error", function (err) {
    errors.push(err);
  });
  return { archive, tasks, errors };
}

describe("keeper: core append", function () {
  it("rejects with QUEUECLOSED after finalize or abort without queueing or counting", function () {
    for (const flag of ["finalize", "aborted"]) {
      const { archive, tasks, errors } = createArchive();
      archive._state[flag] = true;
      const result = archive.append(Buffer.from("a"), { name: "a.txt" });
      assert.strictEqual(result, archive, flag);
      assert.lengthOf(errors, 1, flag);
      assert.instanceOf(errors[0], ArchiverError, flag);
      assert.strictEqual(errors[0].code, "QUEUECLOSED", flag);
      assert.lengthOf(tasks, 0, flag);
      assert.strictEqual(archive._entriesCount, 0, flag);
    }
  });

  it("emits validation errors instead of throwing and still returns the archiver", function () {
    const cases = [
      {
        code: "QUEUECLOSED",
        setup: (a) => (a._state.finalize = true),
        source: Buffer.from("a"),
        data: { name: "a.txt" },
      },
      { code: "ENTRYNAMEREQUIRED", source: 42, data: {} },
      {
        code: "DIRECTORYNOTSUPPORTED",
        source: Buffer.from(""),
        data: { name: "dir", type: "directory" },
      },
      { code: "INPUTSTEAMBUFFERREQUIRED", source: 42, data: { name: "a.txt" } },
    ];
    for (const c of cases) {
      const { archive, errors } = createArchive();
      if (c.setup) {
        c.setup(archive);
      }
      let result;
      assert.doesNotThrow(function () {
        result = archive.append(c.source, c.data);
      }, c.code);
      assert.strictEqual(result, archive, c.code);
      assert.lengthOf(errors, 1, c.code);
      assert.instanceOf(errors[0], ArchiverError, c.code);
    }
  });

  it("rejects a missing, non-string or empty entry name with ENTRYNAMEREQUIRED", function () {
    for (const data of [undefined, {}, { name: "" }, { name: null }, { name: false }]) {
      const { archive, tasks, errors } = createArchive();
      archive.append(Buffer.from("a"), data);
      assert.lengthOf(errors, 1, JSON.stringify(data));
      assert.instanceOf(errors[0], ArchiverError);
      assert.strictEqual(errors[0].code, "ENTRYNAMEREQUIRED");
      assert.lengthOf(tasks, 0);
      assert.strictEqual(archive._entriesCount, 0);
    }
  });

  it("rejects a directory entry with DIRECTORYNOTSUPPORTED carrying the name when the format lacks directory support", function () {
    const { archive, tasks, errors } = createArchive({
      supportsDirectory: false,
    });
    archive.append(Buffer.from(""), { name: "dir", type: "directory" });
    assert.lengthOf(errors, 1);
    assert.instanceOf(errors[0], ArchiverError);
    assert.strictEqual(errors[0].code, "DIRECTORYNOTSUPPORTED");
    assert.deepEqual(errors[0].data, { name: "dir/" });
    assert.lengthOf(tasks, 0);
    assert.strictEqual(archive._entriesCount, 0);
  });

  it("checks queue state first and directory support before the source", function () {
    const dir = createArchive({ supportsDirectory: false });
    dir.archive.append(42, { name: "dir", type: "directory" });
    assert.lengthOf(dir.errors, 1);
    assert.strictEqual(dir.errors[0].code, "DIRECTORYNOTSUPPORTED");

    const closed = createArchive({ supportsDirectory: false });
    closed.archive._state.finalize = true;
    closed.archive.append(42, { name: "", type: "directory" });
    assert.lengthOf(closed.errors, 1);
    assert.strictEqual(closed.errors[0].code, "QUEUECLOSED");
  });

  it("rejects a source that is neither Buffer nor stream with INPUTSTEAMBUFFERREQUIRED carrying the name", function () {
    for (const source of [42, {}, undefined]) {
      const { archive, tasks, errors } = createArchive();
      archive.append(source, { name: "a.txt" });
      assert.lengthOf(errors, 1, String(source));
      assert.instanceOf(errors[0], ArchiverError);
      assert.strictEqual(errors[0].code, "INPUTSTEAMBUFFERREQUIRED");
      assert.deepEqual(errors[0].data, { name: "a.txt" });
      assert.lengthOf(tasks, 0);
      assert.strictEqual(archive._entriesCount, 0);
    }
  });

  it("sets sourceType to buffer for Buffer sources and stream for stream sources", function () {
    const { archive, tasks, errors } = createArchive();
    archive.append(Buffer.from("a"), { name: "buffer.txt" });
    archive.append("text", { name: "string.txt" });
    archive.append(null, { name: "null.txt" });
    archive.append(new PassThrough(), { name: "stream.txt" });
    assert.lengthOf(errors, 0);
    assert.deepEqual(
      tasks.map((t) => t.data.sourceType),
      ["buffer", "buffer", "buffer", "stream"],
    );
  });

  it("counts a valid entry and queues its normalized data and source", function () {
    const { archive, tasks, errors } = createArchive();
    const result = archive.append("hello", { name: "a.txt" });
    assert.strictEqual(result, archive);
    assert.lengthOf(errors, 0);
    assert.strictEqual(archive._entriesCount, 1);
    assert.lengthOf(tasks, 1);
    assert.deepEqual(Object.keys(tasks[0]).sort(), ["data", "source"]);
    assert.strictEqual(tasks[0].data.name, "a.txt");
    assert.strictEqual(tasks[0].data.type, "file");
    assert.isTrue(Buffer.isBuffer(tasks[0].source));
    assert.strictEqual(tasks[0].source.toString(), "hello");

    const input = new PassThrough();
    archive.append(input, { name: "b.txt" });
    assert.strictEqual(archive._entriesCount, 2);
    assert.lengthOf(tasks, 2);
    assert.isTrue(isStream(tasks[1].source));
  });
});
