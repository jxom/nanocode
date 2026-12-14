# Code Mode execution engine

`EmbeddedHost` runs JavaScript cells with zembed on native and WASM hosts.
The default `builtins` feature selects zembed's Node library, which includes
Web APIs. Nanocode adds its tool, content and journal helpers to the image.
Without `builtins`, the image includes only console and UTF-8 helpers alongside
Nanocode's scripts.

`start_cell` starts a fresh context with tool definitions and stored JSON values.
`read_event` yields tool calls, content, notifications, explicit yields, completion
or script failure. `send_tool_result` resolves or rejects a nested tool call.

Each active cell keeps its zembed `Os` alive across pauses and tool calls.
The OS caps the guest heap at 64 MiB and fuel at 10 billion units.
Nanocode can lower both limits and supplies random bytes through the sandbox.
Journal replay uses recorded bytes, clock readings and random numbers in the
original order. The Node library grants no network or host filesystem access by
default. `with_workspace` connects Node filesystem calls to a synchronous provider
under one virtual root. The provider must confine symlinks to that root.
