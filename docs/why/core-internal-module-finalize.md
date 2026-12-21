# Why `Archiver._moduleFinalize` behaves as it does

`Archiver._moduleFinalize` in `lib/core.js` is called by `Archiver._finalize`. It hands finalization to the archive's module:

```js
_moduleFinalize() {
  if (typeof this._module.finalize === "function") {
    this._module.finalize();
  } else if (typeof this._module.end === "function") {
    this._module.end();
  } else {
    this.emit("error", new ArchiverError("NOENDMETHOD"));
  }
}
```

The tests are in `test/keeper-core-internal-module-finalize.js`. They describe how the code works at commit 52d1d349dfa2.

## Behaviours

### prefers-finalize-over-end

- **What it does:** If the module has a `finalize` function, `_moduleFinalize` calls `finalize()`. It does not call `end()`, even when the module also has an `end` function.
- **Test:** `calls finalize() and not end() when the module has both`
- **Reasons:** None recorded in the dossier.

### falls-back-to-end

- **What it does:** If the module has no `finalize` function but does have an `end` function, `_moduleFinalize` calls `end()`.
- **Test:** `falls back to end() when the module has no finalize function`
- **Reasons:** None recorded in the dossier.

### emits-noendmethod-error

- **What it does:** If the module has neither a `finalize` function nor an `end` function, `_moduleFinalize` does not throw. It emits an `'error'` event with an `ArchiverError` whose code is `NOENDMETHOD` ("no suitable finalize/end method defined by module").
- **Test:** `emits an error event with code NOENDMETHOD instead of throwing when neither exists`
- **Reasons:** None recorded in the dossier.

### calls-without-arguments

- **What it does:** `finalize()` and `end()` are called with no arguments. Their return value is ignored, and `_moduleFinalize` returns `undefined`.
- **Test:** `calls finalize() and end() with no arguments and ignores their return value`
- **Reasons:** None recorded in the dossier.

### non-function-properties-ignored

- **What it does:** The `typeof` checks skip a `finalize` or `end` property that exists but is not a function. If neither property is a function, the `NOENDMETHOD` error is emitted.
- **Test:** `skips non-function finalize and end properties and emits NOENDMETHOD`
- **Reasons:** None recorded in the dossier.

## Questions for the main author

- **prefers-finalize-over-end:** Why does `_moduleFinalize` check for a `finalize` method before `end`? Is `finalize` the preferred interface for archiver modules, with `end` kept for plain streams?
- **falls-back-to-end:** Is the fallback to `end()` meant to support modules that are plain writable or transform streams without a `finalize` method?
- **emits-noendmethod-error:** Why is a missing end method reported by emitting an `'error'` event instead of throwing, and should callers expect finalization to continue after this error is emitted?
- **calls-without-arguments:** Is it intended that `finalize()` and `end()` are called without arguments and that any return value (for example a promise) is ignored?
- **non-function-properties-ignored:** Is it intended that a module whose `finalize` or `end` exists but is not a function is treated the same as a module with no end method at all?

## Looks wrong, please confirm

The dossier marks no behaviour as looking wrong.
