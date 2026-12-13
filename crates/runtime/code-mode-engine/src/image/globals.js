
const modules = {
  assert,
  "assert/strict": assert.strict,
  buffer,
  child_process: childProcess,
  crypto,
  events: EventEmitter,
  fs,
  "fs/promises": fs.promises,
  module,
  os,
  path,
  "path/posix": path,
  process,
  querystring,
  string_decoder: stringDecoder,
  timers,
  "timers/promises": timersPromises,
  url,
  util,
  zlib,
};

function bare(id) {
  if (typeof id !== "string") {
    const error = new TypeError("The \"id\" argument must be of type string. Received " + (id === null ? "null" : typeof id));
    error.code = "ERR_INVALID_ARG_TYPE";
    throw error;
  }
  const name = id.startsWith("node:") ? id.slice(5) : id;
  if (!Object.prototype.hasOwnProperty.call(modules, name)) {
    const error = new Error(id.startsWith("node:") ? "No such built-in module: " + id : "Cannot find module '" + id + "'");
    error.code = id.startsWith("node:") ? "ERR_UNKNOWN_BUILTIN_MODULE" : "MODULE_NOT_FOUND";
    throw error;
  }
  return name;
}

function require(id) {
  return modules[bare(id)];
}
require.resolve = (id) => bare(id);
require.cache = Object.create(null);

const namespaces = new Map();
globalThis.__zembedImport = async id => {
  const name = bare(String(id));
  if (name === "path/posix") throw new Error(`No such built-in module: ${id}`);
  const value = modules[name];
  if (!namespaces.has(value)) {
    const named = { ...value };
    if (value === timers) Object.assign(named, { Timeout, Immediate });
    if (value === fs || value === fs.promises) named.FileHandle = FileHandle;
    if (value === fs) for (const key of ["F_OK", "R_OK", "W_OK", "X_OK"]) delete named[key];
    if (value === EventEmitter) delete named.captureRejections;
    if (value === process) {
      for (const key of ["binding", "memoryUsage", "features", "config", "kill", "cpuUsage", "exitCode", "title", "abort"]) delete named[key];
    }
    const namespace = Object.create(null);
    for (const key of [...Object.keys(named), "default"].sort()) {
      namespace[key] = key === "default" ? value : named[key];
    }
    Object.defineProperty(namespace, Symbol.toStringTag, {value: "Module"});
    namespaces.set(value, Object.freeze(namespace));
  }
  return namespaces.get(value);
};

const { setInterval, clearInterval, setImmediate, clearImmediate } = timers;
const globals = { Buffer, process, global: globalThis, setInterval, clearInterval, setImmediate, clearImmediate, require };
for (const name of Object.keys(globals)) {
  Object.defineProperty(globalThis, name, { value: globals[name], writable: true, configurable: true, enumerable: false });
}
