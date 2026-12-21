import { assert } from "chai";
import { JsonArchive } from "../index.js";

function createArchive() {
  var archive = new JsonArchive();
  var appended = [];
  var errors = [];
  archive._append = function (filepath, data) {
    appended.push({ filepath: filepath, data: data });
  };
  archive.on("error", function (err) {
    errors.push(err);
  });
  return { archive: archive, appended: appended, errors: errors };
}

describe("keeper: Archiver#file", function () {
  it("emits QUEUECLOSED and appends nothing after finalize", function () {
    var t = createArchive();
    t.archive._state.finalize = true;
    var result = t.archive.file("test/fixtures/test.txt", { name: "a.txt" });
    assert.strictEqual(result, t.archive);
    assert.lengthOf(t.appended, 0);
    assert.lengthOf(t.errors, 1);
    assert.strictEqual(t.errors[0].code, "QUEUECLOSED");
  });

  it("emits QUEUECLOSED and appends nothing after abort", function () {
    var t = createArchive();
    t.archive._state.aborted = true;
    var result = t.archive.file("test/fixtures/test.txt", { name: "a.txt" });
    assert.strictEqual(result, t.archive);
    assert.lengthOf(t.appended, 0);
    assert.lengthOf(t.errors, 1);
    assert.strictEqual(t.errors[0].code, "QUEUECLOSED");
  });

  it("checks the closed queue before validating filepath", function () {
    var t = createArchive();
    t.archive._state.finalize = true;
    t.archive._state.aborted = true;
    t.archive.file("", { name: "a.txt" });
    t.archive.file(undefined, { name: "a.txt" });
    assert.lengthOf(t.appended, 0);
    assert.lengthOf(t.errors, 2);
    assert.strictEqual(t.errors[0].code, "QUEUECLOSED");
    assert.strictEqual(t.errors[1].code, "QUEUECLOSED");
  });

  it("emits FILEFILEPATHREQUIRED for a missing, empty or non-string filepath", function () {
    var t = createArchive();
    var inputs = [undefined, null, "", 123, {}, ["a"]];
    inputs.forEach(function (input) {
      var result = t.archive.file(input, { name: "a.txt" });
      assert.strictEqual(result, t.archive);
    });
    assert.lengthOf(t.appended, 0);
    assert.lengthOf(t.errors, inputs.length);
    t.errors.forEach(function (err) {
      assert.strictEqual(err.code, "FILEFILEPATHREQUIRED");
    });
  });

  it("reports invalid calls through the error event without throwing", function () {
    var t = createArchive();
    var result;
    assert.doesNotThrow(function () {
      result = t.archive.file("", { name: "a.txt" });
    });
    assert.strictEqual(result, t.archive);
    assert.lengthOf(t.errors, 1);

    t.archive._state.finalize = true;
    assert.doesNotThrow(function () {
      result = t.archive.file("test/fixtures/test.txt", { name: "a.txt" });
    });
    assert.strictEqual(result, t.archive);
    assert.lengthOf(t.errors, 2);
  });

  it("passes filepath and data unchanged to _append and returns this", function () {
    var t = createArchive();
    var data = { name: "a.txt" };
    var notAnObject = "not an object";
    var result = t.archive
      .file("test/fixtures/test.txt", data)
      .file("test/fixtures/empty.txt", notAnObject)
      .file("test/fixtures/test.txt");
    assert.strictEqual(result, t.archive);
    assert.lengthOf(t.errors, 0);
    assert.lengthOf(t.appended, 3);
    assert.strictEqual(t.appended[0].filepath, "test/fixtures/test.txt");
    assert.strictEqual(t.appended[0].data, data);
    assert.strictEqual(t.appended[1].filepath, "test/fixtures/empty.txt");
    assert.strictEqual(t.appended[1].data, notAnObject);
    assert.strictEqual(t.appended[2].filepath, "test/fixtures/test.txt");
    assert.isUndefined(t.appended[2].data);
  });
});
