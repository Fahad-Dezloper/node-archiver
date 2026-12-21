# Why `ArchiverError` (lib/error.js) behaves as it does

This note records how `ArchiverError` behaves at commit 52d1d349dfa2. All tests are in
`test/keeper-error-archiver-error.js`.

## Behaviours

### message-from-error-codes-table
- **What it does:** When the code is a key in `ERROR_CODES`, the message is set to the matching `ERROR_CODES` entry rather than to the code itself.
- **Test:** "uses the ERROR_CODES entry as the message for a known code"
- **Reasons:** None recorded. See the questions below.

### falls-back-to-code-as-message
- **What it does:** When the code is not a key in `ERROR_CODES`, or its entry is falsy, the message is set to the code itself (`ERROR_CODES[code] || code`).
- **Test:** "falls back to the code itself as the message for an unknown code"
- **Reasons:** None recorded. See the questions below.

### stores-code-on-error
- **What it does:** The code passed to the constructor is stored unchanged on the error's own `code` property, known key or not.
- **Test:** "stores the code unchanged on its own code property"
- **Reasons:** None recorded. See the questions below.

### stores-data-on-error
- **What it does:** The `data` argument is stored unchanged on the error's own `data` property, and is `undefined` when no data is passed.
- **Test:** "stores data unchanged and leaves it undefined when not passed"
- **Reasons:** None recorded. See the questions below.

### does-not-set-own-name
- **What it does:** The constructor sets no `name` on the instance (the line `//this.name = this.constructor.name;` is commented out). The name comes from the prototype chain set up by `util.inherits(ArchiverError, Error)`, so instances report `"Error"`.
- **Test:** "does not set an own name property and inherits name from Error"
- **Reasons:** None recorded. See the questions below and "Looks wrong, please confirm".

### stack-trace-omits-constructor-frames
- **What it does:** The stack is captured with `Error.captureStackTrace(this, this.constructor)`, so the constructor frame and the frames above it are left out of `stack`. The stack starts at the caller.
- **Test:** "omits the constructor frame from the stack trace"
- **Reasons:** None recorded. See the questions below.

## Questions for the main author

- **falls-back-to-code-as-message:** When a code is not in ERROR_CODES, the code itself becomes the message. Was this fallback meant to let callers pass a free-form message in place of a code, or only to guard against unknown codes?
- **stores-data-on-error:** What is the data argument meant to hold, and do any callers or users rely on its shape?
- **does-not-set-own-name:** The line that sets this.name to the constructor's name is commented out. Was that deliberate, and what name should ArchiverError instances report?
- **stack-trace-omits-constructor-frames:** Was this.constructor chosen as the captureStackTrace cut-off so that subclasses also hide their own constructor frames, and should the stack always start at the caller?
- **message-from-error-codes-table:** Is the message text in ERROR_CODES meant to be stable for users, or should callers rely only on the code property?
- **message-from-error-codes-table:** Why does the message come from the matching ERROR_CODES entry rather than from the code itself? A quote from PR 256 was offered as a reason but rejected in review. It says only that error codes allow more granular handling and reporting, and does not explain this choice.
- **stores-code-on-error:** Why is the code stored unchanged on the error's own code property, known key or not? A quote from PR 256 was offered but rejected in review. It states a general goal of more granular handling and reporting but does not explain storing the code unchanged. The commit line "store code to error object" only names the change.

## Looks wrong, please confirm

- **does-not-set-own-name:** Because `this.name = this.constructor.name` is commented out, `ArchiverError` instances report the name `"Error"` instead of `"ArchiverError"`. Please confirm whether this is intended. The test locks in today's behaviour.
