(() => {
  const now = () => performance.now();
  const jsonStringify = JSON.stringify;
  const objectToString = Object.prototype.toString;
  const hasOwn = Object.prototype.hasOwnProperty;
  function isError(value) {
    return value instanceof Error || objectToString.call(value) === "[object Error]";
  }

  function indent(text, prefix = "  ") {
    return text.replace(/^/gm, prefix);
  }

  function errorText(error, seen = []) {
    const name = error.name === undefined ? "Error" : String(error.name);
    const message = error.message === undefined ? "" : String(error.message);
    const label = message ? name + ": " + message : name;
    const stack = typeof error.stack === "string" ? error.stack.trimEnd() : "";
    let text = !stack ? label : stack.startsWith(label) || /^\S/.test(stack) && !/^\s*at /.test(stack) ? stack : label + "\n" + stack;
    if (seen.length >= 8 || seen.includes(error)) return text;
    const inner = [...seen, error];
    const details = [];
    if (hasOwn.call(error, "cause")) details.push("[cause]: " + describe(error.cause, inner));
    if (typeof AggregateError === "function" && error instanceof AggregateError && Array.isArray(error.errors)) {
      details.push(error.errors.length
        ? "[errors]: [\n" + error.errors.map((item) => indent(describe(item, inner))).join(",\n") + "\n]"
        : "[errors]: []");
    }
    if (details.length) text += " {\n" + details.map((detail) => indent(detail)).join("\n") + "\n}";
    return text;
  }

  function special(value) {
    if (typeof value === "bigint") return value + "n";
    if (typeof value === "symbol") return value.toString();
    if (typeof value === "function") {
      return /^class[\s{]/.test(Function.prototype.toString.call(value))
        ? "[class " + (value.name || "(anonymous)") + "]"
        : "[Function: " + (value.name || "(anonymous)") + "]";
    }
    if (value === null || typeof value !== "object") return value;
    if (isError(value)) return errorText(value);
    if (value instanceof Map) {
      return [...value.keys()].every((key) => typeof key === "string" || typeof key === "number")
        ? Object.fromEntries(value)
        : [...value.entries()];
    }
    if (value instanceof Set) return [...value];
    if (value instanceof RegExp) return String(value);
    if (value instanceof Promise) return "Promise";
    if (value instanceof WeakMap || value instanceof WeakSet) return objectToString.call(value).slice(8, -1);
    if (value instanceof ArrayBuffer) return "ArrayBuffer(" + value.byteLength + ")";
    if (ArrayBuffer.isView(value) && !(value instanceof DataView)) {
      return value.length <= 1000
        ? Array.from(value, (item) => typeof item === "bigint" ? item + "n" : item)
        : value.constructor.name + "(" + value.length + ")";
    }
    return value;
  }

  function encode(value, limit) {
    const depths = new Map();
    const path = [];
    const onPath = new Set();
    return jsonStringify(value, function (key, item) {
      const depth = (depths.get(this) ?? -1) + 1;
      const original = item;
      item = special(item);
      if (item === null || typeof item !== "object") return item;
      while (path.length > depth) onPath.delete(path.pop());
      if (onPath.has(original) || onPath.has(item)) return "[Circular]";
      if (depth > limit) return Array.isArray(item) ? "[Array]" : "[Object]";
      path.push(original);
      onPath.add(original);
      onPath.add(item);
      depths.set(item, depth);
      return item;
    });
  }

  function inspect(value, limit = Infinity) {
    if (typeof value === "string") return jsonStringify(value);
    if (typeof value === "bigint" || typeof value === "symbol" || typeof value === "function") return special(value);
    if (value === null || typeof value !== "object") return String(value);
    if (isError(value)) return errorText(value);
    try {
      return encode(value, limit) ?? String(value);
    } catch (error) {
      if (!(error instanceof RangeError) || limit <= 64) return String(value);
      return inspect(value, 64);
    }
  }

  function describe(value, seen = []) {
    return isError(value) ? errorText(value, seen) : inspect(value);
  }

  function format(values) {
    if (values.length === 1 && typeof values[0] === "string") return values[0];
    const [first, ...rest] = values;
    let head;
    if (typeof first === "string" && rest.length) {
      head = first.replace(/%([sdifjoOc%])/g, (match, kind) => {
        if (kind === "%") return "%";
        if (!rest.length) return match;
        const value = rest.shift();
        if (kind === "s") {
          if (typeof value === "string") return value;
          if (typeof value === "bigint") return value + "n";
          if (typeof value === "symbol") return value.toString();
          return value !== null && typeof value === "object" && !isError(value) ? inspect(value, 1) : describe(value);
        }
        if (kind === "d" || kind === "i") {
          if (typeof value === "bigint") return value + "n";
          if (typeof value === "symbol" || value !== null && typeof value === "object") return "NaN";
          return String(kind === "i" ? parseInt(value) : Number(value));
        }
        if (kind === "f") return typeof value === "symbol" ? "NaN" : String(parseFloat(value));
        if (kind === "j") {
          try {
            return jsonStringify(value) ?? "undefined";
          } catch (error) {
            return error instanceof TypeError && /circular/i.test(error.message) ? "[Circular]" : String(error);
          }
        }
        if (kind === "c") return "";
        return describe(value);
      });
    } else if (first !== undefined || values.length) {
      head = typeof first === "string" ? first : describe(first);
    } else {
      head = "";
    }
    return [head, ...rest.map((value) => typeof value === "string" ? value : describe(value))].join(" ");
  }

  function tableCell(value) {
    if (typeof value === "string") return "'" + value + "'";
    return describe(value);
  }

  function tableText(data, columns) {
    const rows = data instanceof Map
      ? [...data.entries()]
      : data instanceof Set
        ? [...data].map((value, index) => [index, value])
        : Object.entries(data);
    const keys = [];
    let values = false;
    for (const [, row] of rows) {
      if (row !== null && typeof row === "object") {
        for (const key of Object.keys(row)) if (!keys.includes(key)) keys.push(key);
      } else {
        values = true;
      }
    }
    const chosen = Array.isArray(columns) ? columns.map(String) : keys;
    const header = ["(index)", ...chosen, ...(values ? ["Values"] : [])];
    const body = rows.map(([index, row]) => {
      const object = row !== null && typeof row === "object";
      return [
        String(index),
        ...chosen.map((key) => object && key in row ? tableCell(row[key]) : ""),
        ...(values ? [object ? "" : tableCell(row)] : []),
      ];
    });
    const widths = header.map((title, index) => Math.max(title.length, ...body.map((cells) => cells[index].length)));
    const rule = (left, middle, right) => left + widths.map((width) => "─".repeat(width + 2)).join(middle) + right;
    const line = (cells) => "│" + cells.map((cell, index) => " " + cell.padEnd(widths[index]) + " ").join("│") + "│";
    return [rule("┌", "┬", "┐"), line(header), rule("├", "┼", "┤"), ...body.map(line), rule("└", "┴", "┘")].join("\n");
  }

  function elapsed(start) {
    const ms = now() - start;
    return ms >= 1000 ? (ms / 1000).toFixed(3) + "s" : ms.toFixed(3) + "ms";
  }

  function createConsole(text) {
    let prefix = "";
    const counts = new Map();
    const timers = new Map();
    const print = (line) => text(prefix ? indent(line, prefix) : line);
    const log = (...values) => print(format(values));
    const label = (value) => value === undefined ? "default" : String(value);
    return Object.freeze({
      log,
      info: log,
      warn: log,
      error: log,
      debug: log,
      trace(...values) {
        const frames = String(new Error().stack ?? "").split("\n").filter((line) => /^\s+at /.test(line)).slice(1);
        print(["Trace" + (values.length ? ": " + format(values) : ""), ...frames].join("\n"));
      },
      dir(value, options) {
        const depth = options?.depth === null ? Infinity : typeof options?.depth === "number" ? options.depth : 2;
        print(isError(value) ? errorText(value) : inspect(value, depth));
      },
      dirxml: log,
      table(data, columns) {
        if (data === null || typeof data !== "object") return log(data);
        print(tableText(data, columns));
      },
      assert(condition, ...values) {
        if (condition) return;
        if (typeof values[0] === "string") values[0] = "Assertion failed: " + values[0];
        else values.unshift("Assertion failed");
        log(...values);
      },
      count(name) {
        const key = label(name);
        const count = (counts.get(key) ?? 0) + 1;
        counts.set(key, count);
        print(key + ": " + count);
      },
      countReset(name) {
        const key = label(name);
        if (!counts.delete(key)) print("Warning: Count for '" + key + "' does not exist");
      },
      group(...values) {
        if (values.length) log(...values);
        prefix += "  ";
      },
      groupCollapsed(...values) {
        if (values.length) log(...values);
        prefix += "  ";
      },
      groupEnd() {
        prefix = prefix.slice(2);
      },
      time(name) {
        const key = label(name);
        if (timers.has(key)) return print("Warning: Label '" + key + "' already exists for console.time()");
        timers.set(key, now());
      },
      timeLog(name, ...values) {
        const key = label(name);
        if (!timers.has(key)) return print("Warning: No such label '" + key + "' for console.timeLog()");
        print(key + ": " + elapsed(timers.get(key)) + (values.length ? " " + format(values) : ""));
      },
      timeEnd(name) {
        const key = label(name);
        if (!timers.has(key)) return print("Warning: No such label '" + key + "' for console.timeEnd()");
        print(key + ": " + elapsed(timers.get(key)));
        timers.delete(key);
      },
      clear() {},
    });
  }
  globalThis.console = createConsole(value => globalThis.text(value));
})();
