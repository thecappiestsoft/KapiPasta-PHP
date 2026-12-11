/* Uruchamianie Pythona z mysql.connector w Node (sprawdzanie zadań): python3 + most do KapiSQL przez potoki 3/4 */
'use strict';
const cp = require('child_process');
const K = require('./ksql-node.js');
require('../js/py/kpy.js');
const WRAP = String.raw`
import sys, os, io, types, traceback, json
_rq = os.fdopen(3, 'w'); _rs = os.fdopen(4, 'r')
def _kapisql_bridge(s):
    _rq.write(s.replace('\n', ' ') + '\n'); _rq.flush()
    return _rs.readline()
mod = types.ModuleType('mysql.connector'); mod.__dict__['_kapisql_bridge'] = _kapisql_bridge
exec(compile(SHIM, 'mysql/connector/__init__.py', 'exec'), mod.__dict__)
pkg = types.ModuleType('mysql'); pkg.connector = mod; pkg.__path__ = []
sys.modules['mysql'] = pkg; sys.modules['mysql.connector'] = mod; sys.modules['mysql.connector.errors'] = mod.errors
src = sys.stdin.read()
sys.stdin = io.StringIO(INPUT)
g = {'__name__': '__main__'}
try:
    exec(compile(src, 'main.py', 'exec'), g)
except SystemExit:
    pass
except BaseException as e:
    tb = traceback.extract_tb(e.__traceback__)
    tb = [f for f in tb if f.filename == 'main.py']
    sys.stdout.flush()
    print('Traceback (most recent call last):', file=sys.stderr)
    for f in tb: print('  File "%s", line %d, in %s' % (f.filename, f.lineno, f.name), file=sys.stderr)
    name = type(e).__module__ + '.' + type(e).__name__ if type(e).__module__ not in ('builtins', '__main__') else type(e).__name__
    if type(e).__module__ == 'mysql.connector': name = 'mysql.connector.errors.' + type(e).__name__
    print('%s: %s' % (name, e), file=sys.stderr)
    sys.exit(1)
`;
function runPython(code, srv, o = {}) {
  return new Promise(resolve => {
    const handle = KPY.bridge(srv);
    const pre = `SHIM = ${JSON.stringify(KPY.SHIM)}\nINPUT = ${JSON.stringify(o.stdin || '')}\n`;
    const p = cp.spawn(process.env.PYTHON || 'python3', ['-I', '-c', pre + WRAP], { stdio: ['pipe', 'pipe', 'pipe', 'pipe', 'pipe'], env: { PYTHONIOENCODING: 'utf-8', PATH: process.env.PATH } });
    let out = '', err = '', buf = '';
    p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { err += d; });
    p.stdio[3].on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); p.stdio[4].write(handle(line) + '\n'); } });
    const timer = setTimeout(() => p.kill('SIGKILL'), o.timeout || 10000);
    p.on('close', code => { clearTimeout(timer); resolve({ out, err, code }); });
    p.stdin.end(code);
  });
}
module.exports = { runPython };
