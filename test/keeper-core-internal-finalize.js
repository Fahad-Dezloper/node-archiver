import { assert } from "chai";
import { Archiver } from "../index.js";

function createArchiver(moduleFinalize) {
  var archive = new Archiver();
  var calls = [];
  archive._moduleFinalize = function () {
    calls.push({
      args: Array.prototype.slice.call(arguments),
      finalizing: archive._state.finalizing,
      finalized: archive._state.finalized,
    });
    if (moduleFinalize) {
      moduleFinalize.call(archive);
    }
  };
  return { archive: archive, calls: calls };
}

describe("core internal _finalize", function () {
  it("returns without calling _moduleFinalize when aborted", function () {
    var t = createArchiver();
    t.archive._state.aborted = true;
    t.archive._finalize();
    assert.lengthOf(t.calls, 0);
    assert.isFalse(t.archive._state.finalizing);
    assert.isFalse(t.archive._state.finalized);
  });

  it("does not call _moduleFinalize again when already finalized", function () {
    var t = createArchiver();
    t.archive._finalize();
    assert.lengthOf(t.calls, 1);
    t.archive._finalize();
    assert.lengthOf(t.calls, 1);
    assert.isTrue(t.archive._state.finalized);
  });

  it("ignores a re-entrant call made while finalizing", function () {
    var t = createArchiver(function () {
      this._finalize();
    });
    t.archive._finalize();
    assert.lengthOf(t.calls, 1);
    assert.isTrue(t.archive._state.finalized);
  });

  it("calls _moduleFinalize once with no arguments while finalizing is true", function () {
    var t = createArchiver();
    t.archive._finalize();
    assert.lengthOf(t.calls, 1);
    assert.deepEqual(t.calls[0].args, []);
    assert.isTrue(t.calls[0].finalizing);
    assert.isFalse(t.calls[0].finalized);
  });

  it("marks finalized as soon as _moduleFinalize returns, without waiting for async work", function (done) {
    var t = createArchiver(function () {
      var archive = this;
      setImmediate(function () {
        assert.isFalse(archive._state.finalizing);
        assert.isTrue(archive._state.finalized);
        done();
      });
    });
    t.archive._finalize();
    assert.isFalse(t.archive._state.finalizing);
    assert.isTrue(t.archive._state.finalized);
  });

  it("stays stuck in finalizing when _moduleFinalize throws", function () {
    var error = new Error("module failed");
    var t = createArchiver(function () {
      throw error;
    });
    assert.throws(function () {
      t.archive._finalize();
    }, error);
    assert.isTrue(t.archive._state.finalizing);
    assert.isFalse(t.archive._state.finalized);
    t.archive._finalize();
    assert.lengthOf(t.calls, 1);
    assert.isTrue(t.archive._state.finalizing);
    assert.isFalse(t.archive._state.finalized);
  });
});
