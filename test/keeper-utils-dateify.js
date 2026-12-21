import { assert } from "chai";
import { dateify } from "../lib/utils.js";

function assertIsNow(result, before, after) {
  assert.instanceOf(result, Date);
  assert.isAtLeast(result.getTime(), before);
  assert.isAtMost(result.getTime(), after);
}

describe("keeper: utils.dateify", function () {
  it("returns the current time for falsy input", function () {
    [undefined, null, "", 0, false].forEach(function (value) {
      const before = Date.now();
      const result = dateify(value);
      const after = Date.now();
      assertIsNow(result, before, after);
    });
  });

  it("returns the same Date instance it was given", function () {
    const input = new Date(Date.UTC(2013, 0, 3, 14, 26, 38));
    const result = dateify(input);
    assert.strictEqual(result, input);
  });

  it("parses a non-empty string with the Date constructor", function () {
    const input = "2013-01-03T14:26:38Z";
    const result = dateify(input);
    assert.instanceOf(result, Date);
    assert.strictEqual(result.getTime(), Date.UTC(2013, 0, 3, 14, 26, 38));
    assert.strictEqual(result.getTime(), new Date(input).getTime());
  });

  it("returns an Invalid Date for an unparseable string", function () {
    let result;
    assert.doesNotThrow(function () {
      result = dateify("not a date");
    });
    assert.instanceOf(result, Date);
    assert.isNaN(result.getTime());
  });

  it("ignores a numeric timestamp and returns the current time", function () {
    const timestamp = Date.UTC(2013, 0, 3, 14, 26, 38);
    const before = Date.now();
    const result = dateify(timestamp);
    const after = Date.now();
    assert.notStrictEqual(result.getTime(), timestamp);
    assertIsNow(result, before, after);
  });

  it("returns the current time for other truthy non-Date, non-string values", function () {
    [{}, [], true, { date: "2013-01-03" }].forEach(function (value) {
      const before = Date.now();
      const result = dateify(value);
      const after = Date.now();
      assertIsNow(result, before, after);
    });
  });
});
