# FLUX v1.2.0 — release assets (not committed to git)

Binaries are published as **GitHub Release `v1.2.0`** assets, not as files in
this repository. They are too large / binary for the text-only snapshot
upload path, and release assets are the correct distribution channel for
installable APKs/AABs.

| Asset | Size | SHA-256 |
|---|---|---|
| `FluxApp-1.2.0-debug.apk` | 17,055,736 B | `7c1b633c5f9a9ed0d6fba1a4f518bf4632b100c2291111b06d2fefd5ac366590` |
| `FluxApp-1.2.0-release.apk` | 1,541,738 B | `5caa698baeb70afa1a5b5f0b267b2f054bb7ce93f55c1edc401a4acfec93d082` |
| `FluxApp-1.2.0-release.aab` | 3,691,159 B | `f1235aacb5411a12bbad9df02f1896762e1027489cab94b968a9761297f3f7a1` |

Full hashes: `SHA256SUMS.txt` at the repo root. Verify after download:
`sha256sum FluxApp-1.2.0-*.apk FluxApp-1.2.0-*.aab`.

- Package: `com.flux.nyc`, versionCode 4, versionName `1.2.0`, minSdk 26, targetSdk 34.
- Signed with the FLUX **dev** keystore only — re-sign before Play. Upgrades
  1.0.x–1.1.0 in place (same cert).
- Debug APK is the safe evaluation install. The R8-minified release build
  was **not runtime-tested** (no KVM/emulator on the build host) — see
  `docs/VALIDATION.md` v1.2.0 addendum.
- Android source is **not** in this packet — only the built binaries,
  backend source (`backend/`), and docs. Do not claim the repo contains
  the full Android source until `android/` is added.

Release notes for `v1.2.0` should use `PACKET_CONTENTS.md` (venue expansion
82 → 108, R8 −87% release APK, backend 31/31 Jest, Android 29/29 unit tests)
plus the honest-status caveats in `docs/VALIDATION.md`.
