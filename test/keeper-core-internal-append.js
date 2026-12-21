import { statSync } from "fs";
import { assert } from "chai";
import { Archiver } from "../index.js";

function fakeQueue() {
  return {
    pushed: [],
    push: function (task) {
      this.pushed.push(task);
    },
  };
}

function makeArchiver(updateReturnsTask) {
  var archive = new Archiver();
  archive._queue = fakeQueue();
  archive._statQueue = fakeQueue();
  archive.updateCalls = [];
  if (updateReturnsTask !== undefined) {
    archive._updateQueueTaskWithStats = function (task, stats) {
      archive.updateCalls.push({ task: task, stats: stats });
      return updateReturnsTask ? task : null;
    };
  }
  return archive;
}

describe("core _append (keeper)", function () {
  it("defaults name to filepath only when name is falsy", function () {
    var archive = makeArchiver();
    var noName = {};
    var emptyName = { name: "" };
    var named = { name: "keep.txt" };
    archive._append("some/path.txt", noName);
    archive._append("some/path.txt", emptyName);
    archive._append("some/path.txt", named);
    assert.equal(noName.name, "some/path.txt");
    assert.equal(emptyName.name, "some/path.txt");
    assert.equal(named.name, "keep.txt");
  });

  it("always overwrites sourcePath with filepath", function () {
    var archive = makeArchiver();
    var data = { name: "a.txt", sourcePath: "caller/value.txt" };
    archive._append("real/path.txt", data);
    assert.equal(data.sourcePath, "real/path.txt");
    assert.equal(archive._statQueue.pushed[0].data.sourcePath, "real/path.txt");
  });

  it("mutates the caller's data object and uses it as task.data", function () {
    var archive = makeArchiver();
    var data = {};
    archive._append("p.txt", data);
    var task = archive._statQueue.pushed[0];
    assert.strictEqual(task.data, data);
    assert.equal(data.name, "p.txt");
    assert.equal(data.sourcePath, "p.txt");
  });

  it("defaults missing data to an empty object sent to the stat queue", function () {
    var archive = makeArchiver();
    archive._append("no/data.txt");
    archive._append("null/data.txt", null);
    assert.lengthOf(archive._statQueue.pushed, 2);
    assert.lengthOf(archive._queue.pushed, 0);
    assert.deepEqual(archive._statQueue.pushed[0].data, {
      name: "no/data.txt",
      sourcePath: "no/data.txt",
    });
    assert.deepEqual(archive._statQueue.pushed[1].data, {
      name: "null/data.txt",
      sourcePath: "null/data.txt",
    });
  });

  it("builds a task with source null and the given filepath", function () {
    var archive = makeArchiver();
    archive._append("f.txt", { name: "x" });
    var task = archive._statQueue.pushed[0];
    assert.strictEqual(task.source, null);
    assert.equal(task.filepath, "f.txt");
  });

  it("counts the entry even when the stats update drops it", function () {
    var archive = makeArchiver(false);
    archive._append("test/fixtures/test.txt", {
      stats: statSync("test/fixtures/test.txt"),
    });
    assert.lengthOf(archive.updateCalls, 1);
    assert.equal(archive._entriesCount, 1);
    assert.lengthOf(archive._queue.pushed, 0);
    assert.lengthOf(archive._statQueue.pushed, 0);
  });

  it("sends entries without stats to the stat queue and leaves total bytes alone", function () {
    var archive = makeArchiver(true);
    archive._append("a.txt", {});
    archive._append("b.txt", { stats: null });
    assert.lengthOf(archive._statQueue.pushed, 2);
    assert.lengthOf(archive._queue.pushed, 0);
    assert.lengthOf(archive.updateCalls, 0);
    assert.equal(archive._fsEntriesTotalBytes, 0);
  });

  it("treats a stats-like object that is not fs Stats as no stats", function () {
    var archive = makeArchiver(true);
    var fakeStats = {
      size: 5,
      isFile: function () {
        return true;
      },
      isDirectory: function () {
        return false;
      },
      isSymbolicLink: function () {
        return false;
      },
    };
    archive._append("a.txt", { stats: fakeStats });
    assert.lengthOf(archive._statQueue.pushed, 1);
    assert.lengthOf(archive._queue.pushed, 0);
    assert.lengthOf(archive.updateCalls, 0);
    assert.equal(archive._fsEntriesTotalBytes, 0);
  });

  it("passes fs Stats entries through the update and straight onto the queue", function () {
    var archive = makeArchiver(true);
    var stats = statSync("test/fixtures/test.txt");
    archive._append("test/fixtures/test.txt", { stats: stats });
    assert.lengthOf(archive.updateCalls, 1);
    assert.strictEqual(archive.updateCalls[0].stats, stats);
    assert.lengthOf(archive._queue.pushed, 1);
    assert.strictEqual(archive._queue.pushed[0], archive.updateCalls[0].task);
    assert.lengthOf(archive._statQueue.pushed, 0);
  });

  it("drops the task when the stats update returns a falsy value", function () {
    var archive = makeArchiver(false);
    archive._append("test/fixtures/test.txt", {
      stats: statSync("test/fixtures/test.txt"),
    });
    assert.lengthOf(archive._queue.pushed, 0);
    assert.lengthOf(archive._statQueue.pushed, 0);
    assert.equal(archive._fsEntriesTotalBytes, 0);
  });

  it("adds stats.size to total bytes only when the size is truthy", function () {
    var archive = makeArchiver(true);
    var stats = statSync("test/fixtures/test.txt");
    assert.isAbove(stats.size, 0);
    archive._append("test/fixtures/test.txt", { stats: stats });
    assert.equal(archive._fsEntriesTotalBytes, stats.size);

    var empty = statSync("test/fixtures/empty.txt");
    assert.equal(empty.size, 0);
    archive._append("test/fixtures/empty.txt", { stats: empty });
    assert.equal(archive._fsEntriesTotalBytes, stats.size);
    assert.lengthOf(archive._queue.pushed, 2);
  });
});
