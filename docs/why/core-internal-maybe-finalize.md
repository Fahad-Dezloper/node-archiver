# Why `Archiver._maybeFinalize` behaves the way it does

`_maybeFinalize` in `lib/core.js` checks the archiver's state and decides whether to call `_finalize`. It returns `true` only when it calls `_finalize`. In every other case it returns `false`.

The tests are in `test/keeper-core-internal-maybe-finalize.js`, under `describe("core: _maybeFinalize")`. Each test replaces `_finalize` on its instance with a stub that counts calls. The test then sets one state condition and checks the return value and the call count.

## Behaviours

### returns-false-when-finalizing

- **What it does:** When `_state.finalizing` is true, `_maybeFinalize` returns `false` and does not call `_finalize`, even if every other finalize condition is met.
- **Test:** `returns false and skips _finalize while finalizing`
- **Reasons:** None recorded. See "Questions for the main author".

### returns-false-when-finalized

- **What it does:** When `_state.finalized` is true, `_maybeFinalize` returns `false` and does not call `_finalize` again.
- **Test:** `returns false and skips _finalize once finalized`
- **Reasons:** None recorded. See "Questions for the main author".

### returns-false-when-aborted

- **What it does:** When `_state.aborted` is true, `_maybeFinalize` returns `false` and does not call `_finalize`, even if finalize was requested and all queues are idle.
- **Test:** `returns false and skips _finalize when aborted`
- **Reasons:** None accepted. A quote from commit 9e4b97d5 ("core: ensure module calls are avoided after abort.") was offered and rejected. It says what the change did, not why `_maybeFinalize` returns `false` once aborted. See "Questions for the main author".

### returns-false-without-finalize-request

- **What it does:** When `_state.finalize` is falsy, `_maybeFinalize` returns `false` and does not call `_finalize`, even if nothing is pending and both queues are idle.
- **Test:** `returns false and skips _finalize when finalize was not requested`
- **Reasons:** None recorded. See "Questions for the main author".

### waits-for-pending-entries

- **What it does:** When `_pending` is not 0, `_maybeFinalize` returns `false` and does not call `_finalize`, even if finalize was requested and both queues are idle.
- **Test:** `returns false and skips _finalize while entries are pending`
- **Reasons:** None recorded. See "Questions for the main author".

### waits-for-queue-idle

- **What it does:** When `_queue.idle()` returns `false`, `_maybeFinalize` returns `false` and does not call `_finalize`.
- **Test:** `returns false and skips _finalize while the main queue is busy`
- **Reasons:** None recorded. See "Questions for the main author".

### waits-for-stat-queue-idle

- **What it does:** When `_statQueue.idle()` returns `false`, `_maybeFinalize` returns `false` and does not call `_finalize`.
- **Test:** `returns false and skips _finalize while the stat queue is busy`
- **Reasons:** None recorded. See "Questions for the main author".

### finalizes-when-requested-and-idle

- **What it does:** When none of the finalizing, finalized or aborted flags is set, `_state.finalize` is truthy, `_pending` is 0, and both `_queue` and `_statQueue` are idle, `_maybeFinalize` calls `_finalize` once and returns `true`.
- **Test:** `calls _finalize once and returns true when requested and idle`
- **Reasons:** None recorded. See "Questions for the main author".

## Questions for the main author

- **returns-false-when-finalizing:** Is the finalizing check meant to guard against `_finalize` being entered twice when several callbacks reach `_maybeFinalize` at once?
- **returns-false-when-finalized:** Should a call to `_maybeFinalize` after finalization silently return `false`, or would the main author prefer this case to be reported somehow?
- **returns-false-without-finalize-request:** Is `_maybeFinalize` intentionally a no-op until the user calls `finalize()`, so that an idle archive with nothing pending stays open for more entries?
- **waits-for-pending-entries:** What does `_pending` count exactly, and why must it reach 0 before finalizing rather than relying on the queues alone being idle?
- **waits-for-queue-idle:** Why does finalization wait for the main queue to be idle, and is there a case where the queue can be idle while work is still in flight?
- **waits-for-stat-queue-idle:** Why must the stat queue also be idle before finalizing? Does an entry move from the stat queue to the main queue, so both must be checked?
- **finalizes-when-requested-and-idle:** Do callers rely on the `true`/`false` return value, or is it only informational?
- **returns-false-when-aborted:** Why does `_maybeFinalize` return `false` and skip `_finalize` when `_state.aborted` is true, even if finalize was requested and all queues are idle? Commit 9e4b97d5 ("core: ensure module calls are avoided after abort.") was offered as a reason, but it only states what the change did. It does not explain why this case returns `false`.

## Looks wrong, please confirm

No behaviour in the dossier is marked looksWrong.
