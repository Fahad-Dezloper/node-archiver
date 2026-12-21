# Why `Json.finalize` behaves as it does

Source: `lib/plugins/json.js`, at commit `52d1d349dfa2bf17956ecab56f477736688a9c5e`.

```js
finalize() {
  this._writeStringified();
  this.end();
}
```

Tests: `test/keeper-json-finalize.js`.

## Behaviours

### writes-stringified-before-end

- **What it does:** `Json.finalize` calls `this._writeStringified()` before `this.end()`. The stringified JSON output is pushed to the stream before the stream is ended.
- **Test:** `writes the stringified files before ending the stream`
- **Reasons:** None recorded in the evidence.

### ends-stream-on-finalize

- **What it does:** `Json.finalize` ends the stream by calling `this.end()`. The stream emits its end, and any later write fails as a write after end (`ERR_STREAM_WRITE_AFTER_END`).
- **Test:** `ends the stream so later writes fail as writes after end`
- **Reasons:** None recorded in the evidence.

### returns-undefined-synchronously

- **What it does:** `Json.finalize` returns `undefined` synchronously. It returns no promise and does not wait for the stream to finish before it returns.
- **Test:** `returns undefined synchronously, not a promise`
- **Reasons:** None recorded in the evidence.

## Questions for the main author

- **writes-stringified-before-end:** Why does finalize write the whole stringified JSON in one step at the end rather than streaming entries as they are appended? Do any callers or tests depend on the output arriving only after finalize?
- **ends-stream-on-finalize:** Is it intended that finalize itself ends the stream, so that no further data can be written after it? Should a second call to finalize be an error?
- **returns-undefined-synchronously:** Is it intended that finalize returns nothing and does not wait for the stream to finish? Should callers instead wait for the stream's end or finish events?

## Looks wrong, please confirm

None. The dossier marks no behaviour as looking wrong.
