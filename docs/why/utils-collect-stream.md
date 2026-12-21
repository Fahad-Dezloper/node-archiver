# Why `collectStream` (lib/utils.js) behaves as it does

`collectStream(source, callback)` listens for `data`, `end` and `error` on `source`, keeps every chunk in an array, and on `end` copies them into one `Buffer.alloc(size)` and calls `callback(null, buf)`. On `error` it calls `callback` directly.

Tests live in `test/keeper-utils-collect-stream.js`, under `utils #collectStream`.

No commit message or pull request in the dossier gives a reason for any of these behaviours. Each one is listed below with "No recorded reason", and its open question is in "Questions for the main author".

## Behaviours

### concatenates-chunks-in-order
- **What it does:** When the source emits Buffer chunks and then `end`, the callback is called once with `null` and a single Buffer holding every chunk's bytes, in the order the chunks arrived.
- **Test:** `concatenates Buffer chunks in arrival order`
- **Reasons:** No recorded reason.

### empty-stream-yields-empty-buffer
- **What it does:** When the source emits `end` without any `data` events, the callback is called with `null` and a Buffer of length 0.
- **Test:** `yields an empty Buffer when the source ends without data`
- **Reasons:** No recorded reason.

### forwards-error-to-callback
- **What it does:** When the source emits `error`, the error object goes straight to the callback as its first argument, with no second argument (`source.on("error", callback)`).
- **Test:** `passes the source error unchanged as the only callback argument`
- **Reasons:** No recorded reason.

### callback-may-fire-twice
- **What it does:** The `error` and `end` handlers do not guard against each other, so a source that emits both `error` and `end` calls the callback twice. A source that emits `error` more than once also calls it more than once.
- **Test:** `calls the callback again for error then end, and for each error`
- **Reasons:** No recorded reason.

### string-chunks-throw-on-end
- **What it does:** If the source emits string chunks instead of Buffers, the `end` handler throws a `TypeError` because strings have no `copy` method, and the callback is never called. The size is also counted with `chunk.length`, which for a string is characters, not bytes (read from the code; the test does not observe this part because the throw comes first).
- **Test:** `throws a TypeError at end when chunks are strings`
- **Reasons:** No recorded reason.

### no-size-limit
- **What it does:** All chunks are kept in memory until `end`, and there is no limit on the total size collected.
- **Test:** `keeps every chunk with no size limit`
- **Reasons:** No recorded reason.

## Questions for the main author

- **concatenates-chunks-in-order:** Was collectStream written by hand instead of using Buffer.concat for a specific reason, such as support for older Node versions?
- **empty-stream-yields-empty-buffer:** Should an empty stream give an empty Buffer, as it does now, or should callers be able to tell it apart from a stream that sent no data?
- **forwards-error-to-callback:** Is passing the stream's error unchanged to the callback the intended contract, or should it be wrapped with more context?
- **callback-may-fire-twice:** Can the sources used with collectStream emit both 'error' and 'end', or emit 'error' twice? If so, should the callback be guarded so it runs only once?
- **string-chunks-throw-on-end:** Is collectStream only meant for streams without an encoding set (Buffer chunks)? Should string chunks be rejected or converted instead of throwing at 'end'?
- **no-size-limit:** Is it intended that collectStream has no maximum size, or have callers ever needed a limit to protect memory?

## Looks wrong, please confirm

- **callback-may-fire-twice:** A node-style callback usually runs once. Today it can run twice (error then end) or once per error. The test locks this in; please confirm whether it is intended.
- **string-chunks-throw-on-end:** String chunks make the `end` handler throw a `TypeError` instead of reaching the callback, and the size is counted in characters rather than bytes. The test locks in the throw; please confirm whether it is intended.
