import { assert } from "chai";
import { Archiver } from "../index.js";

// Runs Archiver#_onQueueTask with _moduleAppend stubbed so that the
// fullCallback it builds is called synchronously, as a module would
// call it once the entry has been processed.
function runTask(data, queueCallback) {
  var archive = new Archiver();
  archive._moduleAppend = function (source, entryData, callback) {
    callback();
  };
  archive._onQueueTask({ source: null, data: data }, queueCallback);
  return archive;
}

describe("core fullCallback", function () {
  it("calls the task's data callback once with no arguments", function () {
    var calls = [];
    runTask(
      {
        callback: function () {
          calls.push(arguments.length);
        },
      },
      function () {},
    );
    assert.deepEqual(calls, [0]);
  });

  it("calls the data callback before the queue callback", function () {
    var order = [];
    runTask(
      {
        callback: function () {
          order.push("entry");
        },
      },
      function () {
        order.push("queue");
      },
    );
    assert.deepEqual(order, ["entry", "queue"]);
  });

  it("always calls the queue callback once with no arguments", function () {
    var withEntry = [];
    var withoutEntry = [];
    runTask({ callback: function () {} }, function () {
      withEntry.push(arguments.length);
    });
    runTask({}, function () {
      withoutEntry.push(arguments.length);
    });
    assert.deepEqual(withEntry, [0]);
    assert.deepEqual(withoutEntry, [0]);
  });

  it("throws a TypeError for a truthy non-function data callback and skips the queue callback", function () {
    var queueCalls = 0;
    assert.throws(function () {
      runTask({ callback: "not a function" }, function () {
        queueCalls++;
      });
    }, TypeError);
    assert.equal(queueCalls, 0);
  });

  it("lets an error thrown by the data callback propagate and skips the queue callback", function () {
    var queueCalls = 0;
    var boom = new Error("boom");
    assert.throws(
      function () {
        runTask(
          {
            callback: function () {
              throw boom;
            },
          },
          function () {
            queueCalls++;
          },
        );
      },
      Error,
      "boom",
    );
    assert.equal(queueCalls, 0);
  });
});
