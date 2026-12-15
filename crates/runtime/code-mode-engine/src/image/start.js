const emptyTools = Object.freeze([]);
let recordBytes, sync, root;
if (globalThis.__zembedBind) {
  const { parse, stringify } = JSON;
  globalThis.__zembedBind = callback => {
    delete globalThis.__zembedBind;
    sync = callback;
  };
  const request = (op, input) => {
    const data = sync(stringify([op, input]));
    if (!data) throw new Error('Host operation denied');
    return parse(data);
  };
  const draw = length => request('bytes', length);
  Object.defineProperty(globalThis, '__zembedHost', { value(op, input) {
    if (op === 'bytes') return recordBytes ? recordBytes(input, draw) : draw(input);
    if (root && op === 'info') return { cwd: root, connected: true, append: true };
    if (root && op === 'fs') return request(op, input);
    const workspace = globalThis.__nanocodeNodeWorkspace;
    if (op === 'info') {
      if (typeof workspace !== 'function') return {};
      return { ...workspace({ op }), connected: true };
    }
    if (op === 'fs' && typeof workspace === 'function') return workspace(input) ?? {};
    throw new Error('Host operation denied');
  }});
  const localFetch = globalThis.fetch;
  const LocalRequest = globalThis.Request;
  const startsWith = Function.call.bind(String.prototype.startsWith);
  const checkedFetch = async (input, init) => {
    const request = new LocalRequest(input, init);
    if (request.signal.aborted) throw request.signal.reason;
    if (startsWith(request.url, 'https:')) {
      const error = new TypeError('fetch failed');
      error.cause = new Error('Code Mode cells have no network access, so https: URLs cannot be fetched; use a tool instead');
      throw error;
    }
    return localFetch(request);
  };
  globalThis.fetch = (input, init) => {
    if (typeof input === 'string' && (startsWith(input, 'data:') || startsWith(input, 'blob:'))) {
      return localFetch(input, init);
    }
    return checkedFetch(input, init);
  };
}

const clock = globalThis.performance;
globalThis.performance = { now: () => clock.now() };
const helpers = install(globalThis);

globalThis.__nanocodeStart = function (prelude) {
  delete globalThis.__nanocodeStart;
  emit = globalThis.text;
  globalThis.text = helpers.text;
  globalThis.image = helpers.image;
  const context = globalThis.ALL_TOOLS;
  const tools = context[0];
  const numbers = context[1];
  root = context[3];
  definitions = tools;
  const visible = tools.length ? [] : emptyTools;
  for (let i = 0; i < tools.length; i++) {
    const tool = tools[i];
    visible[i] = Object.freeze({ name: tool.name, description: tool.description ?? null });
  }
  globalThis.ALL_TOOLS = tools.length ? Object.freeze(visible) : emptyTools;
  if (numbers) {
    const bytes = context[2];
    journal(numbers, emit, Date, Math.random, clock);
    let next = 0;
    recordBytes = (length, live) => {
      const data = next < bytes.length ? bytes[next++] : live(length);
      if (data.length !== length) throw new Error('Random byte replay length mismatch');
      emit('B' + JSON.stringify(data));
      return data;
    };
  }
  if (prelude) {
    const host = globalThis.__zembedHost;
    const callSync = (name, input) => {
      if (name !== 'ws' || !root) throw new TypeError('Synchronous host tool unavailable');
      return host(input.op === 'info' ? 'info' : 'fs', input);
    };
    const call = async (name, input) => name === 'ws'
      ? callSync(name, input) : globalThis.tools[name](input);
    Object.assign(globalThis, prelude(globalThis.tools, call, callSync) ?? {});
  }
  return helpers.images;
};
