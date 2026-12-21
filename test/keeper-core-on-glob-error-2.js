import { assert } from "chai";
import readdirGlob from "readdir-glob";
import { JsonArchive } from "../index.js";

const { ReaddirGlob } = readdirGlob;

describe("core onGlobError (current behaviour)", function () {
  var originalNext;
  var globbers;
  var globError;
  var onGlobber;

  beforeEach(function () {
    originalNext = ReaddirGlob.prototype._next;
    globbers = [];
    onGlobber = null;
    globError = new Error("fake glob failure");
    globError.code = "EFAKEGLOB";
    // Replace the directory walk with one that fails once, asynchronously,
    // so the archiver has attached its listeners before the error is emitted.
    ReaddirGlob.prototype._next = function () {
      var globber = this;
      globbers.push(globber);
      if (onGlobber) return onGlobber(globber);
      if (globber._keeperFailed) return;
      globber._keeperFailed = true;
      setImmediate(function () {
        globber.emit("error", globError);
      });
    };
  });

  afterEach(function () {
    ReaddirGlob.prototype._next = originalNext;
  });

  it("glob(): re-emits a glob error as an 'error' event with the error as the only argument", function (done) {
    var archive = new JsonArchive();
    archive.on("warning", function () {
      done(new Error("glob error must not be reported as a warning"));
    });
    archive.on("error", function () {
      assert.lengthOf(arguments, 1);
      assert.instanceOf(arguments[0], Error);
      done();
    });
    archive.glob("*", { cwd: "test/fixtures" });
  });

  it("directory(): re-emits a glob error as an 'error' event with the error as the only argument", function (done) {
    var archive = new JsonArchive();
    archive.on("warning", function () {
      done(new Error("glob error must not be reported as a warning"));
    });
    archive.on("error", function () {
      assert.lengthOf(arguments, 1);
      assert.instanceOf(arguments[0], Error);
      done();
    });
    archive.directory("test/fixtures/directory", "dir");
  });

  it("glob(): forwards the glob error object unchanged, without an archiver code, message or data", function (done) {
    var archive = new JsonArchive();
    archive.on("error", function (err) {
      assert.strictEqual(err, globError);
      assert.strictEqual(err.message, "fake glob failure");
      assert.strictEqual(err.code, "EFAKEGLOB");
      assert.notProperty(err, "data");
      done();
    });
    archive.glob("*", { cwd: "test/fixtures" });
  });

  it("glob(): attaches onGlobError to the glob stream bound to the archiver, so the call-site this is ignored", function (done) {
    var archive = new JsonArchive();
    onGlobber = function (globber) {
      var listeners = globber.listeners("error");
      assert.lengthOf(listeners, 1);
      assert.strictEqual(listeners[0].name, "bound onGlobError");

      var otherEmitted = false;
      var other = {
        emit: function () {
          otherEmitted = true;
        },
      };
      archive.on("error", function (err) {
        assert.strictEqual(err, globError);
        assert.isFalse(otherEmitted);
        done();
      });
      listeners[0].call(other, globError);
    };
    archive.glob("*", { cwd: "test/fixtures" });
  });
});
