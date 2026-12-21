/* eslint-disable
  @typescript-eslint/no-var-requires,
  @typescript-eslint/explicit-function-return-type,
  global-require,
  import/no-dynamic-require
*/
// The unit tests: every src/**/*.test.ts, run by Node's built-in test runner (node:test) through
// ts-node, so there is no test framework to install. `npm test`; CI runs it on every push.
const fs = require('fs');
const path = require('path');

require('ts-node').register({ transpileOnly: true });

const findTests = (dir) => fs.readdirSync(dir, { withFileTypes: true })
  .reduce((found, entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return found.concat(findTests(fullPath));
    }
    return entry.name.endsWith('.test.ts') ? found.concat(fullPath) : found;
  }, []);

findTests(path.resolve(__dirname, '..')).forEach((file) => require(file));
