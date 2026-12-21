import { assert } from "chai";
import { Archiver } from "../index.js";

function createReadyArchive() {
  var archive = new Archiver();
  archive.finalizeCalls = 0;
  archive._finalize = function () {
    archive.finalizeCalls++;
  };
  archive._state.finalize = true;
  archive._pending = 0;
  return archive;
}

describe("core: _maybeFinalize", function () {
  it("returns false and skips _finalize while finalizing", function () {
    var archive = createReadyArchive();
    archive._state.finalizing = true;

    assert.isFalse(archive._maybeFinalize());
    assert.equal(archive.finalizeCalls, 0);
  });

  it("returns false and skips _finalize once finalized", function () {
    var archive = createReadyArchive();
    archive._state.finalized = true;

    assert.isFalse(archive._maybeFinalize());
    assert.equal(archive.finalizeCalls, 0);
  });

  it("returns false and skips _finalize when aborted", function () {
    var archive = createReadyArchive();
    archive._state.aborted = true;

    assert.isTrue(archive._queue.idle());
    assert.isTrue(archive._statQueue.idle());
    assert.isFalse(archive._maybeFinalize());
    assert.equal(archive.finalizeCalls, 0);
  });

  it("returns false and skips _finalize when finalize was not requested", function () {
    var archive = createReadyArchive();
    archive._state.finalize = false;

    assert.isTrue(archive._queue.idle());
    assert.isTrue(archive._statQueue.idle());
    assert.isFalse(archive._maybeFinalize());
    assert.equal(archive.finalizeCalls, 0);
  });

  it("returns false and skips _finalize while entries are pending", function () {
    var archive = createReadyArchive();
    archive._pending = 1;

    assert.isTrue(archive._queue.idle());
    assert.isTrue(archive._statQueue.idle());
    assert.isFalse(archive._maybeFinalize());
    assert.equal(archive.finalizeCalls, 0);
  });

  it("returns false and skips _finalize while the main queue is busy", function () {
    var archive = createReadyArchive();
    archive._queue.idle = function () {
      return false;
    };

    assert.isFalse(archive._maybeFinalize());
    assert.equal(archive.finalizeCalls, 0);
  });

  it("returns false and skips _finalize while the stat queue is busy", function () {
    var archive = createReadyArchive();
    archive._statQueue.idle = function () {
      return false;
    };

    assert.isFalse(archive._maybeFinalize());
    assert.equal(archive.finalizeCalls, 0);
  });

  it("calls _finalize once and returns true when requested and idle", function () {
    var archive = createReadyArchive();

    assert.isTrue(archive._maybeFinalize());
    assert.equal(archive.finalizeCalls, 1);
  });
});
