# RawTalk

RawTalk is a one-to-one desktop chat for people on the same network or a routed VPN. One person creates a short-lived invitation. The other pastes it. No accounts, relay server or chat archive are required.

![RawTalk conversation with timestamps and message delivery checks](docs/screenshots/after-chat.png)

## Start a chat

1. Open **RawTalk** on both computers. To try it on one PC, open the executable twice.
2. In the first window, choose **Host** and enter a nickname. Under **Network settings**, pick the adapter that can reach the other computer. For two local windows, select **127.0.0.1 · This PC**. A summary above the field will read **This computer only**.
3. Choose **Create invite**. Once the port is listening, select **Copy invite**. Share it through a trusted private channel and leave the host window open.
4. In the second window, choose **Join**, enter a nickname, paste the entire invitation and select **Join chat**. **Enter separately** also accepts an address and key.
5. Send with **Enter** or the arrow button. **Shift+Enter** inserts a new line. One check means sent. Two mean the other app received the message. Either person can end the session.

**Reply with a quote.** Hover over a message and choose the reply arrow. With a keyboard, focus **Messages** and press **Tab** to reach the newest reply button. Move between messages with **Up** and **Down**, then press **Enter**. **Esc** removes the quote and keeps the draft. A quote includes up to 120 characters of the original text in your encrypted message. The excerpt, prefix and line break count toward the 2,000-character limit. Anyone can type a quote manually, so its contents do not verify who said it.

An unused invitation expires after ten minutes. **New invite** invalidates the previous key. If the port is busy, change it on the host and send the new invitation. If the guest cannot connect, check the selected interface, routing and the host's firewall rules for the trusted network. Guest Wi-Fi can isolate clients. RawTalk does not traverse NAT or provide a public relay.

**F1** opens help. **Ctrl+,** opens appearance settings. Use the arrow keys on the Host and Join tabs, **Tab** to move between controls and **Esc** to dismiss a dialog. Choose Obsidian, Phosphor or Snowfall. The preference uses the original `rawtalk-theme` storage key.

## Privacy and limits

- Both copies must support the RawTalk/1 protocol. The address format remains `IP:port | key`, with brackets around IPv6. The prototype's six-character keys never authenticated a working network session. Create a new invitation in this version.
- RawTalk creates a random 32-byte secret and uses the `snow` implementation of `Noise_NNpsk0_25519_ChaChaPoly_BLAKE2s` over TCP. Peer names, text, typing signals and acknowledgments travel inside the established channel. Both devices see the peer's network address. Network observers can see connection metadata.
- Anyone with the invitation can join first or impersonate a participant. Verify identity separately. A nickname is a display label. The protocol implementation has not had an independent security audit.
- Each window keeps the most recent 500 messages in memory. Ending or losing the session clears the conversation. RawTalk saves the theme, and keeps the host's last selected network and port only for that app run. It cannot erase another person's copies, screenshots, clipboard history or operating-system artifacts.
- Nicknames accept up to 32 Unicode code points. The message limit is 2,000. Control characters are rejected except for message line breaks and tabs.

## Develop on Windows

This checkout was tested on x64 Windows with Bun 1.4.0, Rust 1.99.0 (MSVC), the Visual Studio C++ build tools, Windows SDK and WebView2. Use a PowerShell window at the repository root.

```powershell
bun.cmd install --frozen-lockfile
bun.cmd run tauri dev
```

`bun.cmd run dev` alone starts the Vite frontend. Real network commands and native window controls require Tauri.

## Check and package

```powershell
bun.cmd run format:check
bun.cmd run test
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets --locked -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml --locked
bun.cmd run tauri build -- --locked
```

The optimized executable is `src-tauri\target\release\rawtalk.exe`. The Windows MSI and NSIS installers are under `src-tauri\target\release\bundle`. The local builds are unsigned. WebView2 is required to run the executable. For the Windows handoff, double-click `RawTalk.exe` in the extracted portable folder. The optional installers are separate from the portable ZIP.

For desktop tests, use Python 3.12 with Playwright 1.64.0 in a virtual environment. The suite uses the installed WebView2 runtime. It starts disposable local clients and never needs a real guest.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install playwright==1.64.0
.\.venv\Scripts\python.exe -X utf8 tests\workflows.py
```

Append `--capture` to refresh the after screenshots or `--history` to exercise the 500-message boundary across two clients. The equivalent shortcut with the Python environment activated is `bun.cmd run test:desktop`.

Use `bun.cmd run icons` to regenerate desktop icons from `src-tauri/icons/logo.svg`. After dependency changes, build once to populate the local Cargo cache, run `bun.cmd run notices` and rebuild the installers with the refreshed notices.

See the [website](https://razee4315.github.io/RawTalk/), [MIT license](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.txt).
