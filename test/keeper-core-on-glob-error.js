import { assert } from "chai";
import { JsonArchive } from "../index.js";
import { ArchiverError } from "../lib/error.js";

// Pointing the glob walker at a regular file makes readdir fail with ENOTDIR
// at the top level, which readdir-glob reports through its "error" event.
var notADirectory = "test/fixtures/test.txt";
var waitMs = 1000;

function waitForGlobError(archive, done, onError) {
  var timer = setTimeout(function () {
    done(new Error("no error event was emitted on the archiver instance"));
  }, waitMs);
  archive.once("error", function () {
    clearTimeout(timer);
    var args = Array.prototype.slice.call(arguments);
    try {
      onError.apply(this, args);
      done();
    } catch (e) {
      done(e);
    }
  });
}

describe("core onGlobError", function () {
  describe("directory()", function () {
    it("emits an error event on the archiver with the glob error as the only argument", function (done) {
      var archive = new JsonArchive();
      waitForGlobError(archive, done, function () {
        assert.lengthOf(arguments, 1);
        assert.instanceOf(arguments[0], Error);
      });
      archive.directory(notADirectory);
    });

    it("forwards the glob error unwrapped, without an ArchiverError code", function (done) {
      var archive = new JsonArchive();
      waitForGlobError(archive, done, function (err) {
        assert.notInstanceOf(err, ArchiverError);
        assert.equal(err.code, "ENOTDIR");
        assert.equal(err.syscall, "scandir");
      });
      archive.directory(notADirectory);
    });

    it("does not abort the archive or change internal state when the glob errors", function (done) {
      var archive = new JsonArchive();
      waitForGlobError(archive, done, function () {
        assert.isFalse(archive._state.aborted);
        assert.isFalse(archive._state.finalize);
        assert.isFalse(archive._state.finalizing);
        assert.isFalse(archive._state.finalized);
        // directory() incremented _pending; onGlobError does not decrement it.
        assert.equal(archive._pending, 1);
      });
      archive.directory(notADirectory);
    });

    it("calls emit with this bound to the archiver instance", function (done) {
      var archive = new JsonArchive();
      var emitThis = [];
      var originalEmit = archive.emit;
      archive.emit = function (event) {
        if (event === "error") {
          emitThis.push(this);
        }
        return originalEmit.apply(this, arguments);
      };
      waitForGlobError(archive, done, function () {
        assert.lengthOf(emitThis, 1);
        assert.strictEqual(emitThis[0], archive);
      });
      archive.directory(notADirectory);
    });
  });

  describe("glob()", function () {
    it("emits an error event on the archiver when glob() walks a non-directory cwd", function (done) {
      var archive = new JsonArchive();
      waitForGlobError(archive, done, function () {
        assert.lengthOf(arguments, 1);
        assert.instanceOf(arguments[0], Error);
      });
      archive.glob("**", { cwd: notADirectory });
    });

    it("forwards the glob() error unwrapped, without an ArchiverError code", function (done) {
      var archive = new JsonArchive();
      waitForGlobError(archive, done, function (err) {
        assert.notInstanceOf(err, ArchiverError);
        assert.equal(err.code, "ENOTDIR");
      });
      archive.glob("**", { cwd: notADirectory });
    });
  });
});
