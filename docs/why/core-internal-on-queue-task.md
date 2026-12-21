# Why `Archiver._onQueueTask` behaves as it does

`_onQueueTask(task, callback)` in `lib/core.js` is the worker of the archiver's entry queue (`this._queue`, built in the constructor with a concurrency of 1). It builds a completion callback (`fullCallback`) that calls `task.data.callback` (if set) and then the queue callback. If the archiver is finalizing, finalized or aborted, it calls that completion callback at once. Otherwise it sets `this._task` and hands the entry to `_moduleAppend`.

Tests: `test/keeper-core-internal-on-queue-task.js`.

## Behaviours

### skips-append-when-finalizing-finalized-or-aborted

- **What it does:** When `this._state.finalizing`, `this._state.finalized` or `this._state.aborted` is true, `_moduleAppend` is not called and `this._task` is not set. The task completes at once: `task.data.callback` (if any) runs, then the queue callback.
- **Tests:** `skips _moduleAppend and completes straight away when state is finalizing`, `... when state is finalized`, `... when state is aborted`.
- **Reasons:** None recorded. The one reason offered was rejected (see the questions below).

### invokes-entry-data-callback-on-completion

- **What it does:** When `task.data.callback` is set, it is called with no arguments once the task completes, whether the entry was appended or skipped. When it is not set, only the queue callback is called.
- **Tests:** `calls task.data.callback with no arguments when an appended entry completes`, `calls task.data.callback with no arguments when the entry is skipped`, `calls only the queue callback when task.data.callback is not set`.
- **Reasons:** None recorded. The one reason offered was rejected (see the questions below).

### entry-callback-runs-before-queue-callback

- **What it does:** On completion, `task.data.callback` is called before the queue callback.
- **Test:** `calls task.data.callback before the queue callback`.
- **Reasons:** None recorded.

### sets-current-task-before-append

- **What it does:** When the archiver is not finalizing, finalized or aborted, `this._task` is set to the task before `_moduleAppend` is called.
- **Test:** `sets this._task to the task before calling _moduleAppend`.
- **Reasons:** None recorded.

### delegates-to-module-append

- **What it does:** When the archiver is not finalizing, finalized or aborted, `_moduleAppend` is called with `task.source`, `task.data` and a completion callback. That callback takes no parameters, so any arguments passed to it, such as an error, are dropped and not forwarded to the queue callback.
- **Test:** `calls _moduleAppend with task.source and task.data and ignores completion arguments`.
- **Reasons:** None recorded.

## Questions for the main author

- **entry-callback-runs-before-queue-callback:** Does anything depend on `task.data.callback` running before the queue callback, or could the order be swapped?
- **sets-current-task-before-append:** What reads `this._task` while a module append is in progress, and why is it not set or cleared when a task is skipped?
- **delegates-to-module-append:** The completion callback passed to `_moduleAppend` ignores any arguments. Is that on purpose, for example because errors from the module are reported some other way?
- **skips-append-when-finalizing-finalized-or-aborted:** Can entries still be in the queue when the state becomes finalizing? If so, is dropping them silently, without emitting an error, the intended outcome?
- **skips-append-when-finalizing-finalized-or-aborted:** Why does it behave like this: "When the archiver state is finalizing, finalized or aborted, _onQueueTask does not call _moduleAppend and does not set this._task. It completes the task straight away by calling the entry's data callback (if any) and then the queue callback."? A reason was offered but rejected. The quote is word for word in commit f312eb94, but it explains how errors from the async walkdir are handled when it finishes after finalize. It says nothing about why queued tasks are skipped and their callbacks still called in this function.
- **invokes-entry-data-callback-on-completion:** Why does it behave like this: "When task.data.callback is set, it is called with no arguments once the task completes, whether the entry was appended or skipped. When it is not set, only the queue callback is called."? A reason was offered but rejected. The quote is word for word in the body of PR 433, but it only says the glob stream is paused during archiving to keep memory stable. It does not say why `task.data.callback` exists or why it is called on completion.

## Looks wrong, please confirm

- **delegates-to-module-append:** The completion callback given to `_moduleAppend` (`fullCallback`) ignores its arguments. If a module reports an error through that callback, the error is not passed to the queue callback, and `_onQueueTask` does nothing else with it. The test `calls _moduleAppend with task.source and task.data and ignores completion arguments` locks this in: it passes an `Error` to the completion callback and checks that the queue callback gets no arguments. Please confirm whether this is intended.
