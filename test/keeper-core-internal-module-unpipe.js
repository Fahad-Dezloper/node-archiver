import { PassThrough } from "readable-stream";
import { assert } from "chai";
import { Archiver } from "../index.js";

function fakeModule() {
  var calls = [];
  return {
    calls: calls,
    unpipe: function (dest) {
      calls.push(dest);
    },
  };
}

describe("core: _moduleUnpipe", function () {
  it("calls this._module.unpipe with the archiver instance", function () {
    var archive = new Archiver();
    var mod = fakeModule();
    archive._module = mod;
    archive._state.modulePiped = true;

    archive._moduleUnpipe();

    assert.lengthOf(mod.calls, 1);
    assert.strictEqual(mod.calls[0], archive);
  });

  it("stops a real piped module from writing into the archiver", function (done) {
    var archive = new Archiver();
    var mod = new PassThrough();
    archive._module = mod;
    archive._modulePipe();

    var received = [];
    archive.on("data", function (chunk) {
      received.push(chunk);
    });

    archive._moduleUnpipe();
    mod.write("after unpipe");

    setImmediate(function () {
      assert.lengthOf(received, 0);
      done();
    });
  });

  it("sets this._state.modulePiped to false", function () {
    var archive = new Archiver();
    archive._module = fakeModule();
    archive._state.modulePiped = true;

    archive._moduleUnpipe();

    assert.isFalse(archive._state.modulePiped);
  });

  it("unpipes and clears the flag even when the module was never piped, and on repeated calls", function () {
    var archive = new Archiver();
    var mod = fakeModule();
    archive._module = mod;
    assert.isFalse(archive._state.modulePiped);

    archive._moduleUnpipe();
    archive._moduleUnpipe();

    assert.lengthOf(mod.calls, 2);
    assert.strictEqual(mod.calls[0], archive);
    assert.strictEqual(mod.calls[1], archive);
    assert.isFalse(archive._state.modulePiped);
  });

  it("throws a TypeError when no module is set and leaves modulePiped unchanged", function () {
    var archive = new Archiver();
    assert.strictEqual(archive._module, false);
    archive._state.modulePiped = true;

    assert.throws(function () {
      archive._moduleUnpipe();
    }, TypeError);

    assert.isTrue(archive._state.modulePiped);
  });
});
