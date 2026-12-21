# Why `Zip.finalize` behaves the way it does

`Zip.finalize` in `lib/plugins/zip.js` is, today, exactly:

```js
finalize() {
  this.engine.finalize();
}
```

`this.engine` is a `zip-stream` instance created in the constructor. The tests that lock in the behaviours below are in `test/keeper-zip-finalize.js`, under `describe("keeper: Zip.finalize")`.

## Behaviours

### delegates-to-engine-finalize

**What it does:** Calling `Zip.finalize()` calls `this.engine.finalize()` exactly once, with no arguments, and does no other work of its own.

**Test:** `calls engine.finalize exactly once with no arguments`

**Reasons:**

- "zip logic has moved to zip-stream module. format tests are now performed there." (commit `21b9f7aa7d290d2c599d851eb12ab2382272c7d6`)

### returns-undefined

**What it does:** `Zip.finalize()` returns `undefined` even if `this.engine.finalize()` returns a value, because it does not return the engine's result.

**Test:** `returns undefined even when engine.finalize returns a value`

**Reasons:** None recorded. See "Questions for the main author".

### ignores-arguments

**What it does:** `Zip.finalize()` ignores any arguments passed to it, including a callback, and does not pass them on to `this.engine.finalize()`.

**Test:** `does not forward its arguments or callback to engine.finalize`

**Reasons:** None recorded. See "Questions for the main author".

### does-not-wait-for-output

**What it does:** `Zip.finalize()` returns synchronously as soon as `this.engine.finalize()` returns. It does not wait for the archive output to be fully written or flushed.

**Test:** `returns synchronously before the output has been fully written`

**Reasons:** None recorded. See "Questions for the main author".

### propagates-engine-errors

**What it does:** If `this.engine.finalize()` throws, `Zip.finalize()` does not catch the error, so the exception reaches the caller.

**Test:** `lets an error thrown by engine.finalize reach the caller`

**Reasons:** None recorded. See "Questions for the main author".

## Questions for the main author

- **delegates-to-engine-finalize:** Is it intended that `Zip.finalize` adds nothing on top of the zip-stream engine, for example no state checks or guard against being called twice, and that the engine alone defines those semantics?
- **returns-undefined:** Should `Zip.finalize` return the engine's result (for example a value or promise), or is returning undefined intended?
- **ignores-arguments:** Is dropping any arguments or callback passed to `Zip.finalize` intended, or should they be forwarded to the engine?
- **does-not-wait-for-output:** Is it intended that finalize does not signal when the output has been fully written, leaving callers to listen for events on the output stream instead?
- **propagates-engine-errors:** Should errors thrown synchronously by the engine's finalize propagate to the caller as they do now, or should they be emitted as stream errors?

## Looks wrong, please confirm

None. No behaviour in the dossier is marked as looking wrong.
