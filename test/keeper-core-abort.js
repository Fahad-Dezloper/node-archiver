import { assert } from "chai";
import { JsonArchive } from "../index.js";

function stubAbort(archive) {
  var calls = { count: 0 };
  archive._abort = function () {
    calls.count++;
  };
  return calls;
}

describe("keeper: Archiver#abort", function () {
  it("does not call _abort again when already aborted and returns the instance", function () {
    var archive = new JsonArchive();
    archive._state.aborted = true;
    var calls = stubAbort(archive);
    var result = archive.abort();
    assert.strictEqual(calls.count, 0);
    assert.strictEqual(result, archive);
  });

  it("does nothing after finalize and returns the instance", async function () {
    var archive = new JsonArchive();
    archive.resume();
    await archive.finalize();
    assert.propertyVal(archive._state, "finalized", true);
    var calls = stubAbort(archive);
    var result = archive.abort();
    assert.strictEqual(calls.count, 0);
    assert.strictEqual(result, archive);
    assert.propertyVal(archive._state, "aborted", false);
  });

  it("calls _abort once when neither aborted nor finalized", function () {
    var archive = new JsonArchive();
    var calls = stubAbort(archive);
    archive.abort();
    assert.strictEqual(calls.count, 1);
  });

  it("returns the instance on the no-op paths and the abort path", function () {
    var aborting = new JsonArchive();
    stubAbort(aborting);
    assert.strictEqual(aborting.abort(), aborting);

    var aborted = new JsonArchive();
    stubAbort(aborted);
    aborted._state.aborted = true;
    assert.strictEqual(aborted.abort(), aborted);

    var finalized = new JsonArchive();
    stubAbort(finalized);
    finalized._state.finalized = true;
    assert.strictEqual(finalized.abort(), finalized);
  });
});
