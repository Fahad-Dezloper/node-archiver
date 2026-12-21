import {
  mkdtempSync,
  rmSync,
  statSync,
  symlinkSync,
  Stats,
} from "fs";
import { tmpdir } from "os";
import { join, resolve } from "path";
import { assert } from "chai";
import { Archiver } from "../index.js";

var win32 = process.platform === "win32";
var realFile = "test/fixtures/test.txt";
var emptyFile = "test/fixtures/empty.txt";
var missingFile = "test/fixtures/does-not-exist.keeper";

function makeTask(filepath) {
  return { data: { name: "entry.txt" }, filepath: filepath };
}

// Builds an Archiver whose main queue is replaced by a recorder.
function makeArchiver() {
  var archive = new Archiver();
  var pushed = [];
  archive._queue = {
    push: function (task) {
      pushed.push(task);
    },
  };
  return { archive: archive, pushed: pushed };
}

// Records which functions are handed to the global setImmediate.
function spySetImmediate() {
  var original = globalThis.setImmediate;
  var deferred = [];
  globalThis.setImmediate = function (fn) {
    deferred.push(fn);
    return original.apply(this, arguments);
  };
  return {
    deferred: deferred,
    restore: function () {
      globalThis.setImmediate = original;
    },
  };
}

// Runs _onStatQueueTask and resolves once its callback has been called.
function runTask(archive, task, afterCall) {
  return new Promise(function (done) {
    var callback = function () {
      done(callback);
    };
    archive._onStatQueueTask(task, callback);
    if (afterCall) {
      afterCall();
    }
  });
}

describe("core internal: Archiver._onStatQueueTask", function () {
  var spy;

  afterEach(function () {
    if (spy) {
      spy.restore();
      spy = null;
    }
  });

  it("calls back synchronously without lstat or push when finalizing, finalized or aborted", function (done) {
    var states = ["finalizing", "finalized", "aborted"];
    var results = states.map(function (state) {
      var ctx = makeArchiver();
      var updateCalls = 0;
      var warnings = 0;
      ctx.archive._updateQueueTaskWithStats = function (task) {
        updateCalls++;
        return task;
      };
      ctx.archive.on("warning", function () {
        warnings++;
      });
      ctx.archive._state[state] = true;
      ctx.archive._entriesCount = 1;
      var called = false;
      ctx.archive._onStatQueueTask(makeTask(realFile), function () {
        called = true;
      });
      assert.isTrue(called, state + ": callback must be synchronous");
      // Also try a missing file: a real lstat would produce a warning.
      ctx.archive._onStatQueueTask(makeTask(missingFile), function () {});
      return {
        state: state,
        ctx: ctx,
        updateCalls: function () {
          return updateCalls;
        },
        warnings: function () {
          return warnings;
        },
      };
    });
    setTimeout(function () {
      results.forEach(function (r) {
        assert.equal(r.updateCalls(), 0, r.state);
        assert.equal(r.warnings(), 0, r.state);
        assert.lengthOf(r.ctx.pushed, 0, r.state);
        assert.equal(r.ctx.archive._entriesCount, 1, r.state);
        assert.equal(r.ctx.archive._fsEntriesTotalBytes, 0, r.state);
      });
      done();
    }, 50);
  });

  it("drops the task without warning or counter changes when aborted during lstat", async function () {
    var ctx = makeArchiver();
    var warnings = 0;
    var updateCalls = 0;
    ctx.archive.on("warning", function () {
      warnings++;
    });
    ctx.archive._updateQueueTaskWithStats = function (task) {
      updateCalls++;
      return task;
    };
    ctx.archive._entriesCount = 2;
    spy = spySetImmediate();

    var abort = function () {
      ctx.archive._state.aborted = true;
    };
    var cb1 = await runTask(ctx.archive, makeTask(realFile), abort);
    ctx.archive._state.aborted = false;
    var cb2 = await runTask(ctx.archive, makeTask(missingFile), abort);
    ctx.archive._state.aborted = false;

    assert.include(spy.deferred, cb1);
    assert.include(spy.deferred, cb2);
    assert.equal(warnings, 0);
    assert.equal(updateCalls, 0);
    assert.lengthOf(ctx.pushed, 0);
    assert.equal(ctx.archive._entriesCount, 2);
    assert.equal(ctx.archive._fsEntriesTotalBytes, 0);
  });

  it("emits the lstat error as a warning and decrements _entriesCount", async function () {
    var ctx = makeArchiver();
    var warnings = [];
    var errors = [];
    ctx.archive.on("warning", function (err) {
      warnings.push(err);
    });
    ctx.archive.on("error", function (err) {
      errors.push(err);
    });
    ctx.archive._entriesCount = 1;
    spy = spySetImmediate();

    var cb = await runTask(ctx.archive, makeTask(missingFile));

    assert.equal(ctx.archive._entriesCount, 0);
    assert.lengthOf(warnings, 1);
    assert.instanceOf(warnings[0], Error);
    assert.equal(warnings[0].code, "ENOENT");
    assert.equal(warnings[0].syscall, "lstat");
    assert.lengthOf(errors, 0);
    assert.lengthOf(ctx.pushed, 0);
    assert.equal(ctx.archive._fsEntriesTotalBytes, 0);
    assert.include(spy.deferred, cb);
  });

  (win32 ? it.skip : it)(
    "uses lstat so a symlink is described by its own stats",
    async function () {
      var dir = mkdtempSync(join(tmpdir(), "keeper-stat-"));
      var link = join(dir, "link.txt");
      symlinkSync(resolve(realFile), link);
      try {
        var ctx = makeArchiver();
        var seen = null;
        ctx.archive._updateQueueTaskWithStats = function (task, stats) {
          seen = stats;
          return task;
        };
        await runTask(ctx.archive, makeTask(link));
        assert.instanceOf(seen, Stats);
        assert.isTrue(seen.isSymbolicLink());
        assert.isFalse(seen.isFile());
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
  );

  it("pushes the task returned by _updateQueueTaskWithStats to the main queue", async function () {
    var ctx = makeArchiver();
    var task = makeTask(realFile);
    var replacement = { data: { name: "replacement" } };
    var args = null;
    ctx.archive._updateQueueTaskWithStats = function (t, stats) {
      args = { task: t, stats: stats };
      return replacement;
    };
    spy = spySetImmediate();

    var cb = await runTask(ctx.archive, task);

    assert.strictEqual(args.task, task);
    assert.instanceOf(args.stats, Stats);
    assert.equal(args.stats.size, statSync(realFile).size);
    assert.lengthOf(ctx.pushed, 1);
    assert.strictEqual(ctx.pushed[0], replacement);
    assert.include(spy.deferred, cb);
  });

  it("drops the task without decrementing _entriesCount when the update returns falsy", async function () {
    var ctx = makeArchiver();
    ctx.archive._updateQueueTaskWithStats = function () {
      return null;
    };
    ctx.archive._entriesCount = 1;
    spy = spySetImmediate();

    var cb = await runTask(ctx.archive, makeTask(realFile));

    assert.lengthOf(ctx.pushed, 0);
    assert.equal(ctx.archive._fsEntriesTotalBytes, 0);
    assert.equal(ctx.archive._entriesCount, 1);
    assert.include(spy.deferred, cb);
  });

  it("adds stats.size to _fsEntriesTotalBytes only for kept non-empty entries", async function () {
    var ctx = makeArchiver();
    ctx.archive._updateQueueTaskWithStats = function (task) {
      return task;
    };
    var size = statSync(realFile).size;
    assert.isAbove(size, 0);

    await runTask(ctx.archive, makeTask(realFile));
    assert.equal(ctx.archive._fsEntriesTotalBytes, size);

    await runTask(ctx.archive, makeTask(emptyFile));
    assert.equal(ctx.archive._fsEntriesTotalBytes, size);
    assert.lengthOf(ctx.pushed, 2);
  });

  it("defers the callback with setImmediate after lstat but not on the early path", async function () {
    var ctx = makeArchiver();
    ctx.archive._updateQueueTaskWithStats = function (task) {
      return task;
    };
    spy = spySetImmediate();

    var inLstatCallbackTick = false;
    var calledSync = null;
    await new Promise(function (done) {
      var callback = function () {
        calledSync = inLstatCallbackTick;
        done();
      };
      var originalPush = ctx.archive._queue.push;
      ctx.archive._queue.push = function (task) {
        originalPush(task);
        inLstatCallbackTick = true;
        process.nextTick(function () {
          inLstatCallbackTick = false;
        });
      };
      ctx.archive._onStatQueueTask(makeTask(realFile), callback);
    });
    assert.isFalse(calledSync, "callback must not run in the lstat tick");
    assert.lengthOf(ctx.pushed, 1);
    var deferredCount = spy.deferred.length;
    assert.isAbove(deferredCount, 0);

    ctx.archive._state.finalized = true;
    var early = false;
    ctx.archive._onStatQueueTask(makeTask(realFile), function () {
      early = true;
    });
    assert.isTrue(early);
    assert.equal(spy.deferred.length, deferredCount);
  });
});
