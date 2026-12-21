# Why `Archiver.symlink` (lib/core.js) behaves as it does

`Archiver.symlink(filepath, target, mode)` adds a symlink entry to the archive
without touching the filesystem. This note describes its current behaviour, names
the test that locks each behaviour in, and gives the recorded reasons.

All tests are in `test/keeper-core-symlink.js`.

**No behaviour has a recorded reason.** The dossier lists no accepted reason for any
behaviour. Some reasons were offered for the error-code behaviours, but a review
rejected them because they were general statements about error codes. Those
behaviours are listed under "Questions for the main author".

## Behaviours

### rejects-after-finalize-or-abort

- **What it does:** When the archive has been finalized or aborted, symlink emits an `'error'` event with an `ArchiverError` of code `QUEUECLOSED`, queues nothing, and returns the archiver instance.
- **Tests:** `emits QUEUECLOSED and queues nothing after finalize`, `emits QUEUECLOSED and queues nothing after abort`
- **Reasons:** None recorded.

### requires-filepath

- **What it does:** When `filepath` is not a string or is an empty string, symlink emits an `'error'` event with an `ArchiverError` of code `SYMLINKFILEPATHREQUIRED`, queues nothing, and returns the archiver instance.
- **Test:** `emits SYMLINKFILEPATHREQUIRED for empty or non-string filepath`
- **Reasons:** None recorded.

### requires-target

- **What it does:** When `target` is not a string or is an empty string, symlink emits an `'error'` event with an `ArchiverError` of code `SYMLINKTARGETREQUIRED`. The error data includes the filepath (`{ filepath }`). Nothing is queued, and the archiver instance is returned.
- **Test:** `emits SYMLINKTARGETREQUIRED with filepath in data for empty or non-string target`
- **Reasons:** None recorded.

### rejects-unsupported-format

- **What it does:** When the current format module does not support symlinks (`_supportsSymlink` is false, which is the default on the base `Archiver` class), symlink emits an `'error'` event with an `ArchiverError` of code `SYMLINKNOTSUPPORTED`. The error data includes the filepath. Nothing is queued, and the archiver instance is returned.
- **Test:** `emits SYMLINKNOTSUPPORTED with filepath in data when the format lacks symlink support`
- **Reasons:** None recorded.

### checks-queue-state-before-arguments

- **What it does:** The finalized/aborted check runs before argument validation. So if symlink is called with invalid arguments after finalize, it emits `QUEUECLOSED` instead of an argument error. Only the first check that fails emits an error.
- **Test:** `emits only QUEUECLOSED for invalid arguments after finalize`
- **Reasons:** None recorded.

### errors-emitted-not-thrown

- **What it does:** Validation failures are reported only through the `'error'` event. symlink never throws for them and always returns the archiver instance.
- **Test:** `does not throw on invalid input and returns the instance`
- **Reasons:** None recorded.

### normalizes-backslashes

- **What it does:** Before the entry is queued, every backslash in both `filepath` and `target` is replaced with a forward slash (`data.name` and `data.linkname`).
- **Test:** `replaces all backslashes in filepath and target with forward slashes`
- **Reasons:** None recorded.

### mode-only-when-number

- **What it does:** `mode` is set on the entry data only when it is of type number. Any other value, including a numeric string such as `"0644"`, is silently ignored and no mode is set.
- **Test:** `sets mode only when it is a number`
- **Reasons:** None recorded.

### queues-empty-buffer-entry

- **What it does:** On success, symlink increments the entries count and pushes one task to the queue. The task has `data.type` `'symlink'`, `data.sourceType` `'buffer'`, and an empty `Buffer` as its source. symlink then returns the archiver instance for chaining.
- **Test:** `queues one symlink task with an empty buffer source and returns the instance`
- **Reasons:** None recorded.

## Questions for the main author

- **checks-queue-state-before-arguments:** Was it intended that the queue-closed check takes priority over argument validation, so callers after finalize never see argument errors?
- **errors-emitted-not-thrown:** Why does symlink report invalid input by emitting `'error'` and returning the instance instead of throwing synchronously?
- **normalizes-backslashes:** Why are backslashes converted to forward slashes in the symlink target as well as the entry name, given that a backslash can be a valid character in a POSIX link target?
- **mode-only-when-number:** Is it intended that a non-number mode (for example an octal string) is silently ignored rather than rejected or parsed?
- **queues-empty-buffer-entry:** Why is the symlink entry queued with an empty Buffer source and sourceType `'buffer'`, and does it rely on the format module to use linkname instead of content?
- **rejects-after-finalize-or-abort:** Why does symlink emit an `'error'` event with an `ArchiverError` of code `QUEUECLOSED`, queue nothing, and return the archiver instance when the archive has been finalized or aborted? A reason was offered but rejected in review: the quote appears word for word in PR 256, but it is a general statement about error codes and does not explain this behaviour.
- **requires-filepath:** Why does symlink emit `SYMLINKFILEPATHREQUIRED`, queue nothing, and return the instance when filepath is not a string or is empty? A reason was offered but rejected in review: the quote is in PR 256, but it only says error codes allow more granular reporting.
- **requires-target:** Why does symlink emit `SYMLINKTARGETREQUIRED`, with the filepath in the error data, when target is not a string or is empty? A reason was offered but rejected in review: the quote is in PR 256, but it is generic about error reporting. It does not explain why a missing target is rejected, or why the filepath is included in the error data.
- **rejects-unsupported-format:** Why does symlink emit `SYMLINKNOTSUPPORTED`, with the filepath in the error data, when `_supportsSymlink` is false? A reason was offered but rejected in review: the quote is in PR 256, but it only describes the purpose of error codes in general.

## Looks wrong, please confirm

No behaviour in the dossier is marked as looking wrong.
