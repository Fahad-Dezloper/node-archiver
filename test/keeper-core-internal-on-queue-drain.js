import { assert } from "chai";
import { Archiver } from "../index.js";

function makeArchive() {
  var archive = new Archiver();
  archive._finalizeCalls = 0;
  archive._finalize = function () {
    archive._finalizeCalls++;
  };
  archive._state.finalize = true;
  archive._pending = 0;
  return archive;
}

describe("core internal _onQueueDrain", function () {
  it("does nothing when state is finalizing, finalized or aborted", function () {
    ["finalizing", "finalized", "aborted"].forEach(function (flag) {
      var archive = makeArchive();
      assert.isTrue(archive._queue.idle());
      assert.isTrue(archive._statQueue.idle());
      archive._state[flag] = true;
      archive._onQueueDrain();
      assert.equal(archive._finalizeCalls, 0, flag);
    });
  });

  it("calls _finalize once when finalize was requested, nothing is pending and both queues are idle", function () {
    var archive = makeArchive();
    archive._onQueueDrain();
    assert.equal(archive._finalizeCalls, 1);
  });

  it("does not call _finalize while _pending is above 0", function () {
    var archive = makeArchive();
    archive._pending = 1;
    archive._onQueueDrain();
    assert.equal(archive._finalizeCalls, 0);
  });

  it("does not call _finalize while _statQueue is not idle", function () {
    var archive = makeArchive();
    archive._statQueue.idle = function () {
      return false;
    };
    assert.isTrue(archive._queue.idle());
    archive._onQueueDrain();
    assert.equal(archive._finalizeCalls, 0);
  });

  it("does not call _finalize when finalize was not requested", function () {
    var archive = makeArchive();
    archive._state.finalize = false;
    archive._onQueueDrain();
    assert.equal(archive._finalizeCalls, 0);
  });
});
