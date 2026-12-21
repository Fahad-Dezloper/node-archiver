import { Stats } from "fs";
import { EventEmitter } from "events";
import { resolve as resolvePath } from "path";
import { assert } from "chai";
import readdirGlob from "readdir-glob";
import { JsonArchive } from "../index.js";
import { ArchiverError } from "../lib/error.js";

const { ReaddirGlob } = readdirGlob;

// Runs fn and returns the first ReaddirGlob instance that registers a listener.
function captureGlobber(fn) {
  let globber;
  ReaddirGlob.prototype.on = function (...args) {
    if (!globber) {
      globber = this;
    }
    return EventEmitter.prototype.on.apply(this, args);
  };
  try {
    fn();
  } finally {
    delete ReaddirGlob.prototype.on;
  }
  return globber;
}

// Replaces _append on the instance so calls are recorded instead of archived.
function spyAppend(archive, autoResume) {
  const calls = [];
  archive._append = function (filepath, data) {
    calls.push({ filepath, data });
    if (autoResume) {
      data.callback();
    }
  };
  return calls;
}

function waitForEnd(globber) {
  return new Promise(function (resolve, reject) {
    globber.on("end", resolve);
    globber.on("error", reject);
  });
}

function wait(ms) {
  return new Promise(function (resolve) {
    setTimeout(resolve, ms);
  });
}

describe("keeper: core #glob", function () {
  it("returns the archiver instance synchronously before any match", function () {
    const archive = new JsonArchive();
    const calls = spyAppend(archive, true);
    let result;
    const globber = captureGlobber(function () {
      result = archive.glob("test.txt", { cwd: "test/fixtures" });
    });
    assert.strictEqual(result, archive);
    assert.lengthOf(calls, 0);
    return waitForEnd(globber);
  });

  it("increments pending on call and decrements it with _maybeFinalize only on end", async function () {
    const archive = new JsonArchive();
    spyAppend(archive, true);
    let maybeFinalizeCalls = 0;
    const original = archive._maybeFinalize;
    archive._maybeFinalize = function () {
      maybeFinalizeCalls++;
      return original.apply(this, arguments);
    };
    const before = archive._pending;
    const globber = captureGlobber(function () {
      archive.glob("*.txt", { cwd: "test/fixtures" });
    });
    assert.strictEqual(archive._pending, before + 1);
    assert.strictEqual(maybeFinalizeCalls, 0);
    await waitForEnd(globber);
    assert.strictEqual(archive._pending, before);
    assert.strictEqual(maybeFinalizeCalls, 1);
  });

  it("finalize waits for the glob to end before finishing", async function () {
    const archive = new JsonArchive();
    archive.resume();
    archive.glob("*.txt", { cwd: "test/fixtures" });
    const done = archive.finalize();
    assert.isFalse(archive._state.finalized);
    await done;
    assert.isTrue(archive._state.finalized);
    assert.strictEqual(archive._entriesCount, 2);
  });

  it("passes stat true to the globber by default and stat false through", async function () {
    const archive = new JsonArchive();
    const calls = spyAppend(archive, true);
    const globber = captureGlobber(function () {
      archive.glob("test.txt", { cwd: "test/fixtures" });
    });
    assert.isTrue(globber.options.stat);
    await waitForEnd(globber);
    assert.lengthOf(calls, 1);
    assert.instanceOf(calls[0].data.stats, Stats);

    const archive2 = new JsonArchive();
    const calls2 = spyAppend(archive2, true);
    const globber2 = captureGlobber(function () {
      archive2.glob("test.txt", { cwd: "test/fixtures", stat: false });
    });
    assert.isFalse(globber2.options.stat);
    await waitForEnd(globber2);
    assert.lengthOf(calls2, 1);
    assert.isUndefined(calls2[0].data.stats);
  });

  it("lets a pattern key in options override the pattern argument", async function () {
    const archive = new JsonArchive();
    const calls = spyAppend(archive, true);
    const globber = captureGlobber(function () {
      archive.glob("test.txt", { cwd: "test/fixtures", pattern: "empty.txt" });
    });
    assert.strictEqual(globber.options.pattern, "empty.txt");
    await waitForEnd(globber);
    assert.deepEqual(
      calls.map((c) => c.data.name),
      ["empty.txt"],
    );
  });

  it("searches from the current directory when cwd is missing or falsy", async function () {
    const fixtures = resolvePath("test/fixtures");
    const originalCwd = process.cwd();
    for (const options of [undefined, { cwd: "" }]) {
      const archive = new JsonArchive();
      const calls = spyAppend(archive, true);
      let globber;
      process.chdir(fixtures);
      try {
        globber = captureGlobber(function () {
          archive.glob("test.txt", options);
        });
      } finally {
        process.chdir(originalCwd);
      }
      await waitForEnd(globber);
      assert.lengthOf(calls, 1);
      assert.strictEqual(calls[0].data.name, "test.txt");
      assert.strictEqual(calls[0].filepath, fixtures + "/test.txt");
    }
  });

  it("pauses the globber on each match until the entry callback is called", async function () {
    const archive = new JsonArchive();
    const calls = spyAppend(archive, false);
    const globber = captureGlobber(function () {
      archive.glob("*.txt", { cwd: "test/fixtures" });
    });
    const ended = waitForEnd(globber);
    await wait(100);
    assert.lengthOf(calls, 1);
    assert.isTrue(globber.paused);
    calls[0].data.callback();
    await wait(100);
    assert.lengthOf(calls, 2);
    assert.isTrue(globber.paused);
    calls[1].data.callback();
    await ended;
    assert.lengthOf(calls, 2);
  });

  it("appends each match from its absolute path named relative to cwd", async function () {
    const cwd = "test/fixtures/directory";
    const archive = new JsonArchive();
    const calls = spyAppend(archive, true);
    const globber = captureGlobber(function () {
      archive.glob("subdir/**/*.txt", { cwd: cwd });
    });
    await waitForEnd(globber);
    const names = calls.map((c) => c.data.name).sort();
    assert.deepEqual(names, ["subdir/level1.txt", "subdir/subsub/level2.txt"]);
    for (const call of calls) {
      assert.strictEqual(call.filepath, resolvePath(cwd) + "/" + call.data.name);
    }
  });

  it("copies data per match and overwrites callback, stats and name", async function () {
    const callerCallback = function () {};
    const data = {
      name: "caller-name",
      stats: "caller-stats",
      callback: callerCallback,
      prefix: "caller-prefix/",
    };
    const archive = new JsonArchive();
    const calls = spyAppend(archive, true);
    const globber = captureGlobber(function () {
      archive.glob("*.txt", { cwd: "test/fixtures" }, data);
    });
    await waitForEnd(globber);
    assert.lengthOf(calls, 2);
    assert.notStrictEqual(calls[0].data, calls[1].data);
    for (const call of calls) {
      assert.notStrictEqual(call.data, data);
      assert.notStrictEqual(call.data.callback, callerCallback);
      assert.instanceOf(call.data.stats, Stats);
      assert.include(["empty.txt", "test.txt"], call.data.name);
      assert.strictEqual(call.data.prefix, "caller-prefix/");
    }
    assert.deepEqual(data, {
      name: "caller-name",
      stats: "caller-stats",
      callback: callerCallback,
      prefix: "caller-prefix/",
    });
  });

  it("forwards globber errors unchanged and leaves pending as is", async function () {
    const archive = new JsonArchive();
    spyAppend(archive, true);
    const received = [];
    archive.on("error", function (err) {
      received.push(err);
    });
    const globber = captureGlobber(function () {
      archive.glob("test.txt", { cwd: "test/fixtures" });
    });
    const pendingBefore = archive._pending;
    const error = new Error("glob failure");
    globber.emit("error", error);
    assert.lengthOf(received, 1);
    assert.strictEqual(received[0], error);
    assert.notInstanceOf(received[0], ArchiverError);
    assert.isUndefined(received[0].code);
    assert.strictEqual(archive._pending, pendingBefore);
    await new Promise(function (resolve) {
      globber.on("end", resolve);
    });
  });
});
