const hashes = {
  "SHA-1": noble.sha1,
  "SHA-256": globalThis.__zembedSha256,
  "SHA-384": noble.sha384,
  "SHA-512": noble.sha512,
};
installWeb({
  random: length => randomBytesHost(length),
  digest: (name, buffer, offset, length) => hashes[name](new Uint8Array(buffer, offset, length)).buffer,
  setTimeout: (...args) => globalThis.setTimeout(...args),
  uncaught: error => { throw error; },
  clockNow: () => Date.now(),
  monotonicNow: () => performance.now(),
});
