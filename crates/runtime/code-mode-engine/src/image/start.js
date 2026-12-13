const decodeSeed = Uint8Array.fromBase64;
const emptyTools = Object.freeze([]);
let context, emit, key;
let randomIndex = 0;
function randomBytesHost(length) {
  const bytes = context[3];
  const nonce = new Uint8Array(12);
  new DataView(nonce.buffer).setBigUint64(0, BigInt(randomIndex), true);
  const data = randomIndex < bytes.length
    ? new Uint8Array(bytes[randomIndex])
    : noble.chacha20(key ??= decodeSeed(context[1]), nonce, new Uint8Array(length));
  randomIndex++;
  if (data.length !== length) throw new Error("Random byte replay length mismatch");
  if (context[2]) emit("B" + JSON.stringify(Array.from(data)));
  return data.buffer;
}

const clock = globalThis.performance;
globalThis.performance = { now: () => clock.now() };

globalThis.__nanocodeStart = function () {
  delete globalThis.__nanocodeStart;
  context = globalThis.ALL_TOOLS;
  const tools = context[0];
  globalThis.ALL_TOOLS = tools.length === 0 ? emptyTools : Object.freeze(tools.map(tool => Object.freeze({
    name: tool.name, description: tool.description ?? null,
  })));
  emit = globalThis.text;
  if (context[2]) journal(context[2], emit, Date, Math.random, clock);
  install(globalThis, emit, tools);
};
