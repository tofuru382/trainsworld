#!/bin/bash
set -Eeuo pipefail
cd "$(dirname "$0")"
ROOT="$PWD"
export PATH="$HOME/.cargo/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
mkdir -p "$ROOT/work" "$ROOT/output"
LOG="$ROOT/work/build.log"
exec > >(tee "$LOG") 2>&1
trap 'echo "Build failed. Log: $LOG"' ERR
[[ "$(uname -s)" == Darwin ]] || { echo "macOS required"; exit 1; }
for c in git node npm rustup cargo wasm-pack; do command -v "$c" >/dev/null || { echo "Missing: $c"; exit 1; }; done
case "$(uname -m)" in arm64) ARCH=arm64;; x86_64) ARCH=x64;; *) exit 1;; esac
SOURCE="$ROOT/work/upstream"
if [[ ! -d "$SOURCE/.git" ]]; then
  git init "$SOURCE"
  git -C "$SOURCE" remote add origin https://github.com/circularsquare/trainsworld.git
  git -C "$SOURCE" fetch --depth 1 origin "${UPSTREAM_REF:-main}"
  git -C "$SOURCE" checkout --detach FETCH_HEAD
fi
git -C "$SOURCE" rev-parse HEAD | tee "$ROOT/work/upstream-commit.txt"
rustup target add wasm32-unknown-unknown
APP="$SOURCE/trainworld/app"
node "$ROOT/patch-game.cjs" "$APP"
cp "$ROOT/native/metadata.rs" "$SOURCE/trainworld/sim/src/bin/railworld_metadata.rs"
git -C "$SOURCE" add -N trainworld/sim/src/bin/railworld_metadata.rs
(cd "$SOURCE/trainworld/sim"; cargo build --release --features demand --bin railworld_metadata)
(cd "$SOURCE/trainworld/sim"; cargo test --lib --profile agent track::save::tests)
(cd "$SOURCE/trainworld/sim"; cargo test --lib --features demand --profile agent mac_parallel_skims_match_serial; cargo test --lib --features demand --profile agent lanes_match_the_scalar_exp_and_ln_to_the_bit)
(cd "$SOURCE/trainworld/sim"; cargo test --lib --features demand --profile agent mac_csr_matches_stable_sort; cargo test --lib --features demand --profile agent demand::kernel::tests; cargo test --lib --profile agent track::timing)
(cd "$SOURCE/trainworld/sim"; cargo test --lib --features demand --profile agent mac_rpc_columns_match_local)
node "$SOURCE/trainworld/checks/t3373-plan.mjs"
node "$SOURCE/trainworld/checks/t3373-sums.mjs"
node "$SOURCE/trainworld/checks/mac-shared-demand.mjs"
git -C "$SOURCE" add -N trainworld/app/src/workers/macSharedDemand.ts trainworld/checks/mac-shared-demand.mjs
cd "$APP"
if [[ -f package-lock.json ]]; then npm ci; else npm install; fi
npm run build
[[ -f dist/index.html ]]
STAGE=$(mktemp -d "$ROOT/work/stage.XXXXXX")
cp -R "$ROOT/desktop/." "$STAGE/"
cp "$SOURCE/trainworld/sim/target/release/railworld_metadata" "$STAGE/railworld-metadata"
chmod 755 "$STAGE/railworld-metadata"
codesign --force --sign - "$STAGE/railworld-metadata"
cp -R dist "$STAGE/game"
cp "$SOURCE/trainworld/data-version.txt" "$STAGE/data-version.txt"
cp "$SOURCE/LICENSE" "$STAGE/LICENSE"
if [[ -f "$SOURCE/NOTICE.md" ]]; then cp "$SOURCE/NOTICE.md" "$STAGE/UPSTREAM-NOTICE.md"; fi
cp "$ROOT/work/upstream-commit.txt" "$STAGE/upstream-commit.txt"
cp "$ROOT/patch-game.cjs" "$STAGE/patch-game.cjs"
BUILDER="$ROOT/work/packager"
mkdir -p "$BUILDER"
cd "$BUILDER"
if [[ ! -f package.json ]]; then npm init -y; fi
if [[ ! -x node_modules/.bin/electron-packager ]]; then npm install --save-exact electron @electron/packager; fi
EV=$(node -p 'require("electron/package.json").version')
DEST="$ROOT/output/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$DEST"
"$BUILDER/node_modules/.bin/electron-packager" "$STAGE" RailWorldMac --platform=darwin --arch="$ARCH" --electron-version="$EV" --app-bundle-id=local.railworld.mac --out="$DEST" --no-prune
APP_PATH="$DEST/RailWorldMac-darwin-$ARCH/RailWorldMac.app"
[[ -d "$APP_PATH" ]]
codesign --force --deep --sign - "$APP_PATH"
codesign --verify --deep --strict "$APP_PATH"
DMG_DIR=$(mktemp -d "$ROOT/work/dmg.XXXXXX")
ditto "$APP_PATH" "$DMG_DIR/RailWorldMac.app"
ln -s /Applications "$DMG_DIR/Applications"
DMG="$ROOT/output/RailWorldMac-0.8.0-$ARCH.dmg"
hdiutil create -volname 'RailWorld Mac' -srcfolder "$DMG_DIR" -format UDZO -ov "$DMG"
hdiutil verify "$DMG"
SRC_DIR=$(mktemp -d "$ROOT/work/source.XXXXXX")
mkdir -p "$SRC_DIR/upstream" "$SRC_DIR/wrapper"
git -C "$SOURCE" archive HEAD | tar -xf - -C "$SRC_DIR/upstream"
git -C "$SOURCE" diff --binary > "$SRC_DIR/upstream.patch"
cp -R "$ROOT/desktop" "$ROOT/native" "$ROOT/.github" "$ROOT/Build.command" "$ROOT/patch-game.cjs" "$ROOT/test-server.cjs" "$ROOT/README.md" "$SRC_DIR/wrapper/"
cp "$ROOT/work/upstream-commit.txt" "$SRC_DIR/"
cp "$BUILDER/package.json" "$BUILDER/package-lock.json" "$SRC_DIR/"
if [[ -f "$APP/package-lock.json" ]]; then cp "$APP/package-lock.json" "$SRC_DIR/game-package-lock.json"; fi
tar -czf "$ROOT/output/RailWorldMac-source-$ARCH.tar.gz" -C "$SRC_DIR" .
(cd "$ROOT/output"; shasum -a 256 "$(basename "$DMG")" > "$(basename "$DMG").sha256")
echo "Complete: $DMG"
