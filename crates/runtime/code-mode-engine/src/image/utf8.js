const utf8 = (() => {
function utf8Encode(string) {
  const out = new Uint8Array(utf8Length(string));
  let at = 0;
  for (let i = 0; i < string.length; i++) {
    let code = string.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < string.length) {
      const next = string.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
        i++;
      }
    }
    if (code >= 0xd800 && code <= 0xdfff) code = 0xfffd;
    if (code < 0x80) {
      out[at++] = code;
    } else if (code < 0x800) {
      out[at++] = 0xc0 | (code >> 6);
      out[at++] = 0x80 | (code & 63);
    } else if (code < 0x10000) {
      out[at++] = 0xe0 | (code >> 12);
      out[at++] = 0x80 | ((code >> 6) & 63);
      out[at++] = 0x80 | (code & 63);
    } else {
      out[at++] = 0xf0 | (code >> 18);
      out[at++] = 0x80 | ((code >> 12) & 63);
      out[at++] = 0x80 | ((code >> 6) & 63);
      out[at++] = 0x80 | (code & 63);
    }
  }
  return out;
}

function utf8Length(string) {
  let length = 0;
  for (let i = 0; i < string.length; i++) {
    const code = string.charCodeAt(i);
    if (code < 0x80) length += 1;
    else if (code < 0x800) length += 2;
    else if (code >= 0xd800 && code <= 0xdbff && i + 1 < string.length && string.charCodeAt(i + 1) >= 0xdc00 && string.charCodeAt(i + 1) <= 0xdfff) {
      length += 4;
      i++;
    } else length += 3;
  }
  return length;
}

function utf8Decode(bytes, start, end, decoder, stream) {
  const parts = [];
  let chunk = [];
  let i = start;
  while (i < end) {
    const byte = bytes[i];
    let code = 0xfffd;
    let size = 1;
    if (byte < 0x80) {
      code = byte;
    } else if (byte >= 0xc2 && byte <= 0xf4) {
      const need = byte < 0xe0 ? 1 : byte < 0xf0 ? 2 : 3;
      let lower = 0x80;
      let upper = 0xbf;
      if (byte === 0xe0) lower = 0xa0;
      else if (byte === 0xed) upper = 0x9f;
      else if (byte === 0xf0) lower = 0x90;
      else if (byte === 0xf4) upper = 0x8f;
      let value = byte & (need === 1 ? 0x1f : need === 2 ? 0x0f : 0x07);
      let seen = 0;
      while (seen < need) {
        const next = bytes[i + 1 + seen];
        if (i + 1 + seen >= end || next < lower || next > upper) break;
        value = (value << 6) | (next & 0x3f);
        lower = 0x80;
        upper = 0xbf;
        seen++;
      }
      if (seen === need) code = value;
      else if (stream && i + 1 + seen === end) {
        decoder.pending = bytes.slice(i);
        break;
      } else if (decoder?.fatal) throw new TypeError("Invalid UTF-8");
      size = 1 + seen;
    } else if (decoder?.fatal) throw new TypeError("Invalid UTF-8");
    if (code > 0xffff) {
      code -= 0x10000;
      chunk.push(0xd800 + (code >> 10), 0xdc00 + (code & 0x3ff));
    } else {
      chunk.push(code);
    }
    i += size;
    if (chunk.length >= 1024) {
      parts.push(String.fromCharCode.apply(null, chunk));
      chunk = [];
    }
  }
  parts.push(String.fromCharCode.apply(null, chunk));
  return parts.join("");
}

globalThis.TextEncoder = class TextEncoder {
  get encoding() { return "utf-8"; }
  encode(input = "") { return utf8Encode(`${input}`); }
  encodeInto(input, target) {
    if (!(target instanceof Uint8Array)) throw new TypeError("Expected Uint8Array");
    let read = 0, written = 0;
    for (const point of `${input}`) {
      const bytes = utf8Encode(point);
      if (written + bytes.length > target.length) break;
      target.set(bytes, written);
      written += bytes.length;
      read += point.length;
    }
    return {read, written};
  }
};
globalThis.TextDecoder = class TextDecoder {
  constructor(label = "utf-8", options) {
    if (!/^(utf-?8|unicode-1-1-utf-8)$/i.test(String(label).trim())) throw new RangeError("Unsupported encoding");
    this.fatal = Boolean(options?.fatal);
    this.ignoreBOM = Boolean(options?.ignoreBOM);
    this.bom = false;
  }
  get encoding() { return "utf-8"; }
  decode(input = new Uint8Array(), options) {
    if (!ArrayBuffer.isView(input) && !(input instanceof ArrayBuffer)) throw new TypeError("Expected BufferSource");
    let bytes = ArrayBuffer.isView(input) ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength) : new Uint8Array(input);
    if (this.pending) {
      const joined = new Uint8Array(this.pending.length + bytes.length);
      joined.set(this.pending);
      joined.set(bytes, this.pending.length);
      this.pending = undefined;
      bytes = joined;
    }
    const value = utf8Decode(bytes, 0, bytes.length, this, options?.stream);
    const strip = !this.bom && !this.ignoreBOM && value.charCodeAt(0) === 0xfeff;
    this.bom = Boolean(options?.stream && (this.bom || value.length));
    return strip ? value.slice(1) : value;
  }
};
return { utf8Encode, utf8Decode, utf8Length };
})();
