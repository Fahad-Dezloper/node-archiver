import { assert } from "chai";
import Archiver from "../lib/core.js";

function makeTask(dataCallback) {
  const data = { name: "entry.txt" };
  if (dataCallback) {
    data.callback = dataCallback;
  }
  return { source: Buffer.from("content"), data: data };
}

function makeArchiver() {
  const archiver = new Archiver();
  archiver._appendCalls = [];
  archiver._moduleAppend = function (source, data, callback) {
    this._appendCalls.push({
      source: source,
      data: data,
      callback: callback,
      taskAtCall: this._task,
    });
  };
  return archiver;
}

describe("keeper: Archiver._onQueueTask", function () {
  describe("skips-append-when-finalizing-finalized-or-aborted", function () {
    ["finalizing", "finalized", "aborted"].forEach(function (flag) {
      it(
        "skips _moduleAppend and completes straight away when state is " +
          flag,
        function () {
          const archiver = makeArchiver();
          archiver._state[flag] = true;
          const order = [];
          const task = makeTask(function () {
            order.push("data");
          });
          archiver._onQueueTask(task, function () {
            order.push("queue");
          });
          assert.lengthOf(archiver._appendCalls, 0);
          assert.isUndefined(archiver._task);
          assert.deepEqual(order, ["data", "queue"]);
        },
      );
    });
  });

  describe("invokes-entry-data-callback-on-completion", function () {
    it("calls task.data.callback with no arguments when an appended entry completes", function () {
      const archiver = makeArchiver();
      const dataArgs = [];
      let queueCalls = 0;
      const task = makeTask(function () {
        dataArgs.push(Array.prototype.slice.call(arguments));
      });
      archiver._onQueueTask(task, function () {
        queueCalls++;
      });
      assert.lengthOf(dataArgs, 0);
      archiver._appendCalls[0].callback();
      assert.deepEqual(dataArgs, [[]]);
      assert.equal(queueCalls, 1);
    });

    it("calls task.data.callback with no arguments when the entry is skipped", function () {
      const archiver = makeArchiver();
      archiver._state.aborted = true;
      const dataArgs = [];
      const task = makeTask(function () {
        dataArgs.push(Array.prototype.slice.call(arguments));
      });
      archiver._onQueueTask(task, function () {});
      assert.deepEqual(dataArgs, [[]]);
    });

    it("calls only the queue callback when task.data.callback is not set", function () {
      const archiver = makeArchiver();
      let queueCalls = 0;
      archiver._onQueueTask(makeTask(), function () {
        queueCalls++;
      });
      archiver._appendCalls[0].callback();
      assert.equal(queueCalls, 1);
    });
  });

  describe("entry-callback-runs-before-queue-callback", function () {
    it("calls task.data.callback before the queue callback", function () {
      const archiver = makeArchiver();
      const order = [];
      const task = makeTask(function () {
        order.push("data");
      });
      archiver._onQueueTask(task, function () {
        order.push("queue");
      });
      archiver._appendCalls[0].callback();
      assert.deepEqual(order, ["data", "queue"]);
    });
  });

  describe("sets-current-task-before-append", function () {
    it("sets this._task to the task before calling _moduleAppend", function () {
      const archiver = makeArchiver();
      const task = makeTask();
      archiver._onQueueTask(task, function () {});
      assert.lengthOf(archiver._appendCalls, 1);
      assert.strictEqual(archiver._appendCalls[0].taskAtCall, task);
      assert.strictEqual(archiver._task, task);
    });
  });

  describe("delegates-to-module-append", function () {
    it("calls _moduleAppend with task.source and task.data and ignores completion arguments", function () {
      const archiver = makeArchiver();
      const task = makeTask();
      const queueArgs = [];
      archiver._onQueueTask(task, function () {
        queueArgs.push(Array.prototype.slice.call(arguments));
      });
      assert.lengthOf(archiver._appendCalls, 1);
      const call = archiver._appendCalls[0];
      assert.strictEqual(call.source, task.source);
      assert.strictEqual(call.data, task.data);
      assert.isFunction(call.callback);
      call.callback(new Error("module failed"));
      assert.deepEqual(queueArgs, [[]]);
    });
  });
});
