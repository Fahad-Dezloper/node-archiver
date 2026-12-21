# Why `Archiver._modulePipe` behaves the way it does

`_modulePipe()` in `lib/core.js` connects the format module (`this._module`) to the
archiver stream. The format classes in `index.js` (`ZipArchive`, `TarArchive`,
`JsonArchive`) call it from their constructors after setting `this._module`.

Tests: `test/keeper-core-internal-module-pipe.js` (suite `core: _modulePipe`).

## Behaviours

### forwards-module-errors

**What it does:** registers a listener on the module's `error` event that calls
`this._onModuleError` with `this` bound to the Archiver instance, so module errors
are re-emitted as `error` on the archiver.

**Test:** `re-emits module errors on the archiver instance`

**Reasons:**
- "catch module errors and bubble them up the chain" (commit
  8119c8f1ccb49d8143946dde0f6e6cf41a804985)

### pipes-module-into-archiver

**What it does:** pipes the module's output into the archiver itself
(`this._module.pipe(this)`), so the archiver's output carries the data the module
produces.

**Test:** `pipes the module output into the archiver output`

**Reasons:**
- "switch to transform stream so we can pipe internally vs using data events"
  (commit 4043da1ea9831ff387c2e5e9b3b6ae8c604ed7fe)

### marks-module-piped

**What it does:** after attaching the error listener and piping, sets
`this._state.modulePiped` to `true`.

**Test:** `sets _state.modulePiped to true`

**Reasons:** none written down. See the questions below.

### no-guard-against-repeat-pipe

**What it does:** does not check `this._state.modulePiped` first, so a second call
attaches another error listener and pipes the module into the archiver again.

**Test:** `attaches another error listener when called a second time`

**Reasons:** none written down. See the questions below.

## Questions for the main author

- **marks-module-piped:** What reads the modulePiped flag, and why is it set only
  after the pipe call rather than before it?
- **no-guard-against-repeat-pipe:** `_modulePipe` does not check modulePiped itself;
  is it intended that every caller guards against piping twice, or should a repeated
  call be a no-op here?
- **forwards-module-errors:** Why is the error listener attached before the pipe
  call, and is it intended that it is never removed when the module is unpiped?

## Looks wrong, please confirm

- **no-guard-against-repeat-pipe:** calling `_modulePipe()` twice adds a second
  error listener on the module and pipes the module into the archiver a second
  time. The test `attaches another error listener when called a second time` locks
  this in as current behaviour. Please confirm whether this is intended.
