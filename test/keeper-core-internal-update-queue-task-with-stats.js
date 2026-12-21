import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "fs";
import { tmpdir } from "os";
import { join, resolve } from "path";
import { assert } from "chai";
import { Archiver } from "../index.js";

var win32 = process.platform === "win32";

function fakeStats(kind) {
  return {
    mode: 33188,
    mtime: new Date("Jan 03 2013 14:26:38 GMT"),
    isFile: function () {
      return kind === "file" || kind === "file+symlink";
    },
    isDirectory: function () {
      return kind === "directory";
    },
    isSymbolicLink: function () {
      return kind === "symlink" || kind === "file+symlink";
    },
  };
}

function makeArchiver(supportsDirectory, supportsSymlink) {
  var archive = new Archiver();
  archive._supportsDirectory = supportsDirectory;
  archive._supportsSymlink = supportsSymlink;
  return archive;
}

function collectEvents(archive) {
  var events = { warning: [], error: [] };
  archive.on("warning", function (err) {
    events.warning.push(err);
  });
  archive.on("error", function (err) {
    events.error.push(err);
  });
  return events;
}

describe("keeper: Archiver._updateQueueTaskWithStats", function () {
  var tmp;

  before(function () {
    tmp = mkdtempSync(join(tmpdir(), "keeper-uqtws-"));
  });

  after(function () {
    rmSync(tmp, { recursive: true, force: true });
  });

  it("gives files type file, sourceType stream and a lazy Readable source", function (done) {
    var archive = makeArchiver(true, true);
    var missing = join(tmp, "does-not-exist.txt");
    var task = { filepath: missing, data: { name: "missing.txt" } };
    var result = archive._updateQueueTaskWithStats(task, fakeStats("file"));

    assert.strictEqual(result, task);
    assert.strictEqual(task.data.type, "file");
    assert.strictEqual(task.data.sourceType, "stream");
    assert.isFunction(task.source.pipe);

    var errors = [];
    task.source.on("error", function (err) {
      errors.push(err);
    });

    // Nothing is opened until the stream is first read.
    setTimeout(function () {
      assert.lengthOf(errors, 0);
      task.source.resume();
      setTimeout(function () {
        assert.lengthOf(errors, 1);
        assert.strictEqual(errors[0].code, "ENOENT");

        // A real file streams its contents when read.
        var realTask = {
          filepath: "test/fixtures/test.txt",
          data: { name: "test.txt" },
        };
        archive._updateQueueTaskWithStats(
          realTask,
          statSync("test/fixtures/test.txt"),
        );
        var chunks = [];
        realTask.source.on("data", function (chunk) {
          chunks.push(chunk);
        });
        realTask.source.on("end", function () {
          assert.strictEqual(
            Buffer.concat(chunks).toString(),
            readFileSync("test/fixtures/test.txt").toString(),
          );
          done();
        });
        realTask.source.on("error", done);
      }, 50);
    }, 50);
  });

  it("adds trailing slashes and an empty buffer source for supported directories", function () {
    var archive = makeArchiver(true, true);
    var task = {
      filepath: "test/fixtures/directory",
      data: { name: "directory" },
    };
    var result = archive._updateQueueTaskWithStats(
      task,
      statSync("test/fixtures/directory"),
    );

    assert.strictEqual(result, task);
    assert.strictEqual(task.data.name, "directory/");
    assert.strictEqual(task.data.sourcePath, "test/fixtures/directory/");
    assert.strictEqual(task.data.type, "directory");
    assert.strictEqual(task.data.sourceType, "buffer");
    assert.instanceOf(task.source, Buffer);
    assert.strictEqual(task.source.length, 0);
  });

  it("stores symlink linkname relative to the link directory and throws readlink errors", function () {
    if (win32) {
      this.skip();
    }
    var archive = makeArchiver(true, true);
    var target = join(tmp, "target.txt");
    writeFileSync(target, "target");
    mkdirSync(join(tmp, "sub"));
    var link = join(tmp, "sub", "link");
    symlinkSync(resolve(target), link);

    var task = { filepath: link, data: { name: "sub/link" } };
    var result = archive._updateQueueTaskWithStats(task, lstatSync(link));

    assert.strictEqual(result, task);
    assert.strictEqual(task.data.type, "symlink");
    assert.strictEqual(task.data.linkname, join("..", "target.txt"));
    assert.strictEqual(task.data.sourceType, "buffer");
    assert.instanceOf(task.source, Buffer);
    assert.strictEqual(task.source.length, 0);

    var events = collectEvents(archive);
    var badTask = {
      filepath: join(tmp, "no-such-link"),
      data: { name: "no-such-link" },
    };
    assert.throws(function () {
      archive._updateQueueTaskWithStats(badTask, fakeStats("symlink"));
    }, /ENOENT/);
    assert.lengthOf(events.warning, 0);
    assert.lengthOf(events.error, 0);
  });

  it("warns DIRECTORYNOTSUPPORTED and returns null for unsupported directories", function () {
    var archive = makeArchiver(false, false);
    var events = collectEvents(archive);
    var data = { name: "directory" };
    var task = { filepath: "test/fixtures/directory", data: data };
    var result = archive._updateQueueTaskWithStats(
      task,
      statSync("test/fixtures/directory"),
    );

    assert.isNull(result);
    assert.lengthOf(events.error, 0);
    assert.lengthOf(events.warning, 1);
    assert.strictEqual(events.warning[0].code, "DIRECTORYNOTSUPPORTED");
    assert.strictEqual(events.warning[0].data, data);
  });

  it("warns SYMLINKNOTSUPPORTED and returns null for unsupported symlinks", function () {
    var archive = makeArchiver(true, false);
    var events = collectEvents(archive);
    var data = { name: "link" };
    var task = { filepath: join(tmp, "whatever"), data: data };
    var result = archive._updateQueueTaskWithStats(task, fakeStats("symlink"));

    assert.isNull(result);
    assert.lengthOf(events.error, 0);
    assert.lengthOf(events.warning, 1);
    assert.strictEqual(events.warning[0].code, "SYMLINKNOTSUPPORTED");
    assert.strictEqual(events.warning[0].data, data);
  });

  it("warns ENTRYNOTSUPPORTED and returns null for other entry types", function () {
    var archive = makeArchiver(true, true);
    var events = collectEvents(archive);
    var data = { name: "socket" };
    var task = { filepath: join(tmp, "socket"), data: data };
    var result = archive._updateQueueTaskWithStats(task, fakeStats("other"));

    assert.isNull(result);
    assert.lengthOf(events.error, 0);
    assert.lengthOf(events.warning, 1);
    assert.strictEqual(events.warning[0].code, "ENTRYNOTSUPPORTED");
    assert.strictEqual(events.warning[0].data, data);
  });

  it("checks file before symlink, so followed stats archive a symlink as a file", function () {
    if (win32) {
      this.skip();
    }
    var archive = makeArchiver(true, true);
    var target = join(tmp, "prec-target.txt");
    writeFileSync(target, "prec");
    var link = join(tmp, "prec-link");
    symlinkSync(resolve(target), link);

    var followed = { filepath: link, data: { name: "prec-link" } };
    archive._updateQueueTaskWithStats(followed, statSync(link));
    assert.strictEqual(followed.data.type, "file");
    assert.isUndefined(followed.data.linkname);

    var notFollowed = { filepath: link, data: { name: "prec-link" } };
    archive._updateQueueTaskWithStats(notFollowed, lstatSync(link));
    assert.strictEqual(notFollowed.data.type, "symlink");

    // Stats claiming both file and symlink are treated as a file.
    var both = { filepath: link, data: { name: "prec-link" } };
    archive._updateQueueTaskWithStats(both, fakeStats("file+symlink"));
    assert.strictEqual(both.data.type, "file");
    assert.isUndefined(both.data.linkname);
  });

  it("replaces task.data with normalized data and returns the same task", function () {
    var archive = makeArchiver(true, true);
    var stats = fakeStats("file");
    var originalData = { name: "./some//file.txt" };
    var task = { filepath: "test/fixtures/test.txt", data: originalData };
    var result = archive._updateQueueTaskWithStats(task, stats);

    assert.strictEqual(result, task);
    assert.notStrictEqual(task.data, originalData);
    assert.strictEqual(task.data.stats, stats);
    assert.strictEqual(task.data.name, "./some/file.txt");
    assert.strictEqual(task.data.date, stats.mtime);
    assert.strictEqual(task.data.mode, win32 ? 33188 & 511 : 33188 & 4095);
    assert.isNull(task.data.prefix);
  });
});
