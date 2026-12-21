# Why `Archiver._append` behaves as it does

`Archiver._append(filepath, data)` in `lib/core.js` is the internal helper used by `file()` and the glob/directory match handlers. It builds a queue task for one entry. The tests in `test/keeper-core-internal-append.js` lock in how it works today. They use a bare `Archiver` with stand-in queues, so nothing is actually archived.

Reasons below are quoted exactly from commit messages. Behaviours with no recorded reason say so, and their open questions are listed further down.

## Behaviours

### defaults-name-to-filepath
- **What it does:** If `data.name` is missing or falsy, it is set to `filepath`. A truthy name is kept.
- **Test:** `defaults name to filepath only when name is falsy`
- **Reasons:** None recorded.

### always-sets-source-path
- **What it does:** `data.sourcePath` is always set to `filepath`, even if the caller already set one.
- **Test:** `always overwrites sourcePath with filepath`
- **Reasons:** None recorded.

### mutates-caller-data
- **What it does:** `name` and `sourcePath` are written onto the caller's own `data` object, not a copy, and that same object becomes `task.data`.
- **Test:** `mutates the caller's data object and uses it as task.data`
- **Reasons:** None recorded. Marked as looking wrong (see below).

### defaults-missing-data-to-empty-object
- **What it does:** If `data` is missing or falsy, a new empty object is used. The entry gets `name` and `sourcePath` equal to `filepath` and goes to the stat queue.
- **Test:** `defaults missing data to an empty object sent to the stat queue`
- **Reasons:** None recorded.

### task-source-starts-null
- **What it does:** The task is created with `source: null` and `filepath` set to the given filepath.
- **Test:** `builds a task with source null and the given filepath`
- **Reasons:** None recorded.

### counts-entry-even-if-dropped
- **What it does:** `_entriesCount` goes up on every call, before stats are checked. It still goes up when `_updateQueueTaskWithStats` returns a falsy value and the task is never queued.
- **Test:** `counts the entry even when the stats update drops it`
- **Reasons:** None recorded. Marked as looking wrong (see below).

### without-stats-goes-to-stat-queue
- **What it does:** If `data.stats` is missing or is not an `fs.Stats` instance, the task goes onto `_statQueue`, not `_queue`, and `_append` leaves `_fsEntriesTotalBytes` unchanged.
- **Test:** `sends entries without stats to the stat queue and leaves total bytes alone`
- **Reasons:**
  - "break fs stat into a queue to make better use of cpu cycles and avoid some edge cases with mixed queue" (commit 356c79c68f1f206c55ae57bd70e50e69042b7394)
  - "handle stat at a later point when it won't need complicated queue handling" (commit c98c9b3b8366e7c0e5e138439a2a9c7dcf1836ff)

### non-stats-object-is-ignored
- **What it does:** A `data.stats` value that looks like stats but is not an `fs.Stats` instance is treated as no stats, so the task goes to `_statQueue`.
- **Test:** `treats a stats-like object that is not fs Stats as no stats`
- **Reasons:** None recorded. Marked as looking wrong (see below).

### with-stats-skips-stat-queue
- **What it does:** If `data.stats` is an `fs.Stats` instance, the task goes through `_updateQueueTaskWithStats`. If a task comes back, it is pushed straight onto `_queue` and skips `_statQueue`.
- **Test:** `passes fs Stats entries through the update and straight onto the queue`
- **Reasons:** None recorded.

### drops-task-when-update-returns-falsy
- **What it does:** With an `fs.Stats` instance, if `_updateQueueTaskWithStats` returns a falsy value, nothing is pushed to either queue and `_fsEntriesTotalBytes` is unchanged.
- **Test:** `drops the task when the stats update returns a falsy value`
- **Reasons:** None recorded.

### adds-size-only-when-truthy
- **What it does:** With an `fs.Stats` instance and a returned task, `_fsEntriesTotalBytes` grows by `data.stats.size` only when that size is truthy. A size of zero adds nothing.
- **Test:** `adds stats.size to total bytes only when the size is truthy`
- **Reasons:** None recorded.

## Questions for the main author

- **defaults-name-to-filepath:** Why does an entry without a name fall back to the full filepath rather than, say, its base name?
- **always-sets-source-path:** Is it intended that sourcePath always overwrites any value the caller already set on data?
- **mutates-caller-data:** Is changing the caller's data object in place intended, or should _append work on a copy?
- **defaults-missing-data-to-empty-object:** Which callers rely on _append being called without data, and should that be supported?
- **task-source-starts-null:** Commit b26c4f3 says it uses the correct source in _append; why should the task source start as null here and be filled in later?
- **counts-entry-even-if-dropped:** Should _entriesCount still go up when _updateQueueTaskWithStats returns nothing and the entry is never queued, or is that a miscount?
- **non-stats-object-is-ignored:** Is the instanceof Stats check meant to make plain stats-like objects be re-stat'ed from disk, or should they be accepted?
- **with-stats-skips-stat-queue:** Why can entries that already carry Stats skip the stat queue, and does this change the order entries are written in?
- **drops-task-when-update-returns-falsy:** In which cases does _updateQueueTaskWithStats return nothing (for example unsupported entry types), and should the caller be told the entry was dropped?
- **adds-size-only-when-truthy:** Is skipping the total-bytes update for a zero size only a guard against missing size, or is there another reason?

## Looks wrong, please confirm

- **mutates-caller-data:** The caller's `data` object is changed in place (`name`, `sourcePath`) and reused as `task.data`.
- **counts-entry-even-if-dropped:** `_entriesCount` goes up even when the entry is dropped and never queued.
- **non-stats-object-is-ignored:** A stats-like object that is not an `fs.Stats` instance is ignored, and the entry is sent to the stat queue.
