# Why: `onGlobEnd` in `lib/core.js`

`lib/core.js` has two local functions named `onGlobEnd`, one in `Archiver#directory()` and one in `Archiver#glob()`. Their bodies are the same:

```js
function onGlobEnd() {
  this._pending--;
  this._maybeFinalize();
}
```

The tests in `test/keeper-core-on-glob-end-2.js` exercise the one registered by `Archiver#glob()` (`globber.on("end", onGlobEnd.bind(this))`). `Archiver#glob()` runs `this._pending++` before it creates the globber.

## Behaviours

### decrements-pending-on-glob-end

- **What it does:** When the glob finishes, `onGlobEnd` lowers `this._pending` by one.
- **Locked in by:** `core onGlobEnd` › "decrements _pending by one when the glob ends". After `glob()`, `_pending` is `1`. Once the glob ends, it is `0`.
- **Reasons:** None recorded in the dossier. See "Questions for the main author".

### attempts-finalize-after-glob-end

- **What it does:** After the decrement, `onGlobEnd` calls `this._maybeFinalize()`. If `finalize()` was already called and nothing is pending or queued, the archive then finalizes.
- **Locked in by:** `core onGlobEnd` › "calls _maybeFinalize after decrementing _pending on glob end". The test calls `finalize()` while a glob is still pending. It checks that `_maybeFinalize` runs once, with `_pending` at `0`, and that the archive reaches `_state.finalized`.
- **Reasons:** None recorded in the dossier. See "Questions for the main author".

### no-error-or-underflow-guard

- **What it does:** `onGlobEnd` lowers `this._pending` every time it runs. It never checks that the value is above zero, and it ignores any argument, such as an error.
- **Locked in by:** `core onGlobEnd` › "decrements _pending without an underflow or error guard". The test captures the bound `end` listener and calls it again after the glob has ended. `_pending` drops to `-1`, and to `-2` when the listener is called with an `Error`.
- **Reasons:** None recorded in the dossier. See "Questions for the main author" and "Looks wrong, please confirm".

## Questions for the main author

- **decrements-pending-on-glob-end:** Which earlier step increments this._pending for a glob, and is the decrement in onGlobEnd meant to pair with exactly that increment?
- **attempts-finalize-after-glob-end:** Why does onGlobEnd call _maybeFinalize() directly, rather than relying on entry processing to trigger finalization once the queued glob entries are done?
- **no-error-or-underflow-guard:** Can onGlobEnd run more than once for a single glob, or after a glob error, so that this._pending could drop below its expected value? Is the missing guard intentional?

## Looks wrong, please confirm

- **no-error-or-underflow-guard:** `this._pending` can go negative if `onGlobEnd` runs more than once for a glob. `_maybeFinalize()` and `finalize()` only finalize when `this._pending === 0`, so a negative value would stop the archive from finalizing. The test locks in the current behaviour. Please confirm whether it is intended.
