import { PassThrough } from "readable-stream";
import { assert } from "chai";
import { JsonArchive } from "../index.js";

describe("keeper: Archiver#pointer", function () {
  describe("returns-internal-pointer", function () {
    it("returns the _pointer value itself, without copying or converting it", function () {
      var archive = new JsonArchive();
      var marker = { not: "a number" };
      archive._pointer = marker;
      assert.strictEqual(archive.pointer(), marker);
      archive._pointer = "12";
      assert.typeOf(archive.pointer(), "string");
      assert.strictEqual(String(archive.pointer()), "12");
      archive._pointer = -5;
      assert.strictEqual(archive.pointer(), -5);
    });

    it("equals the number of bytes emitted once the archive has ended", function (done) {
      var archive = new JsonArchive();
      var sink = new PassThrough();
      var total = 0;
      sink.on("data", function (chunk) {
        total += chunk.length;
      });
      archive.on("error", done);
      archive.on("end", function () {
        try {
          assert.strictEqual(archive.pointer(), archive._pointer);
          assert.isAbove(total, 0);
          assert.strictEqual(archive.pointer(), total);
          done();
        } catch (err) {
          done(err);
        }
      });
      archive.pipe(sink);
      archive.append("hello pointer", { name: "a.txt" });
      archive.finalize();
    });
  });

  describe("no-side-effects", function () {
    it("repeated calls return the same value and change no archiver state", function () {
      var archive = new JsonArchive();
      archive._pointer = 42;
      var stateBefore = JSON.stringify(archive._state);
      var first = archive.pointer();
      var second = archive.pointer();
      var third = archive.pointer();
      assert.strictEqual(first, 42);
      assert.strictEqual(second, 42);
      assert.strictEqual(third, 42);
      assert.strictEqual(archive._pointer, 42);
      assert.strictEqual(JSON.stringify(archive._state), stateBefore);
    });
  });

  describe("callable-at-any-time", function () {
    it("returns 0 before any entries are added", function () {
      var archive = new JsonArchive();
      assert.strictEqual(archive.pointer(), 0);
    });

    it("returns _pointer during archiving and after finalize", function (done) {
      var archive = new JsonArchive();
      var sink = new PassThrough();
      sink.resume();
      var seenDuringEntry = [];
      archive.on("error", done);
      archive.on("entry", function () {
        seenDuringEntry.push(archive.pointer() === archive._pointer);
      });
      archive.on("end", function () {
        try {
          assert.deepEqual(seenDuringEntry, [true]);
          assert.strictEqual(archive.pointer(), archive._pointer);
          done();
        } catch (err) {
          done(err);
        }
      });
      archive.pipe(sink);
      archive.append("during", { name: "b.txt" });
      archive.finalize().then(function () {
        try {
          assert.strictEqual(archive.pointer(), archive._pointer);
        } catch (err) {
          done(err);
        }
      });
    });

    it("returns _pointer after the archiver emitted an error", function () {
      var archive = new JsonArchive();
      var errors = [];
      archive.on("error", function (err) {
        errors.push(err.code);
      });
      archive.append("data", { name: "" });
      assert.deepEqual(errors, ["ENTRYNAMEREQUIRED"]);
      assert.strictEqual(archive.pointer(), archive._pointer);
      assert.strictEqual(archive.pointer(), 0);
    });
  });
});
