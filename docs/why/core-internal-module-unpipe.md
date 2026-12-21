# Why: `Archiver._moduleUnpipe` (lib/core.js)

`_moduleUnpipe()` is a two-line private method:

```js
_moduleUnpipe() {
  this._module.unpipe(this);
  this._state.modulePiped = false;
}
```

In `lib/core.js` it is called from `_shutdown()`, right before `this.end()`.

Tests: `test/keeper-core-internal-module-unpipe.js` (suite `core: _moduleUnpipe`).

## Behaviours

### unpipes-module-from-archiver

- **What it does:** Calling `_moduleUnpipe()` calls `this._module.unpipe(this)`. After that, the module stream no longer pipes its output into the Archiver instance.
- **Tests:**
  - `calls this._module.unpipe with the archiver instance`
  - `stops a real piped module from writing into the archiver`
- **Reasons:** None recorded in the dossier. See the questions below.

### clears-module-piped-flag

- **What it does:** After `_moduleUnpipe()` runs, `this._state.modulePiped` is `false`.
- **Test:** `sets this._state.modulePiped to false`
- **Reasons:** None recorded in the dossier. See the questions below.

### no-guard-when-not-piped

- **What it does:** `_moduleUnpipe()` does not check `this._state.modulePiped` first. It calls `this._module.unpipe(this)` and sets the flag to `false` even when the module was never piped or was already unpiped.
- **Test:** `unpipes and clears the flag even when the module was never piped, and on repeated calls`
- **Reasons:** None recorded in the dossier. See the questions below.

### throws-without-module

- **What it does:** `_moduleUnpipe()` does not check that `this._module` is set. The constructor sets `this._module = false`. If no module has been assigned, the call throws a `TypeError` and `this._state.modulePiped` stays as it was.
- **Test:** `throws a TypeError when no module is set and leaves modulePiped unchanged`
- **Reasons:** None recorded in the dossier. See the questions below.

## Questions for the main author

- **unpipes-module-from-archiver:** In which situations does the archiver need to unpipe its module (for example abort or finalize), and why is unpiping chosen over ending or destroying the module stream?
- **clears-module-piped-flag:** What reads the modulePiped state flag, and what would go wrong if it stayed true after the unpipe?
- **no-guard-when-not-piped:** Is `_moduleUnpipe()` meant to be safe to call repeatedly or before the module is piped, given that it does not check modulePiped first?
- **throws-without-module:** Can `_moduleUnpipe()` ever be reached before a module is set? If so, should it guard against a missing `this._module` instead of throwing?

## Looks wrong, please confirm

- **throws-without-module:** When no module has been assigned (`this._module` is still `false`), `_moduleUnpipe()` throws a `TypeError` instead of doing nothing. The `modulePiped` flag is also left unchanged. The test locks in this behaviour as it is today. Please confirm whether this is intended.
