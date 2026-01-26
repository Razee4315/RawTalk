# RawTalk

<div align="center">

<img src="logo.svg" alt="RawTalk Logo" width="120" />

**Ephemeral. Encrypted. Direct.**

A privacy-first peer-to-peer chat application with end-to-end encryption.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Tauri](https://img.shields.io/badge/Tauri-2.0-blue.svg)](https://tauri.app/)
[![React](https://img.shields.io/badge/React-19-61dafb.svg)](https://reactjs.org/)

</div>

## Screenshots

<table>
  <tr>
    <td width="50%">
      <img src="rawtalk/screenshot/home.png" alt="Home Screen" width="100%" />
      <p align="center"><strong>Home Screen</strong></p>
    </td>
    <td width="50%">
      <img src="rawtalk/screenshot/Session_create.png" alt="Host Session" width="100%" />
      <p align="center"><strong>Host Session</strong></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="rawtalk/screenshot/session_join.png" alt="Join Session" width="100%" />
      <p align="center"><strong>Join Session</strong></p>
    </td>
    <td width="50%">
      <img src="rawtalk/screenshot/chat.png" alt="Chat View" width="100%" />
      <p align="center"><strong>Chat View</strong></p>
    </td>
  </tr>
</table>

## Features

- **Peer-to-Peer**: Direct connection between users, no servers involved
- **End-to-End Encryption**: Messages are encrypted before leaving your device
- **No History**: Messages exist only in memory, nothing is stored
- **Beautiful UI**: Native desktop feel with 3 stunning themes
- **Nicknames**: Display names for easy message identification
- **Cross-Platform**: Built with Tauri for Windows, macOS, and Linux
- **Native Performance**: Rust backend for blazing-fast operations

## Themes

Choose from 3 carefully crafted themes:

- **Obsidian** (Default): Deep dark with cyan accents
- **Phosphor**: Terminal green matrix style
- **Snowfall**: Clean light mode

## Installation

### Download Pre-built Binary

Download the latest release for your platform from the [Releases](https://github.com/Razee4315/RawTalk/releases) page.

### Build from Source

**Prerequisites:**
- [Rust](https://www.rust-lang.org/tools/install) (latest stable)
- [Node.js](https://nodejs.org/) 18+ or [Bun](https://bun.sh/)
- Platform-specific dependencies for Tauri ([see docs](https://tauri.app/v2/guides/prerequisites/))

**Steps:**

```bash
# Clone the repository
git clone https://github.com/Razee4315/RawTalk.git
cd RawTalk/rawtalk

# Install dependencies
bun install

# Run in development mode
bun run tauri dev

# Build for production
bun run tauri build
```

## Usage

1. **Launch** the application
2. **Choose Role**:
   - **Host**: Create a new session and share the connection info with your peer
   - **Join**: Enter the host's IP, port, and shared secret to connect
3. **Enter Nickname**: Set your display name for the chat
4. **Chat**: Send encrypted messages directly to your peer
5. **Disconnect**: End the session when done — no traces left

> 💡 **Tip**: The host needs to share their IP:Port and Secret with the joiner through a secure channel.

## How It Works

1. **Host** creates a session on a specified port with a shared secret
2. **Joiner** connects using the host's IP, port, and secret
3. **Encryption** handshake establishes a secure channel
4. **Messages** are encrypted end-to-end — only the sender and receiver can read them
5. **Session ends** — all messages are gone forever

## Tech Stack

- **Frontend**: React 19 + TypeScript + Vite
- **Backend**: Rust + Tauri 2.0
- **Styling**: Custom CSS with 3-theme design system
- **Fonts**: Geist (body), JetBrains Mono (monospace)

## Project Structure

```
RawTalk/
├── rawtalk/
│   ├── src/                    # React frontend
│   │   ├── components/         # UI components
│   │   ├── hooks/              # React hooks
│   │   ├── views/              # Page views
│   │   ├── styles/             # CSS design system
│   │   └── lib/                # Types and utilities
│   ├── src-tauri/              # Rust backend
│   │   ├── src/                # Rust source code
│   │   └── icons/              # Application icons
│   └── screenshot/             # App screenshots
└── logo.svg                    # App logo
```

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Disclaimer

This application is designed for private, ephemeral communication. While it uses encryption, it is provided as-is without warranty. Use responsibly and in accordance with local laws.

---

<div align="center">

Made with ⚡ by [Saqlain Abbas](https://github.com/Razee4315)

**No history. No logs. No trace.**

</div>
