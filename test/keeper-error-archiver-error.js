import { assert } from "chai";
import { ArchiverError } from "../lib/error.js";

describe("ArchiverError", function () {
  it("uses the ERROR_CODES entry as the message for a known code", function () {
    var err = new ArchiverError("ABORTED");
    assert.equal(err.message, "archive was aborted");
    assert.notEqual(err.message, "ABORTED");
  });

  it("falls back to the code itself as the message for an unknown code", function () {
    var err = new ArchiverError("SOMETHING_UNKNOWN");
    assert.equal(err.message, "SOMETHING_UNKNOWN");
  });

  it("stores the code unchanged on its own code property", function () {
    var known = new ArchiverError("ABORTED");
    var unknown = new ArchiverError("not a key");
    assert.isTrue(Object.prototype.hasOwnProperty.call(known, "code"));
    assert.strictEqual(known.code, "ABORTED");
    assert.strictEqual(unknown.code, "not a key");
  });

  it("stores data unchanged and leaves it undefined when not passed", function () {
    var data = { path: "a.txt" };
    var err = new ArchiverError("ABORTED", data);
    assert.isTrue(Object.prototype.hasOwnProperty.call(err, "data"));
    assert.strictEqual(err.data, data);
    assert.isUndefined(new ArchiverError("ABORTED").data);
  });

  it("does not set an own name property and inherits name from Error", function () {
    var err = new ArchiverError("ABORTED");
    assert.isFalse(Object.prototype.hasOwnProperty.call(err, "name"));
    assert.equal(err.name, "Error");
    assert.instanceOf(err, Error);
  });

  it("omits the constructor frame from the stack trace", function () {
    function keeperCallerFrame() {
      return new ArchiverError("ABORTED");
    }
    var err = keeperCallerFrame();
    assert.isString(err.stack);
    assert.notInclude(err.stack, "new ArchiverError");
    assert.include(err.stack, "keeperCallerFrame");
  });
});
