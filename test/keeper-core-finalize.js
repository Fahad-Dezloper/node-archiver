import { PassThrough } from "readable-stream";
import { assert } from "chai";
import { Archiver, JsonArchive } from "../index.js";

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

// An archive whose module only ends or errors when the test says so.
class ControlledArchive extends Archiver {
  constructor(options) {
    super(options);
    this._format = "controlled";
    this._module = new PassThrough();
    this._module.finalize = function () {};
    this._modulePipe();
  }
}

describe("keeper: Archiver#finalize", function () {
  it("emits FINALIZING and rejects when finalize() is called a second time", async function () {
    var archive = new JsonArchive();
    var emitted = [];
    archive.on("error", function (err) {
      emitted.push(err);
    });
    archive.resume();

    var first = archive.finalize();
    var second = archive.finalize();

    var secondState = await settleState(second);
    assert.equal(secondState.status, "rejected");
    assert.equal(secondState.reason.code, "FINALIZING");
    assert.lengthOf(emitted, 1);
    assert.equal(emitted[0].code, "FINALIZING");
    assert.strictEqual(emitted[0], secondState.reason);

    await first;
  });

  it("emits ABORTED and rejects when finalize() is called after abort()", async function () {
    var archive = new JsonArchive();
    var emitted = [];
    archive.on("error", function (err) {
      emitted.push(err);
    });
    archive.resume();

    archive.abort();
    var state = await settleState(archive.finalize());

    assert.equal(state.status, "rejected");
    assert.equal(state.reason.code, "ABORTED");
    assert.lengthOf(emitted, 1);
    assert.equal(emitted[0].code, "ABORTED");
    assert.strictEqual(emitted[0], state.reason);
  });

  it("resolves the finalize() promise only when the archive module emits end", async function () {
    var archive = new ControlledArchive();
    archive.resume();

    var promise = archive.finalize();
    var before = await settleState(promise);
    assert.equal(before.status, "pending");

    archive._module.emit("end");
    var after = await settleState(promise);
    assert.equal(after.status, "resolved");
    assert.isUndefined(after.value);
  });

  it("rejects the finalize() promise with the archive module's error", async function () {
    var archive = new ControlledArchive();
    // The module error also bubbles to the archive; listen so it is not thrown.
    archive.on("error", function () {});
    archive.resume();

    var promise = archive.finalize();
    var moduleError = new Error("module failed");
    archive._module.emit("error", moduleError);
    archive._module.emit("end");

    var state = await settleState(promise);
    assert.equal(state.status, "rejected");
    assert.strictEqual(state.reason, moduleError);
  });
});
