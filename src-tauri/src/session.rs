//! One short-lived host or guest and one selected peer per window.
use crate::wire::{self, Key, Link, Packet, Result};
use serde::{Deserialize, Serialize};
use std::{
    collections::VecDeque,
    io::ErrorKind,
    net::{IpAddr, SocketAddr},
    sync::Arc,
    time::Duration,
};
use tokio::{
    net::{TcpListener, TcpStream},
    sync::{mpsc, oneshot},
    task::JoinSet,
    time::{self, timeout, Instant},
};
use zeroize::Zeroizing;

const INVITE_TTL: Duration = Duration::from_secs(600);
const HANDSHAKE_LIMIT: Duration = Duration::from_secs(6);
const WATCHDOG: Duration = Duration::from_secs(30);
const UNREACHABLE: &str =
    "Can’t reach the host. Check that they’re still waiting and you’re on the same network or VPN.";
const EXPIRED: &str = "This invite expired. Create a new one to keep waiting.";
const TIMED_OUT: &str = "Your peer stopped responding. Start a new session to reconnect.";

#[derive(Deserialize)]
#[serde(tag = "role", rename_all = "camelCase", deny_unknown_fields)]
pub enum Request {
    Host { address: SocketAddr },
    Join { address: SocketAddr, secret: String },
}

#[derive(Serialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum Event {
    Waiting {
        address: SocketAddr,
        secret: String,
        seconds: u64,
    },
    Rejected,
    Connected {
        name: String,
        address: SocketAddr,
    },
    Received {
        text: String,
    },
    Sent {
        id: u32,
    },
    Delivered {
        id: u32,
    },
    Typing {
        active: bool,
    },
    Closed {
        reason: &'static str,
    },
}

pub enum Action {
    Send { id: u32, text: String },
    Typing(bool),
}

type Notify<'a> = &'a (dyn Fn(Event) -> Result<()> + Send + Sync);

fn valid_address(address: SocketAddr) -> bool {
    let ip = address.ip().to_canonical();
    address.port() >= 1024
        && !ip.is_multicast()
        && !ip.is_unspecified()
        && !matches!(ip, IpAddr::V4(v) if v.is_broadcast())
}

async fn guest(address: SocketAddr, key: Key, name: String) -> Result<(Link, String)> {
    let socket = timeout(Duration::from_secs(8), TcpStream::connect(address))
        .await
        .map_err(|_| UNREACHABLE)?
        .map_err(|_| UNREACHABLE)?;
    timeout(HANDSHAKE_LIMIT, async {
        let mut link = Link::establish(socket, &key, true).await?;
        link.send(Packet::Hello { name }).await?;
        let peer = link.peer_name().await?;
        Ok((link, peer))
    })
    .await
    .map_err(|_| wire::BAD_KEY)?
}

async fn host(address: SocketAddr, name: String, notify: Notify<'_>) -> Result<(Link, String)> {
    let listener = TcpListener::bind(address)
        .await
        .map_err(|e| match e.kind() {
            ErrorKind::AddrInUse => "This port is busy. Choose another port in Network settings.",
            ErrorKind::PermissionDenied => {
                "This port is unavailable. Try another port in Network settings."
            }
            _ => {
                "That network address is unavailable. Refresh the address list in Network settings."
            }
        })?;
    let key = Arc::new(wire::new_key()?);
    notify(Event::Waiting {
        address,
        secret: wire::encode_key(&key),
        seconds: INVITE_TTL.as_secs(),
    })?;

    // A slow or incorrect guest must not consume a valid invitation. Limit
    // simultaneous unauthenticated work and never expose the host’s name to it.
    let mut attempts = JoinSet::new();
    let deadline = Instant::now() + INVITE_TTL;
    let mut last_warning = None;
    let (mut link, peer) = loop {
        tokio::select! {
            _ = time::sleep_until(deadline) => return Err(EXPIRED),
            socket = listener.accept(), if attempts.len() < 4 => {
                let (socket, _) = socket.map_err(|_| "Couldn’t accept a connection. Try another network.")?;
                let key = Arc::clone(&key);
                attempts.spawn(timeout(HANDSHAKE_LIMIT, async move {
                    let mut link = Link::establish(socket, &key, false).await?;
                    let peer = link.peer_name().await?;
                    Ok::<_, &'static str>((link, peer))
                }));
            }
            result = attempts.join_next(), if !attempts.is_empty() => {
                if let Some(Ok(Ok(Ok(pair)))) = result {
                    break pair;
                }
                let now = Instant::now();
                if last_warning.is_none_or(|then| now - then > Duration::from_secs(2)) {
                    notify(Event::Rejected)?;
                    last_warning = Some(now);
                }
            }
        }
    };
    drop(listener);
    drop(attempts);
    drop(key);
    link.send(Packet::Hello { name }).await?;
    Ok((link, peer))
}

async fn open(request: Request, name: String, notify: Notify<'_>) -> Result<(Link, String)> {
    if !wire::valid_name(&name) {
        return Err("Enter a nickname of up to 32 characters.");
    }
    match request {
        Request::Host { address } if valid_address(address) => host(address, name, notify).await,
        Request::Join { address, secret } if valid_address(address) => {
            let key = wire::parse_key(&Zeroizing::new(secret))?;
            guest(address, key, name).await
        }
        _ => Err("Enter a single IP address and a port from 1024 to 65535."),
    }
}

async fn chat(
    link: &mut Link,
    notify: Notify<'_>,
    mut actions: mpsc::Receiver<Action>,
) -> Result<()> {
    let period = Duration::from_secs(8);
    let mut heartbeat = time::interval_at(Instant::now() + period, period);
    heartbeat.set_missed_tick_behavior(time::MissedTickBehavior::Skip);
    let mut heard = Instant::now();
    let mut pending: VecDeque<(u32, Instant)> = VecDeque::new();
    let mut last_id = 0;
    let mut rate_window = heard;
    let mut packets = 0;
    loop {
        let deadline = pending.front().map_or(heard, |(_, time)| heard.min(*time)) + WATCHDOG;
        tokio::select! {
            _ = time::sleep_until(deadline) => return Err(TIMED_OUT),
            _ = heartbeat.tick() => link.send(Packet::Heartbeat).await?,
            action = actions.recv() => match action {
                None => return Ok(()),
                Some(Action::Send { id, text }) => {
                    if pending.len() >= 64 {
                        return Err(TIMED_OUT);
                    }
                    link.send(Packet::Message { id, text }).await?;
                    pending.push_back((id, Instant::now()));
                    notify(Event::Sent { id })?;
                }
                Some(Action::Typing(active)) => link.send(Packet::Typing { active }).await?,
            },
            packet = link.receive() => {
                heard = Instant::now();
                if heard - rate_window >= Duration::from_secs(1) {
                    rate_window = heard;
                    packets = 0;
                }
                packets += 1;
                if packets > 120 {
                    return Err("Too many incoming updates. The session was closed.");
                }
                match packet? {
                    Packet::Message { id, text } if id > last_id && wire::valid_message(&text) => {
                        last_id = id;
                        notify(Event::Received { text })?;
                        // A receipt means the peer app accepted it, never that it was read.
                        link.send(Packet::Delivered { id }).await?;
                    }
                    Packet::Delivered { id } if pending.front().is_some_and(|(sent, _)| *sent == id) => {
                        pending.pop_front();
                        notify(Event::Delivered { id })?;
                    }
                    Packet::Typing { active } => notify(Event::Typing { active })?,
                    Packet::Heartbeat => {}
                    Packet::Goodbye => return Ok(()),
                    _ => return Err("The peer sent an unexpected update. The chat was closed."),
                }
            }
        }
    }
}

pub async fn run(
    request: Request,
    name: String,
    actions: mpsc::Receiver<Action>,
    mut stop: oneshot::Receiver<()>,
    notify: Notify<'_>,
) -> Result<()> {
    let (mut link, name) = tokio::select! {
        biased;
        _ = &mut stop => return Ok(()),
        result = open(request, name, notify) => result?,
    };
    notify(Event::Connected {
        name,
        address: link.peer,
    })?;
    tokio::select! {
        biased;
        _ = stop => {
            let _ = timeout(Duration::from_millis(300), link.finish()).await;
            Ok(())
        },
        result = chat(&mut link, notify, actions) => result,
    }
}
