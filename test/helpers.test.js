const test = require("node:test");
const assert = require("node:assert/strict");
const { clampInt, escapeLike, parseId } = require("../server/middleware/helpers");

test("clampInt falls back on junk and clamps to the range", () => {
    assert.equal(clampInt(undefined, 10, 1, 100), 10);
    assert.equal(clampInt("abc", 10, 1, 100), 10);
    assert.equal(clampInt("-5", 1, 1, 100), 1);
    assert.equal(clampInt("99999", 10, 1, 100), 100);
    assert.equal(clampInt("7", 10, 1, 100), 7);
    assert.equal(clampInt(undefined, null, 0, 1e12), null);
});

test("escapeLike escapes SQL LIKE wildcards", () => {
    assert.equal(escapeLike("50%_off"), "50\\%\\_off");
    assert.equal(escapeLike("a\\b"), "a\\\\b");
    assert.equal(escapeLike("plain"), "plain");
});

test("parseId accepts positive integers only", () => {
    assert.equal(parseId("12"), 12);
    assert.equal(parseId(3), 3);
    for (const bad of ["0", "-1", "1.5", "abc", "", null, undefined, "1; DROP TABLE x"]) {
        assert.equal(parseId(bad), null, `should reject ${bad}`);
    }
});
