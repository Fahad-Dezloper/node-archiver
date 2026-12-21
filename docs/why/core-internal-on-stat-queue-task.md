# Why `Archiver._onStatQueueTask` (lib/core.js) behaves as it does

`_onStatQueueTask(task, callback)` is the worker of the stat queue (`this._statQueue`),
which runs with `options.statConcurrency` workers (default `4` in the constructor).
It runs `lstat` on `task.filepath`, turns the result into a main-queue task with
`_updateQueueTaskWithStats`, and pushes that task to `this._queue`.

All tests are in `test/keeper-core-internal-on-stat-queue-task.js`, in the
`describe("core internal: Archiver._onStatQueueTask")` block.

## Behaviours

### skips-stat-when-finalizing-finalized-or-aborted

- **What it does:** if `_state.finalizing`, `_state.finalized` or `_state.aborted` is set
  when the task is taken, the callback is called synchronously, `lstat` is not called and
  nothing is pushed to the main queue.
- **Test:** `calls back synchronously without lstat or push when finalizing, finalized or aborted`
- **Reasons:** none recorded. See "Questions for the main author".

### drops-task-if-aborted-during-lstat

- **What it does:** if the archiver was aborted while `lstat` was running, the task is
  dropped. No warning is emitted, `_entriesCount` and `_fsEntriesTotalBytes` stay the same,
  nothing is pushed, and the callback is called through `setImmediate`.
- **Test:** `drops the task without warning or counter changes when aborted during lstat`
- **Reasons:** none recorded. See "Questions for the main author".

### lstat-error-emits-warning-and-decrements-count

- **What it does:** when `lstat` fails, `_entriesCount` goes down by one, the error object is
  emitted as a `'warning'` event (not `'error'`), nothing is pushed, and the callback is
  called through `setImmediate`.
- **Test:** `emits the lstat error as a warning and decrements _entriesCount`
- **Reasons:** none recorded. See "Questions for the main author".

### uses-lstat-so-symlinks-are-not-followed

- **What it does:** the file is examined with `lstat`, not `stat`. For a symlink, the stats
  describe the link itself, and the target is not followed.
- **Test:** `uses lstat so a symlink is described by its own stats` (skipped on Windows)
- **Reasons:**
  - Pull request #228: "It allows you to add symlinks directly into the archive. It doesn't auto-follow."

### pushes-updated-task-to-main-queue-after-stat

- **What it does:** when `lstat` succeeds, the task and its stats are passed to
  `_updateQueueTaskWithStats`, the task it returns is pushed to the main queue, and then the
  callback is called through `setImmediate`.
- **Test:** `pushes the task returned by _updateQueueTaskWithStats to the main queue`
- **Reasons:**
  - Commit `c98c9b3b8366e7c0e5e138439a2a9c7dcf1836ff`: "handle stat at a later point when it won't need complicated queue handling."

### drops-task-when-update-returns-falsy

- **What it does:** if `_updateQueueTaskWithStats` returns a falsy value, the task is not
  pushed and its size is not added to `_fsEntriesTotalBytes`. `_entriesCount` is not
  decremented here, though. The callback is still called through `setImmediate`.
- **Test:** `drops the task without decrementing _entriesCount when the update returns falsy`
- **Reasons:**
  - Commit `30094251fcadd029568a64fdaa10d4fefc53d8ff`: "allow directory data function to ignore entries by explicitly returning false"

### adds-size-to-total-bytes-only-when-nonzero

- **What it does:** `stats.size` is added to `_fsEntriesTotalBytes` only when the updated
  task is kept and `stats.size` is truthy. Zero-size entries add nothing.
- **Test:** `adds stats.size to _fsEntriesTotalBytes only for kept non-empty entries`
- **Reasons:** none recorded. See "Questions for the main author".

### callback-deferred-with-setimmediate-after-lstat

- **What it does:** every path that runs after `lstat` calls the callback through
  `setImmediate`. The early state-check path calls it synchronously.
- **Test:** `defers the callback with setImmediate after lstat but not on the early path`
- **Reasons:** none recorded. See "Questions for the main author".

## Questions for the main author

- **skips-stat-when-finalizing-finalized-or-aborted:** Why are stat tasks skipped once the
  archiver is finalizing, and not only after it is finalized or aborted? Can entries queued
  just before `finalize()` be lost this way?
- **drops-task-if-aborted-during-lstat:** Is it intended that an abort during `lstat` leaves
  `_entriesCount` and `_fsEntriesTotalBytes` unchanged for the dropped task?
- **lstat-error-emits-warning-and-decrements-count:** Why is a failed `lstat` reported as a
  `'warning'` and not an `'error'`? Is the `_entriesCount` decrement there so that
  finalizing does not wait for an entry that will never be written?
- **drops-task-when-update-returns-falsy:** When `_updateQueueTaskWithStats` returns nothing,
  `_entriesCount` is not decremented, as it is on `lstat` errors. Is that intended, or could
  it leave the entry count higher than the number of entries actually written?
- **adds-size-to-total-bytes-only-when-nonzero:** Is the truthiness check on `stats.size`
  only a guard against missing sizes, or does it serve another purpose?
- **callback-deferred-with-setimmediate-after-lstat:** Why is the callback deferred with
  `setImmediate` after `lstat` but called synchronously on the early state-check path? Was
  this to avoid deep recursion, or to let other events run between tasks?

## Looks wrong, please confirm

- **drops-task-when-update-returns-falsy:** when `_updateQueueTaskWithStats` returns a falsy
  value (for example, for an unsupported entry type, where it emits a warning and returns
  `null`), the task is dropped but `_entriesCount` is not decremented. The `lstat` error path
  does decrement it. The test locks in today's behaviour: the count stays the same. Please
  confirm whether this is intended.
