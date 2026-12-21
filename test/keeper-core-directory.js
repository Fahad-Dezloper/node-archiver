import { chmodSync, mkdirSync, rmSync, Stats, writeFileSync } from "fs";
import { assert } from "chai";
import { JsonArchive } from "../index.js";

var win32 = process.platform === "win32";
var isRoot = typeof process.getuid === "function" && process.getuid() === 0;

var fixtureRoot = "tmp/keeper-core-directory";
var fixtureDir = fixtureRoot + "/dir";
var lockedDir = fixtureRoot + "/locked";

function collect(archive) {
  var names = [];
  archive.on("entry", function (data) {
    names.push(data.name);
  });
  return names;
}

function waitForEnd(archive) {
  return new Promise(function (resolve, reject) {
    archive.on("end", resolve);
    archive.on("error", reject);
    archive.resume();
  });
}

function wait(ms) {
  return new Promise(function (resolve) {
    setTimeout(resolve, ms);
  });
}

describe("keeper: Archiver#directory", function () {
  before(function () {
    rmSync(fixtureRoot, { recursive: true, force: true });
    mkdirSync(fixtureDir + "/sub", { recursive: true });
    mkdirSync(fixtureDir + "/.dotdir", { recursive: true });
    writeFileSync(fixtureDir + "/a.txt", "a");
    writeFileSync(fixtureDir + "/.hidden", "h");
    writeFileSync(fixtureDir + "/.dotdir/inner.txt", "i");
    writeFileSync(fixtureDir + "/sub/b.txt", "b");
    mkdirSync(lockedDir, { recursive: true });
  });

  after(function () {
    try {
      chmodSync(lockedDir, 493);
    } catch (e) {
      // ignore
    }
    rmSync(fixtureRoot, { recursive: true, force: true });
  });

  it("emits QUEUECLOSED, queues nothing and returns this after finalize or abort", function () {
    var finalized = new JsonArchive();
    var errors = [];
    finalized.on("error", function (err) {
      errors.push(err);
    });
    finalized.finalize().catch(function () {});
    var ret = finalized.directory(fixtureDir);
    assert.strictEqual(ret, finalized);
    assert.lengthOf(errors, 1);
    assert.strictEqual(errors[0].code, "QUEUECLOSED");
    assert.strictEqual(errors[0].constructor.name, "ArchiverError");
    assert.strictEqual(finalized._pending, 0);
    assert.strictEqual(finalized._entriesCount, 0);

    var aborted = new JsonArchive();
    var abortErrors = [];
    aborted.on("error", function (err) {
      abortErrors.push(err);
    });
    aborted.abort();
    var ret2 = aborted.directory(fixtureDir);
    assert.strictEqual(ret2, aborted);
    assert.lengthOf(abortErrors, 1);
    assert.strictEqual(abortErrors[0].code, "QUEUECLOSED");
    assert.strictEqual(aborted._pending, 0);
    assert.strictEqual(aborted._entriesCount, 0);
  });

  it("emits DIRECTORYDIRPATHREQUIRED for a non-string or empty dirpath", function () {
    [undefined, null, 42, {}, ""].forEach(function (dirpath) {
      var archive = new JsonArchive();
      var errors = [];
      archive.on("error", function (err) {
        errors.push(err);
      });
      var ret = archive.directory(dirpath);
      assert.strictEqual(ret, archive);
      assert.lengthOf(errors, 1);
      assert.strictEqual(errors[0].code, "DIRECTORYDIRPATHREQUIRED");
      assert.strictEqual(errors[0].constructor.name, "ArchiverError");
      assert.strictEqual(archive._pending, 0);
      assert.strictEqual(archive._entriesCount, 0);
    });
  });

  it("places entries at the archive root when destpath is exactly false", async function () {
    var archive = new JsonArchive();
    var names = collect(archive);
    var done = waitForEnd(archive);
    archive.directory(fixtureDir, false);
    archive.finalize();
    await done;
    assert.include(names, "a.txt");
    assert.include(names, "sub/b.txt");
    names.forEach(function (name) {
      assert.notInclude(name, fixtureDir);
    });
  });

  it("uses dirpath as prefix when destpath is not a string and not false", async function () {
    for (var destpath of [undefined, 42]) {
      var archive = new JsonArchive();
      var names = collect(archive);
      var done = waitForEnd(archive);
      archive.directory(fixtureDir, destpath);
      archive.finalize();
      await done;
      assert.include(names, fixtureDir + "/a.txt");
      assert.include(names, fixtureDir + "/sub/b.txt");
      names.forEach(function (name) {
        assert.strictEqual(name.indexOf(fixtureDir + "/"), 0);
      });
    }
  });

  it("replaces non-object data with {} and gives each entry a shallow copy with name, prefix, stats and callback", async function () {
    var archive = new JsonArchive();
    var captured = [];
    var origAppend = archive._append;
    archive._append = function (filepath, data) {
      captured.push({ keys: Object.keys(data).sort(), data: data, snapshot: { ...data } });
      return origAppend.call(this, filepath, data);
    };
    var done = waitForEnd(archive);
    archive.directory(fixtureDir, "dest", "not-an-object");
    archive.finalize();
    await done;
    assert.isAbove(captured.length, 0);
    captured.forEach(function (c) {
      assert.deepEqual(c.keys, ["callback", "name", "prefix", "stats"]);
      assert.strictEqual(c.snapshot.prefix, "dest");
      assert.instanceOf(c.snapshot.stats, Stats);
      assert.isFunction(c.snapshot.callback);
    });
    var relNames = captured.map(function (c) {
      return c.snapshot.name;
    });
    assert.include(relNames, "a.txt");
    assert.include(relNames, "sub/b.txt");

    var archive2 = new JsonArchive();
    var captured2 = [];
    var orig2 = archive2._append;
    archive2._append = function (filepath, data) {
      captured2.push(data);
      return orig2.call(this, filepath, data);
    };
    var shared = { custom: "x" };
    var done2 = waitForEnd(archive2);
    archive2.directory(fixtureDir, "dest", shared);
    archive2.finalize();
    await done2;
    assert.isAbove(captured2.length, 1);
    captured2.forEach(function (d) {
      assert.notStrictEqual(d, shared);
      assert.strictEqual(d.custom, "x");
    });
    assert.notStrictEqual(captured2[0], captured2[1]);
    assert.deepEqual(shared, { custom: "x" });
  });

  it("skips entries when the data function returns false and uses a returned object", async function () {
    var archive = new JsonArchive();
    var names = collect(archive);
    var seen = [];
    var done = waitForEnd(archive);
    archive.directory(fixtureDir, "dest", function (data) {
      seen.push(data.name);
      if (data.name === "a.txt") {
        return false;
      }
      return { name: data.name, prefix: data.prefix, stats: data.stats, callback: data.callback, custom: true };
    });
    archive.finalize();
    await done;
    assert.include(seen, "a.txt");
    names.forEach(function (name) {
      assert.notMatch(name, /a\.txt$/);
    });
    assert.include(names, "dest/sub/b.txt");
  });

  it("stalls the walk and never releases pending when the data function returns invalid data or throws", async function () {
    var badReturn = new JsonArchive();
    var errors = [];
    var ended = false;
    badReturn.on("error", function (err) {
      errors.push(err);
    });
    badReturn.on("end", function () {
      ended = true;
    });
    badReturn.resume();
    badReturn.directory(fixtureDir, "dest", function () {
      return "bad";
    });
    badReturn.finalize().catch(function () {});
    await wait(200);
    assert.lengthOf(errors, 1);
    assert.strictEqual(errors[0].code, "DIRECTORYFUNCTIONINVALIDDATA");
    assert.strictEqual(badReturn._pending, 1);
    assert.isFalse(badReturn._state.finalized);
    assert.isFalse(ended);

    var throwing = new JsonArchive();
    var thrown = [];
    throwing.on("error", function (err) {
      thrown.push(err);
    });
    throwing.resume();
    throwing.directory(fixtureDir, "dest", function () {
      throw new Error("boom");
    });
    throwing.finalize().catch(function () {});
    await wait(200);
    assert.lengthOf(thrown, 1);
    assert.strictEqual(thrown[0].message, "boom");
    assert.strictEqual(throwing._pending, 1);
    assert.isFalse(throwing._state.finalized);
  });

  it("includes dotfiles and dot directories", async function () {
    var archive = new JsonArchive();
    var names = collect(archive);
    var done = waitForEnd(archive);
    archive.directory(fixtureDir, "dest");
    archive.finalize();
    await done;
    assert.include(names, "dest/.hidden");
    assert.include(names, "dest/.dotdir/");
    assert.include(names, "dest/.dotdir/inner.txt");
  });

  it("re-emits walk errors as archiver errors without touching pending", async function () {
    if (win32 || isRoot) {
      this.skip();
    }
    chmodSync(lockedDir, 0);
    var archive = new JsonArchive();
    var errors = [];
    archive.on("error", function (err) {
      errors.push(err);
    });
    archive.directory(lockedDir);
    await wait(200);
    chmodSync(lockedDir, 493);
    assert.lengthOf(errors, 1);
    assert.strictEqual(errors[0].code, "EACCES");
    assert.notStrictEqual(errors[0].constructor.name, "ArchiverError");
    assert.strictEqual(archive._pending, 1);
  });

  it("holds pending during the walk so an earlier finalize completes after the walk", async function () {
    var archive = new JsonArchive();
    var names = collect(archive);
    var done = waitForEnd(archive);
    archive.directory(fixtureDir, "dest");
    assert.strictEqual(archive._pending, 1);
    archive.finalize();
    assert.isFalse(archive._state.finalized);
    await done;
    assert.strictEqual(archive._pending, 0);
    assert.isTrue(archive._state.finalized);
    assert.include(names, "dest/a.txt");
    assert.include(names, "dest/sub/b.txt");
  });

  it("returns this synchronously and adds entries asynchronously", async function () {
    var archive = new JsonArchive();
    var names = collect(archive);
    var done = waitForEnd(archive);
    var ret = archive.directory(fixtureDir, "one").directory(fixtureDir, "two");
    assert.strictEqual(ret, archive);
    assert.strictEqual(archive._entriesCount, 0);
    archive.finalize();
    await done;
    assert.include(names, "one/a.txt");
    assert.include(names, "two/a.txt");
  });
});
