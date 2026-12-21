import { assert } from "chai";
import Archiver from "../lib/core.js";

describe("keeper: Archiver constructor", function () {
  it("defaults highWaterMark to 1024 * 1024", function () {
    var archive = new Archiver({});
    assert.strictEqual(archive.options.highWaterMark, 1024 * 1024);
  });

  it("defaults statConcurrency to 4 and uses it for the stat queue", function () {
    var archive = new Archiver({});
    assert.strictEqual(archive.options.statConcurrency, 4);
    assert.strictEqual(archive._statQueue.concurrency, 4);
  });

  it("lets caller options override highWaterMark and statConcurrency", function () {
    var archive = new Archiver({ highWaterMark: 16, statConcurrency: 2 });
    assert.strictEqual(archive.options.highWaterMark, 16);
    assert.strictEqual(archive.options.statConcurrency, 2);
    assert.strictEqual(archive._statQueue.concurrency, 2);
  });

  it("stores a merged copy of the options without mutating the caller object", function () {
    var callerOptions = { foo: "bar" };
    var archive = new Archiver(callerOptions);
    assert.notStrictEqual(archive.options, callerOptions);
    assert.strictEqual(archive.options.foo, "bar");
    assert.deepEqual(callerOptions, { foo: "bar" });
  });

  it("accepts a missing options argument and applies the defaults", function () {
    var archive;
    assert.doesNotThrow(function () {
      archive = new Archiver();
    });
    assert.strictEqual(archive.options.highWaterMark, 1024 * 1024);
    assert.strictEqual(archive.options.statConcurrency, 4);
  });

  it("passes the merged highWaterMark to the parent stream", function () {
    var defaults = new Archiver();
    assert.strictEqual(defaults.writableHighWaterMark, 1024 * 1024);
    assert.strictEqual(defaults.readableHighWaterMark, 1024 * 1024);
    var custom = new Archiver({ highWaterMark: 32 });
    assert.strictEqual(custom.writableHighWaterMark, 32);
    assert.strictEqual(custom.readableHighWaterMark, 32);
  });

  it("creates the main queue with a concurrency of 1", function (done) {
    var running = 0;
    var maxRunning = 0;
    class Probe extends Archiver {
      _onQueueTask(task, callback) {
        running++;
        maxRunning = Math.max(maxRunning, running);
        setTimeout(function () {
          running--;
          callback();
        }, 5);
      }
      _onQueueDrain() {
        assert.strictEqual(maxRunning, 1);
        done();
      }
    }
    var archive = new Probe();
    assert.strictEqual(archive._queue.concurrency, 1);
    archive._queue.push([{}, {}, {}]);
  });

  it("registers _onQueueDrain as the drain handler of both queues", function (done) {
    var drains = [];
    class Probe extends Archiver {
      _onQueueTask(task, callback) {
        callback();
      }
      _onStatQueueTask(task, callback) {
        callback();
      }
      _onQueueDrain() {
        drains.push(this);
      }
    }
    var archive = new Probe();
    archive._queue.push({});
    setTimeout(function () {
      assert.strictEqual(drains.length, 1);
      archive._statQueue.push({});
      setTimeout(function () {
        assert.strictEqual(drains.length, 2);
        assert.strictEqual(drains[0], archive);
        assert.strictEqual(drains[1], archive);
        done();
      }, 20);
    }, 20);
  });

  it("starts _pending at 0", function () {
    var archive = new Archiver();
    assert.strictEqual(archive._pending, 0);
  });

  it("starts the pointer, entry and byte counters at 0", function () {
    var archive = new Archiver();
    assert.strictEqual(archive._pointer, 0);
    assert.strictEqual(archive._entriesCount, 0);
    assert.strictEqual(archive._entriesProcessedCount, 0);
    assert.strictEqual(archive._fsEntriesTotalBytes, 0);
    assert.strictEqual(archive._fsEntriesProcessedBytes, 0);
  });

  it("starts _format and _module as false", function () {
    var archive = new Archiver();
    assert.strictEqual(archive._format, false);
    assert.strictEqual(archive._module, false);
  });

  it("starts every _state flag as false", function () {
    var archive = new Archiver();
    assert.deepEqual(archive._state, {
      aborted: false,
      finalize: false,
      finalizing: false,
      finalized: false,
      modulePiped: false,
    });
  });

  it("starts _streams as an empty array", function () {
    var archive = new Archiver();
    assert.isArray(archive._streams);
    assert.lengthOf(archive._streams, 0);
  });
});
