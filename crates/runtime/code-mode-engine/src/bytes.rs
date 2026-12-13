use std::{
    collections::BTreeMap,
    sync::{
        Arc, OnceLock,
        atomic::{AtomicU64, Ordering},
    },
    time::Duration,
};

use nanocode_sync::{Atom, Slot};

use nanocode_platform::Instant;

struct Buffer {
    at: Instant,
    bytes: Slot<Vec<u8>>,
}

static BUFFERS: OnceLock<Atom<BTreeMap<u64, Arc<Buffer>>>> = OnceLock::new();
const UNCLAIMED: Duration = Duration::from_secs(600);
static NEXT: AtomicU64 = AtomicU64::new(1);

fn buffers() -> &'static Atom<BTreeMap<u64, Arc<Buffer>>> {
    BUFFERS.get_or_init(Atom::default)
}

pub fn put(bytes: Vec<u8>) -> u64 {
    let id = NEXT.fetch_add(1, Ordering::Relaxed);
    let buffer = Arc::new(Buffer {
        at: nanocode_platform::now(),
        bytes: Slot::new(Some(bytes)),
    });
    buffers().update(|buffers| {
        buffers.retain(|_, buffer| nanocode_platform::elapsed(buffer.at) < UNCLAIMED);
        buffers.insert(id, Arc::clone(&buffer));
    });
    id
}

pub fn take(id: u64) -> Option<Vec<u8>> {
    buffers()
        .update(|buffers| buffers.remove(&id))?
        .bytes
        .take()
}
