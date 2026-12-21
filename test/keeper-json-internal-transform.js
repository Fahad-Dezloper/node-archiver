import { assert } from "chai";
import Json from "../lib/plugins/json.js";

function runTransform(chunk, encoding) {
  const json = new Json();
  let calledSync = false;
  let returned = false;
  const result = new Promise(function (resolve) {
    json._transform(chunk, encoding, function (err, data) {
      calledSync = !returned;
      resolve({ args: arguments, err: err, data: data });
    });
    returned = true;
  });
  return result.then(function (res) {
    res.calledSync = calledSync;
    return res;
  });
}

describe("keeper: Json._transform", function () {
  it("passes each chunk through unchanged", async function () {
    const chunk = Buffer.from([0x00, 0x7b, 0x22, 0xff, 0x0a]);
    const copy = Buffer.from(chunk);
    const res = await runTransform(chunk, "buffer");
    assert.strictEqual(res.data, chunk);
    assert.deepEqual(res.data, copy);
  });

  it("always calls back with null as the error", async function () {
    const chunks = [
      Buffer.alloc(0),
      Buffer.from("not json {"),
      "a string chunk",
    ];
    for (const chunk of chunks) {
      const res = await runTransform(chunk, "buffer");
      assert.strictEqual(res.err, null);
    }
  });

  it("ignores the encoding argument", async function () {
    const chunk = Buffer.from("héllo", "utf8");
    for (const encoding of ["utf8", "latin1", "hex", "base64"]) {
      const res = await runTransform(chunk, encoding);
      assert.strictEqual(res.data, chunk);
    }
  });

  it("calls the callback synchronously before returning", async function () {
    const res = await runTransform(Buffer.from("abc"), "buffer");
    assert.isTrue(res.calledSync);
  });
});
