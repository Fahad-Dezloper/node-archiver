import { assert } from "chai";
import { Archiver, JsonArchive } from "../index.js";
import { ArchiverError } from "../lib/error.js";

function setup(archive) {
  var errors = [];
  var tasks = [];
  archive.on("error", function (err) {
    errors.push(err);
  });
  // capture queued tasks without processing them
  archive._queue = {
    push: function (task) {
      tasks.push(task);
    },
  };
  return { archive: archive, errors: errors, tasks: tasks };
}

describe("keeper: Archiver#symlink", function () {
  describe("rejects-after-finalize-or-abort", function () {
    it("emits QUEUECLOSED and queues nothing after finalize", function () {
      var t = setup(new JsonArchive());
      t.archive._state.finalize = true;
      var ret = t.archive.symlink("link.txt", "target.txt");
      assert.strictEqual(ret, t.archive);
      assert.lengthOf(t.errors, 1);
      assert.instanceOf(t.errors[0], ArchiverError);
      assert.equal(t.errors[0].code, "QUEUECLOSED");
      assert.lengthOf(t.tasks, 0);
      assert.equal(t.archive._entriesCount, 0);
    });

    it("emits QUEUECLOSED and queues nothing after abort", function () {
      var t = setup(new JsonArchive());
      t.archive._state.aborted = true;
      var ret = t.archive.symlink("link.txt", "target.txt");
      assert.strictEqual(ret, t.archive);
      assert.lengthOf(t.errors, 1);
      assert.instanceOf(t.errors[0], ArchiverError);
      assert.equal(t.errors[0].code, "QUEUECLOSED");
      assert.lengthOf(t.tasks, 0);
      assert.equal(t.archive._entriesCount, 0);
    });
  });

  describe("requires-filepath", function () {
    it("emits SYMLINKFILEPATHREQUIRED for empty or non-string filepath", function () {
      [undefined, null, "", 42, {}].forEach(function (filepath) {
        var t = setup(new JsonArchive());
        var ret = t.archive.symlink(filepath, "target.txt");
        assert.strictEqual(ret, t.archive);
        assert.lengthOf(t.errors, 1);
        assert.instanceOf(t.errors[0], ArchiverError);
        assert.equal(t.errors[0].code, "SYMLINKFILEPATHREQUIRED");
        assert.lengthOf(t.tasks, 0);
        assert.equal(t.archive._entriesCount, 0);
      });
    });
  });

  describe("requires-target", function () {
    it("emits SYMLINKTARGETREQUIRED with filepath in data for empty or non-string target", function () {
      [undefined, null, "", 42, {}].forEach(function (target) {
        var t = setup(new JsonArchive());
        var ret = t.archive.symlink("link.txt", target);
        assert.strictEqual(ret, t.archive);
        assert.lengthOf(t.errors, 1);
        assert.instanceOf(t.errors[0], ArchiverError);
        assert.equal(t.errors[0].code, "SYMLINKTARGETREQUIRED");
        assert.deepEqual(t.errors[0].data, { filepath: "link.txt" });
        assert.lengthOf(t.tasks, 0);
        assert.equal(t.archive._entriesCount, 0);
      });
    });
  });

  describe("rejects-unsupported-format", function () {
    it("emits SYMLINKNOTSUPPORTED with filepath in data when the format lacks symlink support", function () {
      var t = setup(new Archiver());
      assert.isFalse(t.archive._supportsSymlink);
      var ret = t.archive.symlink("link.txt", "target.txt");
      assert.strictEqual(ret, t.archive);
      assert.lengthOf(t.errors, 1);
      assert.instanceOf(t.errors[0], ArchiverError);
      assert.equal(t.errors[0].code, "SYMLINKNOTSUPPORTED");
      assert.deepEqual(t.errors[0].data, { filepath: "link.txt" });
      assert.lengthOf(t.tasks, 0);
      assert.equal(t.archive._entriesCount, 0);
    });
  });

  describe("checks-queue-state-before-arguments", function () {
    it("emits only QUEUECLOSED for invalid arguments after finalize", function () {
      var t = setup(new Archiver());
      t.archive._state.finalize = true;
      t.archive.symlink("", "");
      assert.lengthOf(t.errors, 1);
      assert.equal(t.errors[0].code, "QUEUECLOSED");
      assert.lengthOf(t.tasks, 0);
    });
  });

  describe("errors-emitted-not-thrown", function () {
    it("does not throw on invalid input and returns the instance", function () {
      var t = setup(new JsonArchive());
      var ret;
      assert.doesNotThrow(function () {
        ret = t.archive.symlink(undefined, undefined);
      });
      assert.strictEqual(ret, t.archive);
      assert.doesNotThrow(function () {
        ret = t.archive.symlink("link.txt", "");
      });
      assert.strictEqual(ret, t.archive);
      assert.lengthOf(t.errors, 2);
      assert.lengthOf(t.tasks, 0);
    });
  });

  describe("normalizes-backslashes", function () {
    it("replaces all backslashes in filepath and target with forward slashes", function () {
      var t = setup(new JsonArchive());
      t.archive.symlink("dir\\sub\\link.txt", "..\\other\\target.txt");
      assert.lengthOf(t.errors, 0);
      assert.lengthOf(t.tasks, 1);
      assert.equal(t.tasks[0].data.name, "dir/sub/link.txt");
      assert.equal(t.tasks[0].data.linkname, "../other/target.txt");
    });
  });

  describe("mode-only-when-number", function () {
    it("sets mode only when it is a number", function () {
      var t = setup(new JsonArchive());
      t.archive.symlink("a", "b", 0o644);
      t.archive.symlink("c", "d", "0644");
      t.archive.symlink("e", "f");
      assert.lengthOf(t.errors, 0);
      assert.lengthOf(t.tasks, 3);
      assert.strictEqual(t.tasks[0].data.mode, 0o644);
      assert.notProperty(t.tasks[1].data, "mode");
      assert.notProperty(t.tasks[2].data, "mode");
    });
  });

  describe("queues-empty-buffer-entry", function () {
    it("queues one symlink task with an empty buffer source and returns the instance", function () {
      var t = setup(new JsonArchive());
      var ret = t.archive.symlink("link.txt", "target.txt");
      assert.strictEqual(ret, t.archive);
      assert.lengthOf(t.errors, 0);
      assert.equal(t.archive._entriesCount, 1);
      assert.lengthOf(t.tasks, 1);
      var task = t.tasks[0];
      assert.equal(task.data.type, "symlink");
      assert.equal(task.data.sourceType, "buffer");
      assert.equal(task.data.name, "link.txt");
      assert.equal(task.data.linkname, "target.txt");
      assert.isTrue(Buffer.isBuffer(task.source));
      assert.equal(task.source.length, 0);
    });
  });
});
