mod audio;
pub mod bytes;
mod cell;
#[cfg(target_family = "wasm")]
mod host;
#[cfg(not(target_family = "wasm"))]
use cell::native as host;
#[cfg(target_family = "wasm")]
#[expect(dead_code, reason = "only the build script packs the image")]
mod image;
mod memory;
mod precheck;
mod schema;
#[cfg(target_family = "wasm")]
mod setup;
pub mod sim;
mod typecheck;

pub use cell::{
    CellTools, RuntimeEvent, SnapshotStore, cell_memory, embedded_snapshot_loads, set_cell_memory,
    set_snapshot_store,
};
#[cfg(target_family = "wasm")]
pub use djs_embed::Interrupt;
#[cfg(target_family = "wasm")]
pub use host::DEFAULT_INTERRUPT_CHECKS;
#[cfg(not(target_family = "wasm"))]
pub use host::Interrupt;
pub use host::{EmbeddedHost, set_interrupt_checks, set_typecheck, typecheck_enabled};
pub use nanocode_cell_journal::{CellJournaling, JOURNAL_LIMIT_BYTES, JournalEntry, SharedJournal};
pub use typecheck::typecheck_source;
