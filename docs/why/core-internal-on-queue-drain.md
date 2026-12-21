# Why `Archiver._onQueueDrain` (lib/core.js) behaves as it does

`_onQueueDrain` is registered as the drain handler of both `_queue` and
`_statQueue` in the `Archiver` constructor. It decides whether a drain event
should trigger `_finalize`.

Tests: `test/keeper-core-internal-on-queue-drain.js` (suite
"core internal _onQueueDrain").

## Behaviours

### noop-when-finalizing-finalized-or-aborted

- **What it does:** When the archive state is already finalizing, finalized or
  aborted, `_onQueueDrain` returns at once and does not call `_finalize`, even
  if every other finalize condition holds.
- **Test:** "does nothing when state is finalizing, finalized or aborted"
- **Reasons:** None recorded in the dossier. See "Questions for the main author".

### finalizes-when-requested-and-all-idle

- **What it does:** When finalize has been requested (`_state.finalize` is
  true), `_pending` is 0, and both `_queue` and `_statQueue` are idle,
  `_onQueueDrain` calls `_finalize` exactly once.
- **Test:** "calls _finalize once when finalize was requested, nothing is pending and both queues are idle"
- **Reasons:** None recorded in the dossier. See "Questions for the main author".

### waits-while-pending-nonzero

- **What it does:** When finalize has been requested and both queues are idle
  but `_pending` is above 0 (for example while a directory or glob walk is
  still finding entries), `_onQueueDrain` does not call `_finalize`.
- **Test:** "does not call _finalize while _pending is above 0"
- **Reasons:** None accepted. A quote from commit 287c7224 was offered but
  rejected, because it describes the directory/glob change rather than this
  check. See "Questions for the main author".

### waits-while-stat-queue-busy

- **What it does:** When finalize has been requested, `_pending` is 0 and
  `_queue` is idle but `_statQueue` is not idle, `_onQueueDrain` does not call
  `_finalize`.
- **Test:** "does not call _finalize while _statQueue is not idle"
- **Reasons:** None recorded in the dossier. See "Questions for the main author".

### noop-when-finalize-not-requested

- **What it does:** When `_state.finalize` is false, `_onQueueDrain` does not
  call `_finalize`, even if `_pending` is 0 and both queues are idle.
- **Test:** "does not call _finalize when finalize was not requested"
- **Reasons:** None recorded in the dossier. See "Questions for the main author".

## Questions for the main author

- **noop-when-finalizing-finalized-or-aborted:** Why does a drain event after
  finalizing, finalized or aborted need to be ignored here, rather than
  relying on `_finalize` to guard itself? Was there a case of double
  finalization or of finalizing after abort?
- **finalizes-when-requested-and-all-idle:** Why is finalization triggered
  from the queue drain handler rather than only from `finalize()` itself?
  Which ordering of `finalize()` calls and queued entries made this necessary?
- **waits-while-stat-queue-busy:** Why must `_statQueue` also be idle before
  finalizing, separately from `_queue`? Can `_queue` drain while stat work
  that will add more entries is still running?
- **noop-when-finalize-not-requested:** Is it intended that a queue drain
  never finalizes on its own unless `finalize()` was called by the user, so
  that more entries can still be appended after the queue empties?
- **waits-while-pending-nonzero:** Why does it behave like this: "When
  finalize has been requested and both queues are idle but _pending is above
  0 (for example while a directory or glob walk is still finding entries),
  _onQueueDrain does not call _finalize."? A reason was offered, but it was
  rejected: the quote is word for word in commit 287c7224, but it describes a
  feature of the directory/glob change (archiving can begin while files are
  still being found). It does not say why `_onQueueDrain` must skip
  `_finalize` when `_pending` is above 0; that link is inferred.

## Looks wrong, please confirm

None. No behaviour in the dossier is marked looksWrong.
