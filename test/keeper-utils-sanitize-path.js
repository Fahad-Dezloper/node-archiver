import { assert } from "chai";
import { sanitizePath } from "../lib/utils.js";

describe("utils sanitizePath (current behaviour)", function () {
  it("normalizes the input before stripping prefixes", function () {
    // Backslashes become slashes first, so the "/../" left after the drive
    // prefix is stripped; the trailing slash is kept by normalizePath(_, false).
    assert.equal(sanitizePath("C:\\..\\a\\b\\"), "a/b/");
    assert.equal(sanitizePath("a//b/"), "a/b/");
  });

  it("strips a leading drive prefix such as C:", function () {
    assert.equal(sanitizePath("C:/dir/file"), "dir/file");
  });

  it("strips any leading word-colon prefix, not only drive letters", function () {
    assert.equal(sanitizePath("notes:file.txt"), "file.txt");
  });

  it("strips only one leading colon prefix", function () {
    assert.equal(sanitizePath("C:D:/x"), "D:/x");
  });

  it("strips leading ../ and / segments", function () {
    assert.equal(sanitizePath("../../a/b"), "a/b");
    assert.equal(sanitizePath("/a/b"), "a/b");
    assert.equal(sanitizePath("/../a/b"), "a/b");
  });

  it("strips the colon prefix before the leading-slash step", function () {
    assert.equal(sanitizePath("C:/../a"), "a");
  });

  it("keeps a bare leading .. with no slash after it", function () {
    assert.equal(sanitizePath(".."), "..");
  });

  it("keeps ../ segments that are not at the start", function () {
    assert.equal(sanitizePath("a/../b"), "a/../b");
  });
});
