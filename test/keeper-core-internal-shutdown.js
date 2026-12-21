import { assert } from "chai";
import { Archiver } from "../index.js";

function makeArchiver(calls) {
  var archive = new Archiver();
  archive._module = {
    unpipe: function (dest) {
      calls.push(["unpipe", dest]);
    },
  };
  archive._state.modulePiped = true;
  return archive;
}

describe("keeper: Archiver._shutdown", function () {
  it("unpipes the module before ending the archiver", function () {
    var calls = [];
    var archive = makeArchiver(calls);
    var realEnd = archive.end;
    archive.end = function () {
      calls.push(["end", archive._state.modulePiped]);
      return realEnd.apply(this, arguments);
    };

    archive._shutdown();

    assert.deepEqual(
      calls.map(function (c) {
        return c[0];
      }),
      ["unpipe", "end"],
    );
    assert.strictEqual(calls[0][1], archive);
    assert.strictEqual(calls[1][1], false);
  });

  it("ends the writable side of the archiver stream", function () {
    var archive = makeArchiver([]);
    assert.isFalse(archive.writableEnded);

    archive._shutdown();

    assert.isTrue(archive.writableEnded);
  });

  it("returns undefined and leaves the abort and finalize flags alone", function () {
    var archive = makeArchiver([]);
    var before = {
      aborted: archive._state.aborted,
      finalize: archive._state.finalize,
      finalizing: archive._state.finalizing,
      finalized: archive._state.finalized,
    };

    var result = archive._shutdown();

    assert.isUndefined(result);
    assert.deepEqual(
      {
        aborted: archive._state.aborted,
        finalize: archive._state.finalize,
        finalizing: archive._state.finalizing,
        finalized: archive._state.finalized,
      },
      before,
    );
  });
});
