import { PassThrough } from "readable-stream";
import { assert } from "chai";
import { Archiver } from "../index.js";

function createArchiverWithModule() {
  var archive = new Archiver();
  archive._module = new PassThrough();
  return archive;
}

describe("core: _modulePipe", function () {
  it("re-emits module errors on the archiver instance", function () {
    var archive = createArchiverWithModule();
    var received = [];
    var receivedThis = [];
    archive._modulePipe();
    archive.on("error", function (err) {
      received.push(err);
      receivedThis.push(this);
    });
    var err = new Error("module failure");
    archive._module.emit("error", err);
    assert.lengthOf(received, 1);
    assert.strictEqual(received[0], err);
    assert.strictEqual(receivedThis[0], archive);
  });

  it("pipes the module output into the archiver output", function (done) {
    var archive = createArchiverWithModule();
    var chunks = [];
    archive._modulePipe();
    archive.on("data", function (chunk) {
      chunks.push(chunk);
    });
    archive.on("end", function () {
      assert.equal(Buffer.concat(chunks).toString(), "module data");
      done();
    });
    archive._module.end(Buffer.from("module data"));
  });

  it("sets _state.modulePiped to true", function () {
    var archive = createArchiverWithModule();
    assert.isFalse(archive._state.modulePiped);
    archive._modulePipe();
    assert.isTrue(archive._state.modulePiped);
  });

  it("attaches another error listener when called a second time", function () {
    var archive = createArchiverWithModule();
    var before = archive._module.listenerCount("error");
    archive._modulePipe();
    var afterFirst = archive._module.listenerCount("error");
    archive._modulePipe();
    var afterSecond = archive._module.listenerCount("error");
    assert.equal(afterFirst, before + 1);
    assert.equal(afterSecond, before + 2);
  });
});
