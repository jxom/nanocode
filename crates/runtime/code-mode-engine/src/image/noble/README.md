The image bundles SHA-1 and SHA-2 from `@noble/hashes` 1.8.0 and ChaCha20 from `@noble/ciphers` 1.3.0. Both packages use the MIT license. Cargo needs no JavaScript package manager.

Rebuild from the workspace root with Node and npm:

```sh
# Bundle just the algorithms the Web and Node globals use.
mkdir -p output/image-tools
npm install --prefix output/image-tools esbuild@0.27.2 @noble/hashes@1.8.0 @noble/ciphers@1.3.0
cat > output/image-tools/crypto.js <<'EOF'
export {sha1} from '@noble/hashes/legacy';
export {sha384,sha512} from '@noble/hashes/sha2';
export {chacha20} from '@noble/ciphers/chacha';
EOF
dest=crates/runtime/code-mode-engine/src/image/noble
output/image-tools/node_modules/.bin/esbuild output/image-tools/crypto.js \
  --bundle --format=iife --global-name=noble --legal-comments=none --outfile="$dest/crypto.js"
for name in hashes ciphers; do
  cp "output/image-tools/node_modules/@noble/$name/LICENSE" "$dest/LICENSE-$name"
done
```
