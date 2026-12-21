# Why `fullCallback` in `lib/core.js` behaves as it does

`fullCallback` is the closure built inside `Archiver#_onQueueTask` (`lib/core.js`):

```js
const fullCallback = () => {
  if (task.data.callback) {
    task.data.callback();
  }
  callback();
};
```

It is passed to `_moduleAppend`. If the archive is finalizing, finalized or aborted, it is called directly instead.

The tests are in `test/keeper-core-full-callback.js`, in the suite `core fullCallback`. Each test calls `_onQueueTask` on a plain `Archiver` whose `_moduleAppend` is stubbed to call its callback right away.

## Behaviours

### calls-entry-callback-when-set

- **What it does:** When the task's data has a truthy `callback` property, `fullCallback` calls it once, with no arguments, after the entry has been processed.
- **Test:** `calls the task's data callback once with no arguments`
- **Reasons:** None recorded. One proposed reason was rejected because the source does not state it. See the questions below.

### entry-callback-before-queue-callback

- **What it does:** The task's data callback runs before the queue's own callback, so the entry-level hook runs before the next queued task starts.
- **Test:** `calls the data callback before the queue callback`
- **Reasons:** None recorded.

### always-calls-queue-callback

- **What it does:** The queue callback is always called, with no arguments, whether or not the task's data has a callback.
- **Test:** `always calls the queue callback once with no arguments`
- **Reasons:** None recorded.

### throws-on-non-function-entry-callback

- **What it does:** If `task.data.callback` is truthy but not a function, `fullCallback` throws a `TypeError` and never calls the queue callback. This happens because the value is checked only for truthiness.
- **Test:** `throws a TypeError for a truthy non-function data callback and skips the queue callback`
- **Reasons:** None recorded.

### entry-callback-error-skips-queue-callback

- **What it does:** If the task's data callback throws, the exception propagates out of `fullCallback` and the queue callback is not called.
- **Test:** `lets an error thrown by the data callback propagate and skips the queue callback`
- **Reasons:** None recorded.

## Questions for the main author

- **entry-callback-before-queue-callback:** Is there a reason the entry's data callback must run before the queue callback (for example, so a paused glob stream resumes before the next task starts), or would either order work?
- **always-calls-queue-callback:** Should `fullCallback` ever pass an error or result to the queue callback, or is calling it with no arguments always intended?
- **throws-on-non-function-entry-callback:** Is `task.data.callback` only ever set internally (for example by the glob/directory code), so that a non-function value is impossible, or should it be checked with `typeof`?
- **entry-callback-error-skips-queue-callback:** If the entry's data callback throws, the queue callback is skipped and the queue may stall. Is that acceptable because the callback is internal-only, or should it be guarded?
- **calls-entry-callback-when-set:** Why does `fullCallback` call `task.data.callback` once, with no arguments, when it is truthy? A reason was offered, but it was rejected. The quoted text in PR 433's body only says the glob stream is paused while archiving is ongoing. It does not explain why `fullCallback` calls `task.data.callback` when one is set. The link between that pause and this callback is inferred, not stated in the source.

## Looks wrong, please confirm

- **throws-on-non-function-entry-callback:** A truthy non-function `task.data.callback` makes `fullCallback` throw a `TypeError`, and the queue callback is never called. Locked in by `throws a TypeError for a truthy non-function data callback and skips the queue callback`.
- **entry-callback-error-skips-queue-callback:** An exception from the data callback escapes `fullCallback`, and the queue callback is skipped. Locked in by `lets an error thrown by the data callback propagate and skips the queue callback`.
