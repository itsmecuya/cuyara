import test from "node:test";
import assert from "node:assert/strict";
import { evaluateMathExpression } from "../plugins/tools/calc.js";

test("calculator respects precedence and parentheses", () => {
  assert.equal(evaluateMathExpression("50 * 20"), 1000);
  assert.equal(evaluateMathExpression("1000 / 4 + 150"), 400);
  assert.equal(evaluateMathExpression("(25 + 75) * 5"), 500);
  assert.equal(evaluateMathExpression("-2 * (3 + 4)"), -14);
  assert.equal(evaluateMathExpression("17 % 5"), 2);
});

test("calculator rejects code, malformed input, and division by zero", () => {
  for (const input of ["process.exit()", "1;2", "2 ** 8", "1 / 0", "()", "1 +", "1e9", "1".repeat(201)]) {
    assert.throws(() => evaluateMathExpression(input), undefined, input);
  }
});
