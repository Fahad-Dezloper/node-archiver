# Why `dateify` (lib/utils.js) behaves as it does

`dateify(dateish)` turns an entry's `date` option into a `Date`. It is called from
`_normalizeEntryData` in `lib/core.js` (`data.date = dateify(data.date);`) unless
`data.stats` is set and `data.date === null`.

Tests: `test/keeper-utils-dateify.js` (suite "keeper: utils.dateify").

No commit message or pull request in the evidence gives a reason for any of these
behaviours, so each one lists no reasons and has an open question below.

## Behaviours

### falsy-input-returns-now
- **What it does:** a falsy value (`undefined`, `null`, `""`, `0`, `false`) gives a new `Date` set to the current time, through `dateish = dateish || new Date();`.
- **Test:** "returns the current time for falsy input"
- **Reasons:** none recorded.

### date-instance-returned-as-is
- **What it does:** a `Date` instance is returned as the same object (same reference), not a copy.
- **Test:** "returns the same Date instance it was given"
- **Reasons:** none recorded.

### string-parsed-with-date-constructor
- **What it does:** a non-empty string is returned as `new Date(string)`, so the JavaScript `Date` constructor's parsing rules apply.
- **Test:** "parses a non-empty string with the Date constructor"
- **Reasons:** none recorded.

### invalid-string-returns-invalid-date
- **What it does:** a non-empty string that cannot be parsed gives an Invalid Date (`getTime()` is `NaN`). It does not throw and does not fall back to the current time.
- **Test:** "returns an Invalid Date for an unparseable string"
- **Reasons:** none recorded.

### number-input-ignored-returns-now
- **What it does:** a non-zero number, such as a millisecond timestamp, is ignored, and a new `Date` set to the current time is returned.
- **Test:** "ignores a numeric timestamp and returns the current time"
- **Reasons:** none recorded.

### other-types-return-now
- **What it does:** any other truthy value that is neither a `Date` nor a string (an object, an array, `true`) gives a new `Date` set to the current time.
- **Test:** "returns the current time for other truthy non-Date, non-string values"
- **Reasons:** none recorded.

## Questions for the main author

- **falsy-input-returns-now:** Is defaulting falsy inputs (including empty string and 0) to the current time intended, or should only undefined/null default to now?
- **date-instance-returned-as-is:** Is returning the caller's Date object by reference intended, or should dateify return a copy so callers cannot mutate each other's dates?
- **string-parsed-with-date-constructor:** Which string formats do callers pass to dateify, and is relying on the Date constructor's parsing (including its timezone handling for date-only strings) intended?
- **invalid-string-returns-invalid-date:** Should an unparseable string produce an Invalid Date as it does today, or should it throw or fall back to the current time like other unsupported inputs?
- **number-input-ignored-returns-now:** Was it intended that numeric timestamps are ignored and replaced with the current time, or should numbers be passed to new Date(number)?
- **other-types-return-now:** Is silently returning the current time for unsupported types (objects, arrays, booleans) intended, rather than throwing an error?

## Looks wrong, please confirm

- **invalid-string-returns-invalid-date:** an unparseable string gives an Invalid Date, while other unsupported inputs fall back to the current time. Test: "returns an Invalid Date for an unparseable string".
- **number-input-ignored-returns-now:** a numeric timestamp is thrown away and replaced with the current time. Test: "ignores a numeric timestamp and returns the current time".
