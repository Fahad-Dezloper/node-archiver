import { mkdirSync, rmSync, writeFileSync } from "fs";
import { join, resolve } from "path";
import { assert } from "chai";
import { mkdirp } from "mkdirp";
import { JsonArchive } from "../index.js";

// Locks in today's behaviour of onGlobMatch inside Archiver#directory
// (lib/core.js). _append is replaced on each instance so the entry data
// handed over by onGlobMatch can be inspected directly.

const fixtureDir = "tmp/keeper-core-on-glob-match";
const fixtureFiles = ["a.txt", "b.txt", "c.txt"];
const settleMs = 100;

function wait(ms) {
  return new Promise(function (resolve) {
    setTimeout(resolve, ms);
  });
}

// Creates an archive whose _append records its calls. When autoResume is
// true the recorded entry callback is invoked, like the real queue would
// after the entry has been processed.
function createArchive(autoResume) {
  const archive = new JsonArchive();
  archive.appended = [];
  archive.errors = [];
  archive.on("error", function (err) {
    archive.errors.push(err);
  });
  archive._append = function (filepath, data) {
    archive.appended.push({ filepath: filepath, data: data });
    if (autoResume && data && typeof data.callback === "function") {
      setImmediate(data.callback);
    }
  };
  archive.globEnded = new Promise(function (resolve) {
    archive._maybeFinalize = function () {
      resolve();
      return false;
    };
  });
  return archive;
}

describe("keeper: core onGlobMatch", function () {
  before(function () {
    mkdirp.sync("tmp");
    rmSync(fixtureDir, { recursive: true, force: true });
    mkdirSync(fixtureDir);
    fixtureFiles.forEach(function (name) {
      writeFileSync(join(fixtureDir, name), name);
    });
  });

  after(function () {
    rmSync(fixtureDir, { recursive: true, force: true });
  });

  it("pauses the globber on each match and resumes it only through the entry callback", async function () {
    const archive = createArchive(false);
    archive.directory(fixtureDir, "dest");
    await wait(settleMs);
    assert.lengthOf(archive.appended, 1);
    assert.isFunction(archive.appended[0].data.callback);

    archive.appended[0].data.callback();
    await wait(settleMs);
    assert.lengthOf(archive.appended, 2);

    archive.appended[1].data.callback();
    await wait(settleMs);
    assert.lengthOf(archive.appended, 3);

    archive.appended[2].data.callback();
    await archive.globEnded;
    assert.lengthOf(archive.appended, 3);
  });

  it("gives each match a shallow copy of the shared data with name, prefix and stats set", async function () {
    const archive = createArchive(true);
    const nested = { deep: true };
    const shared = { date: "2013-01-03", nested: nested };
    archive.directory(fixtureDir, "dest", shared);
    await archive.globEnded;

    assert.deepEqual(shared, { date: "2013-01-03", nested: { deep: true } });
    assert.lengthOf(archive.appended, fixtureFiles.length);
    const names = archive.appended.map(function (entry) {
      return entry.data.name;
    });
    assert.sameMembers(names, fixtureFiles);
    archive.appended.forEach(function (entry) {
      assert.notStrictEqual(entry.data, shared);
      assert.strictEqual(entry.data.date, "2013-01-03");
      assert.strictEqual(entry.data.nested, nested);
      assert.strictEqual(entry.data.prefix, "dest");
      assert.isTrue(entry.data.stats.isFile());
    });
    assert.notStrictEqual(archive.appended[0].data, archive.appended[1].data);
  });

  it("skips a match and resumes the globber when the data function returns false", async function () {
    const archive = createArchive(true);
    const seen = [];
    archive.directory(fixtureDir, "dest", function (data) {
      seen.push(data.name);
      return data.name === "b.txt" ? false : data;
    });
    await archive.globEnded;

    assert.sameMembers(seen, fixtureFiles);
    const names = archive.appended.map(function (entry) {
      return entry.data.name;
    });
    assert.sameMembers(names, ["a.txt", "c.txt"]);
    assert.lengthOf(archive.errors, 0);
  });

  it("emits DIRECTORYFUNCTIONINVALIDDATA with the dirpath when the data function returns a non-object", async function () {
    const archive = createArchive(true);
    archive.directory(fixtureDir, "dest", function () {
      return "not an object";
    });
    await wait(settleMs);

    assert.lengthOf(archive.errors, 1);
    assert.strictEqual(archive.errors[0].code, "DIRECTORYFUNCTIONINVALIDDATA");
    assert.deepEqual(archive.errors[0].data, { dirpath: fixtureDir });
    assert.lengthOf(archive.appended, 0);
  });

  it("emits an exception thrown by the data function as an error event", async function () {
    const archive = createArchive(true);
    const boom = new Error("boom");
    assert.doesNotThrow(function () {
      archive.directory(fixtureDir, "dest", function () {
        throw boom;
      });
    });
    await wait(settleMs);

    assert.lengthOf(archive.errors, 1);
    assert.strictEqual(archive.errors[0], boom);
    assert.lengthOf(archive.appended, 0);
  });

  it("leaves the globber paused after the data function throws", async function () {
    const archive = createArchive(true);
    let calls = 0;
    let ended = false;
    archive.globEnded.then(function () {
      ended = true;
    });
    archive.directory(fixtureDir, "dest", function () {
      calls++;
      throw new Error("boom");
    });
    await wait(settleMs * 2);

    assert.strictEqual(calls, 1);
    assert.isFalse(ended);
    assert.strictEqual(archive._pending, 1);
  });

  it("passes a null return value from the data function to _append", async function () {
    const archive = createArchive(false);
    archive.directory(fixtureDir, "dest", function () {
      return null;
    });
    await wait(settleMs);

    assert.lengthOf(archive.errors, 0);
    assert.lengthOf(archive.appended, 1);
    assert.isNull(archive.appended[0].data);
  });

  it("appends the match's absolute path with the data function's return value", async function () {
    const archive = createArchive(true);
    const returned = [];
    archive.directory(fixtureDir, "dest", function (data) {
      const replacement = { name: "renamed-" + data.name, callback: data.callback };
      returned.push(replacement);
      return replacement;
    });
    await archive.globEnded;

    assert.lengthOf(archive.appended, fixtureFiles.length);
    archive.appended.forEach(function (entry, i) {
      assert.strictEqual(entry.data, returned[i]);
      const original = entry.data.name.replace(/^renamed-/, "");
      assert.include(fixtureFiles, original);
      assert.strictEqual(entry.filepath, resolve(fixtureDir, original));
    });
  });
});
