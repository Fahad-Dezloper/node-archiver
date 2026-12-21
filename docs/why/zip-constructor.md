# Why `Zip.constructor` behaves as it does

Scope: the `constructor(options)` of `Zip` in `lib/plugins/zip.js`, at commit 52d1d349dfa2.
All tests are in `test/keeper-zip-constructor.js`, under `describe("keeper: Zip.constructor")`.

```js
constructor(options) {
  options = this.options = {
    comment: "",
    forceUTC: false,
    namePrependSlash: false,
    store: false,
    ...options,
  };
  this.engine = new engine(options);
}
```

`engine` is the default export of `zip-stream`.

## Behaviours

### applies-default-options

- **What it does:** When the constructor gets no options (or `undefined`), `this.options` holds `comment: ""`, `forceUTC: false`, `namePrependSlash: false` and `store: false`.
- **Test:** `applies default options when constructed with no options or undefined`
- **Reasons:** None recorded. See "Questions for the main author".

### caller-options-override-defaults

- **What it does:** The caller's options are spread after the defaults, so any key the caller passes replaces the default. This includes a key set to `undefined` (for example `store: undefined`).
- **Test:** `lets caller options override defaults, including keys set to undefined`
- **Reasons:** None recorded. See "Questions for the main author".

### keeps-unknown-options

- **What it does:** Keys the caller passes that are not among the defaults stay unchanged in `this.options` and go on to the engine.
- **Test:** `keeps unknown caller options and passes them to the engine`
- **Reasons:** None recorded. See "Questions for the main author".

### does-not-mutate-caller-options

- **What it does:** The constructor builds a new options object. The caller's object is not modified, and `this.options` is a different object from the one passed in.
- **Test:** `does not mutate the caller's options object`
- **Reasons:** None recorded. See "Questions for the main author".

### creates-engine-with-merged-options

- **What it does:** `this.engine` is a new `zip-stream` instance, built with the same merged options object that is stored on `this.options`. The test checks that `this.engine.options` is the same object as `this.options`.
- **Test:** `creates the engine with the same merged options object`
- **Reasons:** None accepted. One quote was offered (commit 21b9f7aa) but was rejected because it does not explain this behaviour. See "Questions for the main author".

## Questions for the main author

- **applies-default-options:** Why were these four defaults (an empty comment, forceUTC false, namePrependSlash false, store false) chosen, and should the constructor stay the place that sets them rather than leaving them to the engine?
- **caller-options-override-defaults:** Is it intended that a caller passing a key explicitly as undefined (for example store: undefined) overrides the default with undefined instead of keeping the default?
- **keeps-unknown-options:** Is it intended that every extra option the caller passes is forwarded to the engine unfiltered, and are there engine options callers are expected to pass this way?
- **creates-engine-with-merged-options:** Is sharing one options object between this.options and the engine deliberate, so that later changes to this.options are seen by the engine?
- **does-not-mutate-caller-options:** Why does it behave like this: "The constructor builds a new options object, so the caller's options object is not modified and this.options is not the same object as the one passed in."? No source explains it.
- **creates-engine-with-merged-options:** Why does it behave like this: "The constructor sets this.engine to a new engine instance constructed with the same merged options object that is stored on this.options."? A reason was offered but rejected. The quote is word for word in commit 21b9f7aa, but it only says the zip logic moved to the zip-stream module and where format tests run. It does not explain why the constructor passes the same merged options object to the engine.

## Looks wrong, please confirm

No behaviour in the dossier is marked as looking wrong.
