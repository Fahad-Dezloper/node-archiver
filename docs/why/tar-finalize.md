# Why `Tar.finalize` behaves the way it does

Scope: `finalize()` in `lib/plugins/tar.js`, at commit `52d1d349dfa2bf17956ecab56f477736688a9c5e`.

The method today is:

```js
finalize() {
  this.engine.finalize();
}
```

`this.engine` is the `tar-stream` pack stream made in the constructor (`engine.pack(options)`).

All the tests are in `test/keeper-tar-finalize.js`, under `describe("keeper: Tar.finalize")`.

## Behaviours

### delegates-to-engine-finalize

- **What it does:** `Tar.finalize()` calls `this.engine.finalize()` once, with no arguments, and does nothing else. The tar-stream pack engine then writes the end-of-archive trailer and ends its output.
- **Test:** `calls engine.finalize once with no arguments and the engine writes the trailer and ends`
- **Reasons:** None written down. One reason was offered, but it was rejected because it only names the change to tar-stream and does not explain this behaviour. See "Questions for the main author".

### ignores-arguments

- **What it does:** `Tar.finalize()` takes no parameters. Any arguments passed to it, such as a callback, are ignored and not passed on to the engine.
- **Test:** `ignores arguments such as a callback and does not forward them to the engine`
- **Reasons:** None written down. See "Questions for the main author".

### returns-undefined

- **What it does:** `Tar.finalize()` returns `undefined`. It does not return whatever `this.engine.finalize()` returns.
- **Test:** `returns undefined rather than the engine's return value`
- **Reasons:** None written down. See "Questions for the main author".

### no-guard-on-repeat-finalize

- **What it does:** `Tar.finalize()` keeps no state and has no guard. Each call calls `this.engine.finalize()` again, and the plugin itself does not throw or emit an error.
- **Test:** `has no guard: calling finalize twice calls engine.finalize twice without throwing`
- **Reasons:** None written down. See "Questions for the main author" and "Looks wrong, please confirm".

### no-wait-for-pending-entries

- **What it does:** `Tar.finalize()` calls `this.engine.finalize()` right away. It does not wait for, or check, entries the plugin is still writing. The caller (archiver core) is left to get the order right.
- **Test:** `calls engine.finalize synchronously even while an appended entry is still pending`
- **Reasons:** None written down. See "Questions for the main author".

## Questions for the main author

1. **ignores-arguments:** Is it intended that `Tar.finalize()` ignores arguments, so a caller cannot pass a callback through to the engine? Or should completion only ever be seen through the stream's events?
2. **returns-undefined:** Should `Tar.finalize()` return the engine's return value, or is returning nothing the contract that core relies on?
3. **no-guard-on-repeat-finalize:** What should happen if `Tar.finalize()` is called twice? Should the plugin guard against a second call, or is it enough that archiver core guards against it?
4. **no-wait-for-pending-entries:** Does the tar plugin rely only on archiver core's queue to make sure every append has finished before `finalize()` runs? If so, is it fine for the plugin to call finalize on the engine with no check of its own?
5. **delegates-to-engine-finalize:** Why does `Tar.finalize()` call `this.engine.finalize()` once, with no arguments, and do nothing else, leaving the tar-stream pack engine to write the end-of-archive trailer and end its output? A reason was offered, but it was rejected: the quote does appear word for word in commit 59f391ea, but it only says the tar implementation was replaced with tar-stream. It does not explain why `finalize()` hands off to `this.engine.finalize()` with no arguments and no extra logic.

## Looks wrong, please confirm

- **no-guard-on-repeat-finalize:** `Tar.finalize()` has no guard of its own against being called more than once. Each call reaches `this.engine.finalize()` again. The test above locks in this current behaviour. Please confirm whether this is intended, or whether only archiver core is meant to stop a second call.
