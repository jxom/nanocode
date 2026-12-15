# Code Mode

`engine::EmbeddedHost` runs JavaScript cells with zembed on native and WASM hosts.
Native builds and the `local-cells-builtins` feature select zembed's Node
library, which includes Web APIs. Nanocode adds its tool, content and journal helpers to the image.
Without it, the image includes only console and UTF-8 helpers alongside
Nanocode's scripts.

`start_cell` starts a fresh context with tool definitions and stored JSON values.
`read_event` yields tool calls, content, notifications, explicit yields, completion
or script failure. `send_tool_result` resolves or rejects a nested tool call.

Each active cell keeps its zembed `Sandbox` alive across pauses and tool calls.
The sandbox caps the guest heap at 64 MiB and fuel at 10 billion units.
Nanocode can lower both limits. On WASM it supplies the sandbox's random source.
Journal replay uses recorded bytes, clock readings and random numbers in the
original order. The Node library grants no network or host filesystem access by
default. `with_workspace` serves Node filesystem calls from a zembed storage
backend (`backend::Backend`) shown at one virtual root.

With the Node library, a prelude can call `callSync('ws', request)` under the same root.
The first access to Intl, Temporal or a locale method in each cell loads the
locale scripts. They use the cell's heap and fuel and supply a subset of CLDR
locales. The image also supports guest WebAssembly and single-agent Atomics.

`host.grant_bytes(bytes::put(data))` grants the next cell one external buffer.
Transfers go through a synchronous zembed tool.
Pass the ID to the script to read it with `__nanocodeBytes.take(id)` or
`__nanocodeBytes.text(id)`. A second read fails. For the reverse direction,
return the ID from `__nanocodeBytes.put(buffer)` and call `bytes::take(id)` in Rust.
