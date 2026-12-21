import { assert } from "chai";
import { Archiver } from "../index.js";
import { ArchiverError } from "../lib/error.js";

describe("core _onModuleError", function () {
  it("re-emits the exact module error object without wrapping it", function () {
    var archive = new Archiver();
    var moduleError = new Error("module failure");
    moduleError.code = "MODULE_CODE";
    var received = [];

    archive.on("error", function (err) {
      received.push(err);
    });

    archive._onModuleError(moduleError);

    assert.lengthOf(received, 1);
    assert.strictEqual(received[0], moduleError);
    assert.notInstanceOf(received[0], ArchiverError);
    assert.equal(received[0].message, "module failure");
    assert.equal(received[0].code, "MODULE_CODE");
  });

  it("only emits error and does not abort, finalize or change state", function () {
    var archive = new Archiver();
    var calls = [];

    archive._abort = function () {
      calls.push("_abort");
    };
    archive._finalize = function () {
      calls.push("_finalize");
    };
    archive._shutdown = function () {
      calls.push("_shutdown");
    };
    archive._queue.kill = function () {
      calls.push("_queue.kill");
    };
    archive._statQueue.kill = function () {
      calls.push("_statQueue.kill");
    };
    archive.on("error", function () {});

    var stateBefore = Object.assign({}, archive._state);

    archive._onModuleError(new Error("module failure"));

    assert.deepEqual(calls, []);
    assert.deepEqual(archive._state, stateBefore);
    assert.isFalse(archive._state.aborted);
    assert.isFalse(archive._state.finalize);
    assert.isFalse(archive._state.finalized);
    assert.isFalse(archive.destroyed);
  });

  it("throws the received error when no error listener is attached", function () {
    var archive = new Archiver();
    var moduleError = new Error("module failure");

    assert.equal(archive.listenerCount("error"), 0);

    var thrown = null;
    try {
      archive._onModuleError(moduleError);
    } catch (err) {
      thrown = err;
    }

    assert.strictEqual(thrown, moduleError);
  });
});
