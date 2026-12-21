# Why `Archiver.pointer` behaves as it does

Source: `lib/core.js`, method `pointer()`. Its doc comment reads: "Returns the
current length (in bytes) that has been emitted." The method body is
`return this._pointer;`. `_pointer` starts at `0` in the constructor and grows by
`chunk.length` in `_transform`.

Tests: `test/keeper-core-pointer.js`.

Note on the string case in `returns the _pointer value itself, without copying
or converting it`: the test checks that `pointer()` returns a value of type
`string` and that its text is `"12"`, instead of comparing the return value
strictly with a string literal. The `@return {Number}` doc tag makes static
analysis (SonarQube rule S5845) treat a direct strict comparison of a number and
a string as a bug. The two checks together still prove the value is passed
through without conversion.

## returns-internal-pointer

**What it does:** `Archiver.pointer()` returns the current value of the
instance's internal `_pointer` property as-is, without copying, converting or
validating it.

**Tests that lock it in:**
- `returns the _pointer value itself, without copying or converting it`
- `equals the number of bytes emitted once the archive has ended`

**Reasons:** none recorded in the dossier. See "Questions for the main author".

## no-side-effects

**What it does:** Calling `Archiver.pointer()` does not change any state on the
archiver; repeated calls with no archive activity in between return the same
value.

**Test that locks it in:**
- `repeated calls return the same value and change no archiver state`

**Reasons:** none recorded in the dossier. See "Questions for the main author".

## callable-at-any-time

**What it does:** `Archiver.pointer()` has no guard for the archiver's state. It
returns whatever `_pointer` holds whether it is called before entries are
added, during archiving, after finalize, or after an error.

**Tests that lock it in:**
- `returns 0 before any entries are added`
- `returns _pointer during archiving and after finalize`
- `returns _pointer after the archiver emitted an error`

**Reasons:** none recorded in the dossier. See "Questions for the main author".

## Questions for the main author

- **returns-internal-pointer:** What is `_pointer` meant to measure: total bytes
  written to the output stream, or bytes processed by the archiver? Is
  `pointer()` a public, stable way for callers to read the final archive size?
- **callable-at-any-time:** Is `pointer()` meant to be read only after finalize
  or the output's close event? Should it be documented or guarded for calls
  made before archiving is done?
- **no-side-effects:** Should `pointer()` stay a plain getter, with no checks or
  side effects, so callers can poll it safely during archiving?

## Looks wrong, please confirm

No behaviour in the dossier is marked as looking wrong.
