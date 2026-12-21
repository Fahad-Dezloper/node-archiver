import { assert } from "chai";
import Json from "../lib/plugins/json.js";

function appendBuffer(json, name, content) {
  return new Promise(function (resolve, reject) {
    json.append(
      Buffer.from(content),
      { name: name, sourceType: "buffer", nested: { a: 1, b: [1, 2] } },
      function (err, data) {
        if (err) {
          reject(err);
          return;
        }
        resolve(data);
      },
    );
  });
}

async function setup() {
  var json = new Json();
  await appendBuffer(json, "b.txt", "second");
  await appendBuffer(json, "a.txt", "first");
  await appendBuffer(json, "c.txt", "");
  var calls = [];
  json.write = function () {
    calls.push(Array.prototype.slice.call(arguments));
    return true;
  };
  return { json: json, calls: calls };
}

describe("keeper: Json._writeStringified", function () {
  it("writes compact JSON with no indentation or line breaks", async function () {
    var { json, calls } = await setup();
    json._writeStringified();
    var chunk = calls[0][0];
    assert.isString(chunk);
    assert.notMatch(chunk, /\n\s/);
    assert.notInclude(chunk, '": ');
    assert.notInclude(chunk, ", ");
  });

  it("passes the whole file list to write in a single string chunk", async function () {
    var { json, calls } = await setup();
    json._writeStringified();
    assert.lengthOf(calls, 1);
    assert.lengthOf(calls[0], 1);
    assert.isString(calls[0][0]);
    assert.deepEqual(JSON.parse(calls[0][0]), JSON.parse(JSON.stringify(json.files)));
  });

  it("writes exactly JSON.stringify(this.files) as a bare array in append order", async function () {
    var { json, calls } = await setup();
    var expected = JSON.stringify(json.files);
    json._writeStringified();
    var chunk = calls[0][0];
    assert.strictEqual(chunk, expected);
    var parsed = JSON.parse(chunk);
    assert.isArray(parsed);
    assert.deepEqual(
      parsed.map(function (f) {
        return f.name;
      }),
      ["b.txt", "a.txt", "c.txt"],
    );
    assert.deepEqual(parsed[0].nested, { a: 1, b: [1, 2] });
    assert.strictEqual(parsed[2].size, 0);
  });

  it("adds no trailing newline or terminator after the JSON string", async function () {
    var { json, calls } = await setup();
    json._writeStringified();
    var chunk = calls[0][0];
    assert.strictEqual(chunk.charAt(chunk.length - 1), "]");
    assert.notMatch(chunk, /\s$/);
  });
});
