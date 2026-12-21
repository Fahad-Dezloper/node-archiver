import { assert } from "chai";
import readdirGlob from "readdir-glob";
import { JsonArchive } from "../index.js";

const { ReaddirGlob } = readdirGlob;

// A pattern that matches nothing, so the glob walk ends without adding entries.
const NO_MATCH_PATTERN = "keeper-no-such-file-*.none";
const NO_MATCH_OPTIONS = { cwd: "test/fixtures" };

describe("core onGlobEnd", function () {
  var hadOwnOn;
  var originalOwnOn;
  var captured;

  beforeEach(function () {
    captured = [];
    hadOwnOn = Object.prototype.hasOwnProperty.call(ReaddirGlob.prototype, "on");
    originalOwnOn = ReaddirGlob.prototype.on;
    var inheritedOn = originalOwnOn;
    // Record the globber and the "end" listener that Archiver#glob registers.
    ReaddirGlob.prototype.on = function (event, listener) {
      if (event === "end") {
        captured.push({ globber: this, onEnd: listener });
      }
      return inheritedOn.call(this, event, listener);
    };
  });

  afterEach(function () {
    if (hadOwnOn) {
      ReaddirGlob.prototype.on = originalOwnOn;
    } else {
      delete ReaddirGlob.prototype.on;
    }
  });

  function startGlob(archive) {
    archive.glob(NO_MATCH_PATTERN, NO_MATCH_OPTIONS);
    assert.lengthOf(captured, 1);
    return captured[0];
  }

  it("decrements _pending by one when the glob walk ends", function (done) {
    var archive = new JsonArchive();
    var pendingBefore = archive._pending;
    var glob = startGlob(archive);
    assert.equal(archive._pending, pendingBefore + 1);
    // Registered after Archiver's own listener, so it runs after onGlobEnd.
    glob.globber.on("end", function () {
      assert.equal(archive._pending, pendingBefore);
      done();
    });
  });

  it("finalizes a pending finalize() as soon as the glob ends", function (done) {
    var archive = new JsonArchive();
    var glob = startGlob(archive);
    archive.finalize();
    assert.isTrue(archive._state.finalize);
    assert.isFalse(archive._state.finalized);
    glob.globber.on("end", function () {
      assert.equal(archive._pending, 0);
      assert.isTrue(archive._state.finalized);
      archive.resume();
      done();
    });
  });

  it("decrements _pending again on a repeated end event, going below zero", function (done) {
    var archive = new JsonArchive();
    var glob = startGlob(archive);
    glob.globber.on("end", function () {
      assert.equal(archive._pending, 0);
      glob.onEnd();
      assert.equal(archive._pending, -1);
      glob.onEnd();
      assert.equal(archive._pending, -2);
      done();
    });
  });
});
