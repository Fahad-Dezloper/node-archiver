import { assert } from "chai";
import ZipStream from "zip-stream";
import Zip from "../lib/plugins/zip.js";

describe("keeper: Zip.constructor", function () {
  it("applies default options when constructed with no options or undefined", function () {
    const defaults = {
      comment: "",
      forceUTC: false,
      namePrependSlash: false,
      store: false,
    };
    assert.deepInclude(new Zip().options, defaults);
    assert.deepInclude(new Zip(undefined).options, defaults);
  });

  it("lets caller options override defaults, including keys set to undefined", function () {
    const stored = new Zip({ store: true });
    assert.strictEqual(stored.options.store, true);

    const unset = new Zip({ store: undefined });
    assert.property(unset.options, "store");
    assert.isUndefined(unset.options.store);
  });

  it("keeps unknown caller options and passes them to the engine", function () {
    const marker = { some: "value" };
    const zip = new Zip({ keeperExtra: marker });
    assert.strictEqual(zip.options.keeperExtra, marker);
    assert.strictEqual(zip.engine.options.keeperExtra, marker);
  });

  it("does not mutate the caller's options object", function () {
    const callerOptions = { store: true, keeperExtra: 1 };
    const zip = new Zip(callerOptions);
    assert.notStrictEqual(zip.options, callerOptions);
    assert.deepEqual(callerOptions, { store: true, keeperExtra: 1 });
  });

  it("creates the engine with the same merged options object", function () {
    const zip = new Zip();
    assert.instanceOf(zip.engine, ZipStream);
    assert.strictEqual(zip.engine.options, zip.options);
  });
});
