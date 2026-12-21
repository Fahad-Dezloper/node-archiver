import { PassThrough } from "readable-stream";
import { assert } from "chai";
import { Archiver } from "../index.js";

// Report whether a promise has settled after giving pending callbacks a turn.
function settleState(promise) {
  var state = { status: "pending" };
  promise.then(
    function (value) {
      state.status = "resolved";
      state.value = value;
    },
    function (err) {
      state.status = "rejected";
      state.reason = err;
    },
  );
  return new Promise(function (resolve) {
    setImmediate(function () {
      setImmediate(function () {
        resolve(state);
      });
    });
  });
}

// An archive with a stand-in format module that only ends or errors when the
// test says so. The module is not piped, so module errors do not bubble and
// the archive has no error listener unless a test adds one.
class ControlledArchive extends Archiver {
  constructor(options) {
    super(options);
    this._format = "controlled";
    this._module = new PassThrough();
    this._module.finalize = function () {};
  }
}

// Replace _finalize with a spy that records each call and the finalize flag.
function spyFinalize(archive) {
  var calls = [];
  archive._finalize = function () {
    calls.push({ finalizeFlag: this._state.finalize });
  };
  return calls;
}

describe("keeper: Archiver#finalize", function () {
  it("emits ABORTED and rejects with the same error after abort(), without setting the finalize state", async function () {
    var archive = new ControlledArchive();
    var emitted = [];
    archive.on("error", function (err) {
      emitted.push(err);
    });

    archive.abort();
    var state = await settleState(archive.finalize());

    assert.equal(state.status, "rejected");
    assert.equal(state.reason.code, "ABORTED");
    assert.lengthOf(emitted, 1);
    assert.equal(emitted[0].code, "ABORTED");
    assert.strictEqual(emitted[0], state.reason);
    assert.isFalse(archive._state.finalize);
  });

  it("emits FINALIZING and rejects with the same error when finalize() is called again", async function () {
    var archive = new ControlledArchive();
    var emitted = [];
    archive.on("error", function (err) {
      emitted.push(err);
    });

    archive.finalize();
    var state = await settleState(archive.finalize());

    assert.equal(state.status, "rejected");
    assert.equal(state.reason.code, "FINALIZING");
    assert.lengthOf(emitted, 1);
    assert.equal(emitted[0].code, "FINALIZING");
    assert.strictEqual(emitted[0], state.reason);
  });

  it("throws the FINALIZING error from the emitted 'error' event when no error listener is attached", function () {
    var archive = new ControlledArchive();
    archive.finalize();

    var thrown;
    try {
      archive.finalize();
    } catch (err) {
      thrown = err;
    }

    assert.isDefined(thrown);
    assert.equal(thrown.code, "FINALIZING");
  });

  it("sets the finalize flag before _finalize() is called", async function () {
    var archive = new ControlledArchive();
    var calls = spyFinalize(archive);

    archive.finalize();
    await settleState(Promise.resolve());

    assert.isTrue(archive._state.finalize);
    assert.lengthOf(calls, 1);
    assert.isTrue(calls[0].finalizeFlag);
  });

  it("calls _finalize() synchronously when nothing is pending and both queues are idle", function () {
    var archive = new ControlledArchive();
    var calls = spyFinalize(archive);

    var promise = archive.finalize();

    assert.lengthOf(calls, 1);
    assert.instanceOf(promise, Promise);
  });

  it("does not call _finalize() when entries are pending or a queue is busy", async function () {
    var pending = new ControlledArchive();
    pending._pending = 1;
    var busyQueue = new ControlledArchive();
    busyQueue._queue.idle = function () {
      return false;
    };
    var busyStatQueue = new ControlledArchive();
    busyStatQueue._statQueue.idle = function () {
      return false;
    };

    for (var archive of [pending, busyQueue, busyStatQueue]) {
      var calls = spyFinalize(archive);
      var promise = archive.finalize();
      await settleState(Promise.resolve());

      assert.lengthOf(calls, 0);
      assert.isTrue(archive._state.finalize);
      assert.instanceOf(promise, Promise);
    }
  });

  it("resolves the finalize() promise with no value when the format module emits end", async function () {
    var archive = new ControlledArchive();

    var promise = archive.finalize();
    var before = await settleState(promise);
    assert.equal(before.status, "pending");

    archive._module.emit("end");
    var after = await settleState(promise);
    assert.equal(after.status, "resolved");
    assert.isUndefined(after.value);
  });

  it("rejects the finalize() promise with the format module's error, and a later end does not resolve it", async function () {
    var archive = new ControlledArchive();

    var promise = archive.finalize();
    var moduleError = new Error("module failed");
    archive._module.emit("error", moduleError);
    archive._module.emit("end");

    var state = await settleState(promise);
    assert.equal(state.status, "rejected");
    assert.strictEqual(state.reason, moduleError);
  });

  it("never settles the finalize() promise when the module emits end synchronously during finalize", async function () {
    var archive = new ControlledArchive();
    var moduleEnded = false;
    archive._module.finalize = function () {
      moduleEnded = true;
      this.emit("end");
    };

    var state = await settleState(archive.finalize());

    assert.isTrue(moduleEnded);
    assert.equal(state.status, "pending");
  });
});
