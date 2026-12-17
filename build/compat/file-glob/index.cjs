// electron-installer-common promisifies the callback form of glob(pattern, options).
// Node 24 supports both of its calls without an extra glob dependency.
module.exports = require('node:fs').glob;
