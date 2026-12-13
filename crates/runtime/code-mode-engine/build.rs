use std::{env, fs, io, path::PathBuf, process::Command};

fn main() -> io::Result<()> {
    let out = PathBuf::from(env::var_os("OUT_DIR").ok_or_else(|| io::Error::other("OUT_DIR"))?);
    let root = env::var_os("DEP_ZEMBED_ROOT").ok_or_else(|| io::Error::other("DEP_ZEMBED_ROOT"))?;
    let mut script = String::from("(() => {\n'use strict';\n");
    let mut files = vec![
        "utf8", "console", "values", "copy", "install", "journal", "start",
    ];
    if cfg!(feature = "builtins") {
        files.extend([
            "noble/crypto",
            "web",
            "bytes",
            "buffer",
            "host",
            "events",
            "process",
            "path",
            "fs",
            "util",
            "assert",
            "child-process",
            "crypto",
            "module",
            "os",
            "querystring",
            "string-decoder",
            "timers",
            "timers-promises",
            "url",
            "zlib",
            "globals",
        ]);
    }
    for file in files {
        script.push_str(&fs::read_to_string(format!("src/image/{file}.js"))?);
        script.push('\n');
    }
    script.push_str("})();\n");
    let image = out.join("nanocode.js");
    fs::write(&image, script)?;
    let mut zig = Command::new("zig");
    zig.current_dir(root)
        .args(["build", "rust", "-Dimage-contract=nanocode"]);
    if env::var("TARGET").as_deref() == Ok("wasm32-unknown-unknown") {
        zig.args(["-Dtarget=wasm32-freestanding", "-Doptimize=ReleaseSmall"]);
    } else if env::var_os("HOST") == env::var_os("TARGET") {
        zig.arg("-Doptimize=ReleaseSafe");
    } else {
        return Err(io::Error::other("unsupported zembed target"));
    }
    let status = zig
        .arg(format!("-Dimage-script={}", image.display()))
        .arg("--prefix")
        .arg(&out)
        .status()?;
    if !status.success() {
        return Err(io::Error::other("could not build Nanocode's zembed image"));
    }
    println!("cargo:rerun-if-changed=src/image");
    println!(
        "cargo:rustc-link-search=native={}",
        out.join("lib").display()
    );
    println!("cargo:rustc-link-lib=static=zembed");
    Ok(())
}
