//! Versioned, length-delimited Noise transport. No plaintext application frames.
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use futures_util::{SinkExt, StreamExt};
use serde::{Deserialize, Serialize};
use snow::{Builder, TransportState};
use std::{net::SocketAddr, time::Duration};
use tokio::{io::AsyncWriteExt, net::TcpStream, time::timeout};
use tokio_util::codec::{Framed, LengthDelimitedCodec};
use zeroize::Zeroizing;

pub type Result<T> = std::result::Result<T, &'static str>;
pub type Key = Zeroizing<[u8; 32]>;
const PROTOCOL: &str = "Noise_NNpsk0_25519_ChaChaPoly_BLAKE2s";
const VERSION: &[u8] = b"RawTalk/1";
const MAX_FRAME: usize = 16 * 1024;
const MAX_HANDSHAKE: usize = 128;
pub const BAD_KEY: &str = "Couldn’t verify this invite. Ask the host for a fresh copy.";
const LOST: &str = "Connection lost. Start a new session to reconnect.";
const INVALID: &str = "The other app sent invalid data. Start a new session.";

pub fn new_key() -> Result<Key> {
    let mut bytes = Zeroizing::new([0u8; 32]);
    getrandom::fill(bytes.as_mut())
        .map_err(|_| "Couldn’t create a secure invitation. Try again.")?;
    Ok(bytes)
}

pub fn encode_key(key: &Key) -> String {
    URL_SAFE_NO_PAD.encode(key.as_ref())
}

pub fn parse_key(value: &str) -> Result<Key> {
    let mut key = Zeroizing::new([0u8; 32]);
    if value.len() != 43 || URL_SAFE_NO_PAD.decode_slice(value, key.as_mut()) != Ok(32) {
        return Err("Paste the entire case-sensitive invite, including the key.");
    }
    Ok(key)
}

pub fn valid_name(name: &str) -> bool {
    name == name.trim()
        && name.chars().count() <= 32
        && name
            .chars()
            .any(|c| !c.is_whitespace() && !matches!(c, '\u{200b}'..='\u{200f}' | '\u{feff}'))
        && !name.chars().any(|c| {
            c.is_control() || matches!(c, '\u{2028}'..='\u{202e}' | '\u{2066}'..='\u{2069}')
        })
}

pub fn valid_message(text: &str) -> bool {
    !text.trim().is_empty()
        && text.chars().count() <= 2000
        && !text
            .chars()
            .any(|c| c.is_control() && !matches!(c, '\n' | '\r' | '\t'))
}

#[derive(Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase", deny_unknown_fields)]
pub enum Packet {
    Hello { name: String },
    Message { id: u32, text: String },
    Delivered { id: u32 },
    Typing { active: bool },
    Heartbeat,
    Goodbye,
}

type Frames = Framed<TcpStream, LengthDelimitedCodec>;

pub struct Link {
    frames: Frames,
    noise: TransportState,
    pub peer: SocketAddr,
}

impl Link {
    // Only empty handshake payloads are permitted. Both names travel later,
    // after ephemeral key exchange, inside encrypted transport packets.
    pub async fn establish(stream: TcpStream, key: &Key, initiator: bool) -> Result<Self> {
        let peer = stream.peer_addr().map_err(|_| LOST)?;
        stream.set_nodelay(true).map_err(|_| LOST)?;
        let mut frames = LengthDelimitedCodec::builder()
            .length_field_length(2)
            .max_frame_length(MAX_HANDSHAKE)
            .new_framed(stream);
        let params = PROTOCOL.parse().map_err(|_| INVALID)?;
        let builder = Builder::new(params)
            .prologue(VERSION)
            .and_then(|b| b.psk(0, key))
            .map_err(|_| INVALID)?;
        let mut hs = if initiator {
            builder.build_initiator()
        } else {
            builder.build_responder()
        }
        .map_err(|_| INVALID)?;
        let mut buf = [0u8; MAX_HANDSHAKE];
        while !hs.is_handshake_finished() {
            if hs.is_my_turn() {
                let n = hs.write_message(&[], &mut buf).map_err(|_| BAD_KEY)?;
                frames.send(&buf[..n]).await.map_err(|_| BAD_KEY)?;
            } else {
                let input = frames.next().await.ok_or(BAD_KEY)?.map_err(|_| BAD_KEY)?;
                if hs.read_message(&input, &mut buf).map_err(|_| BAD_KEY)? != 0 {
                    return Err(BAD_KEY);
                }
            }
        }
        frames.codec_mut().set_max_frame_length(MAX_FRAME);
        let noise = hs.into_transport_mode().map_err(|_| BAD_KEY)?;
        Ok(Self {
            frames,
            noise,
            peer,
        })
    }

    pub async fn send(&mut self, packet: Packet) -> Result<()> {
        let bytes = Zeroizing::new(serde_json::to_vec(&packet).map_err(|_| INVALID)?);
        if bytes.len() > MAX_FRAME - 16 {
            return Err(INVALID);
        }
        let mut ciphertext = vec![0; bytes.len() + 16];
        let n = self
            .noise
            .write_message(&bytes, &mut ciphertext)
            .map_err(|_| INVALID)?;
        ciphertext.truncate(n);
        timeout(
            Duration::from_secs(5),
            self.frames.send(ciphertext.as_slice()),
        )
        .await
        .map_err(|_| LOST)?
        .map_err(|_| LOST)
    }

    // Framed keeps partial bytes across select! cancellations. There are
    // no suspension points between consuming a frame and advancing Noise.
    pub async fn receive(&mut self) -> Result<Packet> {
        let input = self.frames.next().await.ok_or(LOST)?.map_err(|_| LOST)?;
        if input.len() <= 16 {
            return Err(INVALID);
        }
        let mut clear = Zeroizing::new(vec![0u8; input.len()]);
        let n = self
            .noise
            .read_message(&input, &mut clear)
            .map_err(|_| INVALID)?;
        serde_json::from_slice(&clear[..n]).map_err(|_| INVALID)
    }

    pub async fn finish(&mut self) -> Result<()> {
        self.send(Packet::Goodbye).await?;
        // Half-close, then drain in-flight frames until the peer closes.
        // Dropping a socket with unread data can reset it on Windows.
        self.frames.get_mut().shutdown().await.map_err(|_| LOST)?;
        while let Some(Ok(_)) = self.frames.next().await {}
        Ok(())
    }

    pub async fn peer_name(&mut self) -> Result<String> {
        match self.receive().await? {
            Packet::Hello { name } if valid_name(&name) => Ok(name),
            _ => Err(BAD_KEY),
        }
    }
}
