/* KapiSQL w Node: ładuje pliki silnika w kolejności (te same co w przeglądarce) */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const FILES = ['parse.js', 'values.js', 'engine.js', 'ddl.js', 'format.js', 'client.js'];
for (const f of FILES) {
  const p = path.join(__dirname, '..', 'js', 'sql', f);
  if (fs.existsSync(p)) vm.runInThisContext(fs.readFileSync(p, 'utf8'), { filename: p });
}
module.exports = globalThis.KSQL;
