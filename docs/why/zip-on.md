# Why `Zip.on` behaves as it does

`Zip.on` in `lib/plugins/zip.js` is:

```js
on() {
  return this.engine.on.apply(this.engine, arguments);
}
```

Tests live in `test/keeper-zip-on.js` (suite "keeper: Zip.on").

## Behaviours

### forwards-to-engine-on

- **What it does:** Calling `on()` on a Zip instance calls `this.engine.on` with `this.engine` as its receiver, so the listener is registered on the underlying engine and not on the Zip instance.
- **Test:** "forwards on() to this.engine.on with the engine as receiver"
- **Reasons:** None recorded in the dossier. See "Questions for the main author".

### passes-all-arguments-through

- **What it does:** `on()` passes every argument it receives, in order and unchanged, to `this.engine.on` via `apply` with the `arguments` object.
- **Test:** "passes every argument through to this.engine.on in order and unchanged"
- **Reasons:** None recorded in the dossier. See "Questions for the main author".

### returns-engine-on-result

- **What it does:** `on()` returns whatever `this.engine.on` returns. For an EventEmitter-style engine (such as the `zip-stream` engine used here) that is the engine itself, not the Zip instance, so a chained call such as `zip.on(...).on(...)` continues on the engine.
- **Tests:**
  - "returns whatever this.engine.on returns"
  - "returns the real engine, not the Zip instance, so chaining continues on the engine"
- **Reasons:** None recorded in the dossier. See "Questions for the main author" and "Looks wrong, please confirm".

## Questions for the main author

- **forwards-to-engine-on:** Commit beb58e77d5769fb56412b0c9082888f84519a060 says the plugin passes `on` calls to the underlying engine, but it does not say why. Why are listeners registered on the engine directly instead of the Zip plugin re-emitting the engine's events itself?
- **passes-all-arguments-through:** Is forwarding the raw arguments object meant to support every signature of the engine's on(), such as extra arguments beyond event name and listener? Or is it only a convenience that tests should not depend on?
- **returns-engine-on-result:** on() returns the engine's return value, which is usually the engine rather than the Zip instance. Do any callers rely on chaining from the returned value? Should a test lock in that the engine is returned, or is this unintended?

## Looks wrong, please confirm

- **returns-engine-on-result:** `zip.on(...)` returns the engine, not the Zip instance, so `zip.on(...).on(...)` keeps registering on the engine and never returns to the Zip instance. The JSDoc above the method says `@return this.engine`, which matches the code. The tests lock in today's behaviour. Please confirm whether it is intended.
