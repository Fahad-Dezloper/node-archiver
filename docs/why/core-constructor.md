# Why `Archiver.constructor` (lib/core.js) behaves as it does

This note records how the constructor of `Archiver` in `lib/core.js` behaves today, and why, using only the reasons found in commit messages and pull requests. Where nobody wrote a reason down, the note says so and lists a question for the main author.

Tests: `test/keeper-core-constructor.js` (suite "keeper: Archiver constructor").

## Behaviours

### default-high-water-mark
- **What it does:** If no `highWaterMark` is given, the constructor sets `options.highWaterMark` to `1024 * 1024` before it passes the options to the parent stream constructor.
- **Test:** `defaults highWaterMark to 1024 * 1024`
- **Reasons:** None recorded. See the questions below.

### default-stat-concurrency
- **What it does:** If no `statConcurrency` is given, `options.statConcurrency` defaults to `4`. That value is the concurrency of the internal stat queue (`this._statQueue`).
- **Test:** `defaults statConcurrency to 4 and uses it for the stat queue`
- **Reasons:** None accepted. One offered reason was rejected because it does not explain the value 4. See the questions below.

### user-options-override-defaults
- **What it does:** The caller's options are spread after the defaults, so a `highWaterMark` or `statConcurrency` from the caller replaces the default.
- **Test:** `lets caller options override highWaterMark and statConcurrency`
- **Reasons:** None recorded. See the questions below.

### stores-merged-options-copy
- **What it does:** `this.options` is a new object that holds the defaults merged with the caller's options. It is not the caller's object, and the caller's object is not changed.
- **Test:** `stores a merged copy of the options without mutating the caller object`
- **Reasons:** None recorded. See the questions below.

### accepts-missing-options
- **What it does:** Calling the constructor with no options argument does not throw, and the instance gets the default `highWaterMark` and `statConcurrency`.
- **Test:** `accepts a missing options argument and applies the defaults`
- **Reasons:** None recorded. See the questions below.

### is-transform-stream-with-options
- **What it does:** The instance is a `Transform` stream built by calling `super(options)` with the merged options, so its writable and readable high water marks match the merged `highWaterMark`.
- **Test:** `passes the merged highWaterMark to the parent stream`
- **Reasons:**
  - "so we can pipe internally vs using data events" (commit 4043da1ea9831ff387c2e5e9b3b6ae8c604ed7fe)

### main-queue-concurrency-one
- **What it does:** The main task queue is created with a concurrency of `1`, so queued entry tasks run one at a time.
- **Test:** `creates the main queue with a concurrency of 1`
- **Reasons:** None recorded. See the questions below.

### stat-queue-drain-calls-on-queue-drain
- **What it does:** The main queue and the stat queue both use `_onQueueDrain` as their drain handler, so draining either queue runs the same drain logic.
- **Test:** `registers _onQueueDrain as the drain handler of both queues`
- **Reasons:**
  - "The archive object may hang if a fs.stats callback with error is the last called for a sequence of files." (pull request #388)

### pending-starts-zero
- **What it does:** The `_pending` counter starts at `0`.
- **Test:** `starts _pending at 0`
- **Reasons:**
  - "track any operations that may need to hold up finalize" (commit aa074c6448d3e3685cb9e568355614b711289202)

### counters-start-zero
- **What it does:** `_pointer`, `_entriesCount`, `_entriesProcessedCount`, `_fsEntriesTotalBytes` and `_fsEntriesProcessedBytes` all start at `0`.
- **Test:** `starts the pointer, entry and byte counters at 0`
- **Reasons:** None recorded. See the questions below.

### format-and-module-start-false
- **What it does:** `_format` and `_module` both start as `false`, not `null` or `undefined`.
- **Test:** `starts _format and _module as false`
- **Reasons:** None recorded. See the questions below.

### initial-state-all-false
- **What it does:** `_state` starts with `aborted`, `finalize`, `finalizing`, `finalized` and `modulePiped` all set to `false`.
- **Test:** `starts every _state flag as false`
- **Reasons:** None recorded. See the questions below.

### streams-start-empty
- **What it does:** `_streams` starts as an empty array.
- **Test:** `starts _streams as an empty array`
- **Reasons:** None recorded. See the questions below.

## Questions for the main author

- **default-high-water-mark:** Why was 1024 * 1024 chosen as the default highWaterMark, rather than the stream default?
- **default-stat-concurrency:** Why does statConcurrency default to 4 specifically?
- **default-stat-concurrency:** Why does it behave like this: "When no statConcurrency is given, options.statConcurrency defaults to 4 and is used as the concurrency of the internal stat queue."? A reason was offered but rejected on review. The quote appears word for word in commit 356c79c, but it explains why fs stat was moved into a queue. It does not say why the default concurrency is 4, so it does not explain this behaviour.
- **user-options-override-defaults:** Is it intended that a caller can override highWaterMark and statConcurrency with any value, including invalid ones such as 0 or negative numbers, without validation?
- **stores-merged-options-copy:** Is it intended that this.options is a merged copy, so later changes to the caller's options object have no effect on the archiver?
- **accepts-missing-options:** Is constructing an archiver with no options argument a supported use, or is an options object always expected from the format-specific factory?
- **main-queue-concurrency-one:** Why is the main queue serial (concurrency 1)? Is it to keep entries written to the archive in the order they were appended?
- **counters-start-zero:** What do the entry and byte counters feed (for example progress events), and should they ever be reset after construction?
- **format-and-module-start-false:** Why do _format and _module start as false instead of null or undefined, and do other methods rely on that exact false value?
- **initial-state-all-false:** What was the reason for tracking modulePiped in _state, and which methods depend on these flags starting false?
- **streams-start-empty:** What streams are expected to be collected in _streams, and why is the list kept on the instance (for example, to end them on abort)?

## Looks wrong, please confirm

No behaviour in the dossier is marked as looking wrong.
