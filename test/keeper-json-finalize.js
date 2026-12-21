import { assert } from "chai";
import Json from "../lib/plugins/json.js";

describe("keeper: Json.finalize", function () {
  it("writes the stringified files before ending the stream", function (done) {
    var json = new Json();
    var calls = [];
    var chunks = [];
    var origWrite = json.write.bind(json);
    var origEnd = json.end.bind(json);
    json.write = function (...args) {
      calls.push("write");
      return origWrite(...args);
    };
    json.end = function (...args) {
      calls.push("end");
      return origEnd(...args);
    };
    json.on("error", function () {});
    json.on("data", function (chunk) {
      chunks.push(chunk);
    });
    json.on("end", function () {
      assert.deepEqual(calls, ["write", "end"]);
      assert.equal(Buffer.concat(chunks).toString(), JSON.stringify(json.files));
      done();
    });

    json.append(Buffer.from("abc"), { name: "a.txt", sourceType: "buffer" }, function (err) {
      if (err) return done(err);
      json.finalize();
    });
  });

  it("ends the stream so later writes fail as writes after end", function (done) {
    var json = new Json();
    json.on("error", function () {});
    json.resume();
    json.finalize();
    assert.isTrue(json.writableEnded);
    json.write("more", function (err) {
      assert.instanceOf(err, Error);
      assert.equal(err.code, "ERR_STREAM_WRITE_AFTER_END");
      done();
    });
  });

  it("returns undefined synchronously, not a promise", function () {
    var json = new Json();
    json.on("error", function () {});
    json.resume();
    var result = json.finalize();
    assert.isUndefined(result);
  });
});
