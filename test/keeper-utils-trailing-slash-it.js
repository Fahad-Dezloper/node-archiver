import { assert } from "chai";
import { trailingSlashIt } from "../lib/utils.js";

describe("utils", function () {
  describe("trailingSlashIt", function () {
    it("appends a single slash when the string does not end with one", function () {
      assert.strictEqual(trailingSlashIt("foo"), "foo/");
      assert.strictEqual(trailingSlashIt("foo/bar"), "foo/bar/");
    });

    it("returns the string unchanged when it already ends with a slash", function () {
      assert.strictEqual(trailingSlashIt("foo/"), "foo/");
      assert.strictEqual(trailingSlashIt("/"), "/");
    });

    it("turns an empty string into a single slash", function () {
      assert.strictEqual(trailingSlashIt(""), "/");
    });

    it("does not collapse multiple trailing slashes", function () {
      assert.strictEqual(trailingSlashIt("foo//"), "foo//");
      assert.strictEqual(trailingSlashIt("foo///"), "foo///");
    });

    it("does not treat a trailing backslash as a slash and appends one after it", function () {
      assert.strictEqual(trailingSlashIt("foo\\"), "foo\\/");
    });

    it("throws a TypeError when given undefined or null", function () {
      assert.throws(function () {
        trailingSlashIt(undefined);
      }, TypeError);
      assert.throws(function () {
        trailingSlashIt(null);
      }, TypeError);
    });
  });
});
