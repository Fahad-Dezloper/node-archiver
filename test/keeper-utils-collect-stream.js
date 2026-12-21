import { EventEmitter } from "events";
import { assert } from "chai";
import { collectStream } from "../lib/utils.js";

describe("utils", function () {
  describe("#collectStream", function () {
    it("concatenates Buffer chunks in arrival order", function () {
      var source = new EventEmitter();
      var calls = [];
      collectStream(source, function () {
        calls.push(Array.prototype.slice.call(arguments));
      });
      source.emit("data", Buffer.from("ab"));
      source.emit("data", Buffer.from("cde"));
      source.emit("data", Buffer.from("f"));
      source.emit("end");
      assert.lengthOf(calls, 1);
      assert.isNull(calls[0][0]);
      assert.isTrue(Buffer.isBuffer(calls[0][1]));
      assert.equal(calls[0][1].toString(), "abcdef");
    });

    it("yields an empty Buffer when the source ends without data", function () {
      var source = new EventEmitter();
      var calls = [];
      collectStream(source, function () {
        calls.push(Array.prototype.slice.call(arguments));
      });
      source.emit("end");
      assert.lengthOf(calls, 1);
      assert.isNull(calls[0][0]);
      assert.isTrue(Buffer.isBuffer(calls[0][1]));
      assert.equal(calls[0][1].length, 0);
    });

    it("passes the source error unchanged as the only callback argument", function () {
      var source = new EventEmitter();
      var err = new Error("boom");
      var calls = [];
      collectStream(source, function () {
        calls.push(Array.prototype.slice.call(arguments));
      });
      source.emit("error", err);
      assert.lengthOf(calls, 1);
      assert.lengthOf(calls[0], 1);
      assert.strictEqual(calls[0][0], err);
    });

    it("calls the callback again for error then end, and for each error", function () {
      var source = new EventEmitter();
      var count = 0;
      collectStream(source, function () {
        count++;
      });
      source.emit("error", new Error("first"));
      source.emit("end");
      assert.equal(count, 2);

      var source2 = new EventEmitter();
      var count2 = 0;
      collectStream(source2, function () {
        count2++;
      });
      source2.emit("error", new Error("one"));
      source2.emit("error", new Error("two"));
      assert.equal(count2, 2);
    });

    it("throws a TypeError at end when chunks are strings", function () {
      var source = new EventEmitter();
      var called = false;
      collectStream(source, function () {
        called = true;
      });
      source.emit("data", "abc");
      assert.throws(function () {
        source.emit("end");
      }, TypeError);
      assert.isFalse(called);
    });

    it("keeps every chunk with no size limit", function () {
      var source = new EventEmitter();
      var result;
      collectStream(source, function (err, buf) {
        result = buf;
      });
      var chunk = Buffer.alloc(1024, 0x61);
      var n = 64;
      for (var i = 0; i < n; i++) {
        source.emit("data", chunk);
      }
      source.emit("end");
      assert.equal(result.length, chunk.length * n);
      assert.isTrue(result.equals(Buffer.alloc(chunk.length * n, 0x61)));
    });
  });
});
