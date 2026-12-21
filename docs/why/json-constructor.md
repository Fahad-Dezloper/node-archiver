# Why `Json.constructor` behaves as it does

Scope: the constructor of the `Json` class in `lib/plugins/json.js`, at commit `52d1d349dfa2bf17956ecab56f477736688a9c5e`:

```js
constructor(options) {
  super({ ...options });
  this.files = [];
}
```

The tests are in `test/keeper-json-constructor.js`, under `describe("keeper: Json constructor")`.

## Behaviours

### passes-shallow-copy-of-options

- **What it does:** The constructor gives the parent `Transform` constructor a new object holding a shallow copy of the given options, not the caller's options object itself. Own properties (for example `highWaterMark`) still reach the parent stream. Inherited properties are not copied, because an object spread copies only own enumerable properties.
- **Test:** `passes a shallow copy of the options to the parent constructor`
- **Reasons:** None recorded in the dossier. See the question below.

### accepts-missing-options

- **What it does:** Calling `new Json()` with no options does not throw. Spreading `undefined` gives an empty object, so the parent constructor receives `{}` and the stream gets the same defaults as `new Transform({})`.
- **Test:** `does not throw when constructed without options`
- **Reasons:** None recorded in the dossier. See the question below.

### initializes-empty-files-list

- **What it does:** After construction, the instance has a `files` property set to a new, empty array. Each instance gets its own array. `append` later pushes entry data into it, and `_writeStringified` serialises it.
- **Test:** `starts each instance with its own empty files array`
- **Reasons:** None recorded in the dossier. See the question below.

## Questions for the main author

- **passes-shallow-copy-of-options:** Why does the constructor spread options into a new object before passing it to super, rather than passing options directly? Is it meant to protect the caller's object from being changed by the parent stream?
- **accepts-missing-options:** Is constructing the plugin with no options a supported use, and should the parent constructor always receive an object rather than undefined?
- **initializes-empty-files-list:** What is the files array meant to collect, and is starting it empty on every new instance something callers or tests rely on?

## Looks wrong, please confirm

None. The dossier marks no behaviour as looking wrong.
