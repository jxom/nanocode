use std::{env, fs, path::PathBuf};

#[expect(dead_code, reason = "the build script only packs the image")]
#[path = "src/image.rs"]
mod image;

fn main() {
    if env::var("CARGO_CFG_TARGET_FAMILY").as_deref() != Ok("wasm") {
        return;
    }
    println!("cargo:rerun-if-changed=src/image.rs");
    let packed = image::pack(djs_embed::base_image())
        .unwrap_or_else(|error| panic!("the djs base image did not pack: {error}"));
    let out = PathBuf::from(env::var_os("OUT_DIR").expect("OUT_DIR")).join("djs-base.deflate");
    fs::write(&out, packed).unwrap_or_else(|error| panic!("{}: {error}", out.display()));
}
