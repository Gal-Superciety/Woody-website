import test from 'node:test';
import assert from 'node:assert/strict';
import { proofInitialToken, proofReportPath } from '../app/lib/proofNavigation.mjs';

const tokenFromPath = (path) =>
  proofInitialToken(new URL(path, 'https://woodymvx.com').searchParams.get('token'));

test('MEX, the bare report, and browser history entries resolve to their own token', () => {
  const mex = proofReportPath(proofInitialToken(' mex-455C57 '));
  assert.equal(mex, '/proof?token=MEX-455c57');
  const history = [mex, '/proof'];
  assert.equal(tokenFromPath(history[1]), 'WOODY-5f9d9c');
  assert.equal(tokenFromPath(history[0]), 'MEX-455c57');
});

test('invalid input, including a blank query, does not silently become the default token', () => {
  assert.equal(tokenFromPath(proofReportPath(proofInitialToken(' '))), '');
  assert.equal(tokenFromPath(proofReportPath(proofInitialToken('bad & query'))), 'bad & query');
});
