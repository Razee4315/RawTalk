use crate::{
    session::{self, Action, Event, Request},
    wire::{self, Result},
    Sessions,
};
use std::{net::SocketAddr, time::Duration};
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::{TcpListener, TcpStream},
    sync::{mpsc, oneshot},
    task::JoinHandle,
    time::timeout,
};

struct Client {
    output: mpsc::UnboundedReceiver<Event>,
    input: mpsc::Sender<Action>,
    stop: oneshot::Sender<()>,
    result: JoinHandle<Result<()>>,
}

impl Client {
    fn launch(request: Request, name: &str) -> Self {
        let (events, output) = mpsc::unbounded_channel();
        let (input, actions) = mpsc::channel(32);
        let (stop, cancelled) = oneshot::channel();
        let nickname = name.to_owned();
        let result = tokio::spawn(async move {
            session::run(request, nickname, actions, cancelled, &|e| {
                events.send(e).map_err(|_| "gone")
            })
            .await
        });
        Self {
            output,
            input,
            stop,
            result,
        }
    }

    async fn host() -> (Self, SocketAddr, String) {
        let address = localhost().await.local_addr().unwrap();
        let mut host = Self::launch(Request::Host { address }, "Mira");
        let Event::Waiting {
            secret,
            seconds,
            address: bound,
        } = host.next().await
        else {
            panic!("expected a waiting host")
        };
        assert_eq!(address, bound);
        assert_eq!(seconds, 600);
        (host, address, secret)
    }

    fn join(address: SocketAddr, secret: String) -> Self {
        Self::launch(Request::Join { address, secret }, "سارہ")
    }

    async fn next(&mut self) -> Event {
        timeout(Duration::from_secs(5), self.output.recv())
            .await
            .expect("event timed out")
            .expect("session ended early")
    }

    async fn finish(self) -> Result<()> {
        timeout(Duration::from_secs(10), self.result)
            .await
            .unwrap()
            .unwrap()
    }
}

async fn localhost() -> TcpListener {
    TcpListener::bind("127.0.0.1:0").await.unwrap()
}

#[test]
fn only_full_case_sensitive_keys_round_trip() {
    let first = wire::new_key().unwrap();
    let encoded = wire::encode_key(&first);
    assert_eq!(encoded.len(), 43);
    assert!(wire::parse_key(&encoded).unwrap() == first);
    assert!(wire::new_key().unwrap() != first);
    for bad in ["ABC123", "", &encoded[..42], &"!".repeat(43)] {
        assert!(wire::parse_key(bad).is_err());
    }
}

#[test]
fn native_limits_match_webview_unicode_counts() {
    assert!(wire::valid_name("Ána 💬"));
    assert!(wire::valid_name("سارہ"));
    assert!(wire::valid_name(&"🎈".repeat(32)));
    assert!(!wire::valid_name(&"🎈".repeat(33)));
    for bad in [
        "",
        " ",
        "\u{200b}",
        "bad\nname",
        "ab\u{202e}cd",
        &"a".repeat(33),
    ] {
        assert!(!wire::valid_name(bad));
    }
    assert!(wire::valid_message(&"🪁".repeat(2000)));
    assert!(wire::valid_message("a\nb\tc"));
    assert!(!wire::valid_message(&"🪁".repeat(2001)));
    assert!(!wire::valid_message("a\0b"));
    assert!(!wire::valid_message("\n  "));
    assert!(Sessions::default()
        .submit("stale", Action::Typing(true))
        .is_err());
}

#[tokio::test]
async fn busy_port_and_invalid_endpoints_cannot_create_invites() {
    let listener = localhost().await;
    for address in [
        listener.local_addr().unwrap(),
        "0.0.0.0:7777".parse().unwrap(),
        "127.0.0.1:443".parse().unwrap(),
        "[::]:7777".parse().unwrap(),
    ] {
        let mut client = Client::launch(Request::Host { address }, "Mira");
        assert!(client.output.recv().await.is_none());
        assert!(client.finish().await.is_err());
    }
}

#[tokio::test]
async fn stopping_wait_releases_the_same_port() {
    let (host, address, _) = Client::host().await;
    host.stop.send(()).unwrap();
    host.result.await.unwrap().unwrap();
    assert!(TcpListener::bind(address).await.is_ok());
}

#[tokio::test(start_paused = true)]
async fn unused_invitation_expires() {
    let (host, address, _) = Client::host().await;
    tokio::time::advance(Duration::from_secs(601)).await;
    assert!(host.finish().await.unwrap_err().contains("expired"));
    assert!(TcpListener::bind(address).await.is_ok());
}

#[tokio::test]
async fn wrong_invite_and_a_stalled_guest_do_not_consume_the_slot() {
    let (mut host, address, secret) = Client::host().await;
    let _idle = TcpStream::connect(address).await.unwrap();
    let wrong_key = wire::encode_key(&wire::new_key().unwrap());
    let wrong = Client::join(address, wrong_key);
    assert_eq!(wrong.finish().await.unwrap_err(), wire::BAD_KEY);
    assert!(matches!(host.next().await, Event::Rejected));
    let mut guest = Client::join(address, secret.clone());
    assert!(matches!(host.next().await, Event::Connected { .. }));
    assert!(matches!(guest.next().await, Event::Connected { .. }));
    let extra = Client::join(address, secret);
    assert!(extra.finish().await.is_err());
    host.stop.send(()).unwrap();
    host.result.await.unwrap().unwrap();
    guest.finish().await.unwrap();
}

#[tokio::test]
async fn messages_typing_receipts_and_end_are_bidirectional() {
    let (mut host, address, secret) = Client::host().await;
    let mut guest = Client::join(address, secret);
    assert!(matches!(host.next().await, Event::Connected { name, .. } if name == "سارہ"));
    assert!(matches!(guest.next().await, Event::Connected { name, .. } if name == "Mira"));
    for active in [true, false] {
        host.input.send(Action::Typing(active)).await.unwrap();
        assert!(matches!(guest.next().await, Event::Typing { active: a } if a == active));
    }
    async fn exchange(sender: &mut Client, recipient: &mut Client, content: &str) {
        sender
            .input
            .send(Action::Send {
                id: 1,
                text: content.into(),
            })
            .await
            .unwrap();
        assert!(matches!(sender.next().await, Event::Sent { id: 1 }));
        assert!(matches!(recipient.next().await, Event::Received { text } if text == content));
        assert!(matches!(sender.next().await, Event::Delivered { id: 1 }));
    }
    exchange(&mut guest, &mut host, "ہیلو\n🎈").await;
    exchange(&mut host, &mut guest, &"🌍".repeat(2000)).await;
    guest.stop.send(()).unwrap();
    guest.result.await.unwrap().unwrap();
    host.finish().await.unwrap();
}

#[tokio::test]
async fn local_wire_fixture_carries_no_plaintext_invite_names_or_chat() {
    let (mut host, address, secret) = Client::host().await;
    let fixture = localhost().await;
    let mut guest = Client::join(fixture.local_addr().unwrap(), secret.clone());
    let relay = tokio::spawn(async move {
        let mut incoming = fixture.accept().await.unwrap().0;
        let mut outgoing = TcpStream::connect(address).await.unwrap();
        let (mut left, mut right) = ([0; 4096], [0; 4096]);
        let mut transcript = Vec::new();
        loop {
            tokio::select! {
                read = incoming.read(&mut left) => {
                    let n = read.unwrap();
                    if n == 0 {break}
                    transcript.extend_from_slice(&left[..n]);
                    outgoing.write_all(&left[..n]).await.unwrap();
                }
                read = outgoing.read(&mut right) => {
                    let n = read.unwrap();
                    if n == 0 {break}
                    transcript.extend_from_slice(&right[..n]);
                    incoming.write_all(&right[..n]).await.unwrap();
                }
            }
        }
        transcript
    });
    assert!(matches!(host.next().await, Event::Connected { .. }));
    assert!(matches!(guest.next().await, Event::Connected { .. }));
    let body = "private text fixture for RawTalk";
    guest
        .input
        .send(Action::Send {
            id: 1,
            text: body.into(),
        })
        .await
        .unwrap();
    assert!(matches!(host.next().await, Event::Received { .. }));
    assert!(matches!(guest.next().await, Event::Sent { .. }));
    assert!(matches!(guest.next().await, Event::Delivered { .. }));
    guest.stop.send(()).unwrap();
    guest.result.await.unwrap().unwrap();
    host.finish().await.unwrap();
    let raw = relay.await.unwrap();
    assert!(raw.len() > 100);
    for s in [body, "Mira", "سارہ", &secret] {
        assert!(!raw.windows(s.len()).any(|w| w == s.as_bytes()));
    }
}

#[tokio::test]
async fn simultaneous_sends_keep_their_own_order_and_receipts() {
    let (mut host, address, secret) = Client::host().await;
    let mut guest = Client::join(address, secret);
    assert!(matches!(host.next().await, Event::Connected { .. }));
    assert!(matches!(guest.next().await, Event::Connected { .. }));
    for id in 1..=24 {
        for (client, label) in [(&host, "host"), (&guest, "guest")] {
            client
                .input
                .send(Action::Send {
                    id,
                    text: format!("{label} {id}"),
                })
                .await
                .unwrap();
        }
    }
    for (client, other) in [(&mut host, "guest"), (&mut guest, "host")] {
        let (mut sent, mut arrived, mut delivered) = (0, 0, 0);
        for _ in 0..72 {
            match client.next().await {
                Event::Sent { id } => {
                    sent += 1;
                    assert_eq!(id, sent);
                }
                Event::Received { text } => {
                    arrived += 1;
                    assert_eq!(text, format!("{other} {arrived}"));
                }
                Event::Delivered { id } => {
                    delivered += 1;
                    assert_eq!(id, delivered);
                    assert!(id <= sent);
                }
                _ => panic!("unexpected event"),
            }
        }
        assert_eq!((sent, arrived, delivered), (24, 24, 24));
    }
    host.stop.send(()).unwrap();
    host.result.await.unwrap().unwrap();
    guest.finish().await.unwrap();
}

#[tokio::test]
async fn a_silent_peer_triggers_the_watchdog_even_with_pending_delivery() {
    let (mut host, address, secret) = Client::host().await;
    let stream = TcpStream::connect(address).await.unwrap();
    let key = wire::parse_key(&secret).unwrap();
    let mut silent = wire::Link::establish(stream, &key, true).await.unwrap();
    silent
        .send(wire::Packet::Hello {
            name: "Guest".into(),
        })
        .await
        .unwrap();
    assert_eq!(silent.peer_name().await.unwrap(), "Mira");
    assert!(matches!(host.next().await, Event::Connected { .. }));
    host.input
        .send(Action::Send {
            id: 1,
            text: "Unacknowledged".into(),
        })
        .await
        .unwrap();
    assert!(matches!(host.next().await, Event::Sent { id: 1 }));
    assert!(matches!(
        silent.receive().await.unwrap(),
        wire::Packet::Message { id: 1, .. }
    ));
    tokio::time::pause();
    tokio::time::advance(Duration::from_secs(31)).await;
    assert!(host
        .finish()
        .await
        .unwrap_err()
        .contains("stopped responding"));
}

#[tokio::test]
async fn ipv6_loopback_allows_a_private_session() {
    let listener = TcpListener::bind("[::1]:0").await.unwrap();
    let address = listener.local_addr().unwrap();
    drop(listener);
    let mut host = Client::launch(Request::Host { address }, "Mira");
    let Event::Waiting { secret, .. } = host.next().await else {
        panic!("expected an IPv6 invitation")
    };
    let mut guest = Client::join(address, secret);
    assert!(matches!(host.next().await, Event::Connected { .. }));
    assert!(matches!(guest.next().await, Event::Connected { address, .. } if address.is_ipv6()));
    guest.stop.send(()).unwrap();
    guest.result.await.unwrap().unwrap();
    host.finish().await.unwrap();
}
