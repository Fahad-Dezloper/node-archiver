import { assert } from "chai";
import { Archiver } from "../index.js";
import { ArchiverError } from "../lib/error.js";

function makeArchive(module) {
  var archive = new Archiver();
  archive._module = module;
  return archive;
}

describe("core: _moduleFinalize", function () {
  it("calls finalize() and not end() when the module has both", function () {
    var calls = [];
    var archive = makeArchive({
      finalize: function () {
        calls.push("finalize");
      },
      end: function () {
        calls.push("end");
      },
    });
    archive._moduleFinalize();
    assert.deepEqual(calls, ["finalize"]);
  });

  it("falls back to end() when the module has no finalize function", function () {
    var calls = [];
    var archive = makeArchive({
      end: function () {
        calls.push("end");
      },
    });
    archive._moduleFinalize();
    assert.deepEqual(calls, ["end"]);
  });

  it("emits an error event with code NOENDMETHOD instead of throwing when neither exists", function () {
    var errors = [];
    var archive = makeArchive({});
    archive.on("error", function (err) {
      errors.push(err);
    });
    assert.doesNotThrow(function () {
      archive._moduleFinalize();
    });
    assert.lengthOf(errors, 1);
    assert.instanceOf(errors[0], ArchiverError);
    assert.equal(errors[0].code, "NOENDMETHOD");
  });

  it("calls finalize() and end() with no arguments and ignores their return value", function () {
    var finalizeArgs = null;
    var endArgs = null;
    var withFinalize = makeArchive({
      finalize: function () {
        finalizeArgs = Array.prototype.slice.call(arguments);
        return "finalize-result";
      },
    });
    var withEnd = makeArchive({
      end: function () {
        endArgs = Array.prototype.slice.call(arguments);
        return "end-result";
      },
    });
    assert.isUndefined(withFinalize._moduleFinalize());
    assert.isUndefined(withEnd._moduleFinalize());
    assert.deepEqual(finalizeArgs, []);
    assert.deepEqual(endArgs, []);
  });

  it("skips non-function finalize and end properties and emits NOENDMETHOD", function () {
    var errors = [];
    var archive = makeArchive({ finalize: "finalize", end: 1 });
    archive.on("error", function (err) {
      errors.push(err);
    });
    assert.doesNotThrow(function () {
      archive._moduleFinalize();
    });
    assert.lengthOf(errors, 1);
    assert.equal(errors[0].code, "NOENDMETHOD");
  });
});
