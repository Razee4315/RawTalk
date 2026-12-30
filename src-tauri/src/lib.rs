mod session;
#[cfg(test)]
mod tests;
mod wire;

use serde::Serialize;
use session::{Action, Event, Request};
use std::{
    net::IpAddr,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
};
use tauri::{ipc::Channel, webview::PageLoadEvent, Manager, State};
use tokio::{
    sync::{mpsc, oneshot},
    task::JoinHandle,
};
use wire::Result;

const INACTIVE: &str = "This session is no longer connected.";

#[derive(Serialize)]
struct Network {
    ip: IpAddr,
    label: String,
}

#[tauri::command]
async fn networks() -> Vec<Network> {
    // Enumerate local interfaces without probing a remote service.
    let mut result = Vec::new();
    for interface in if_addrs::get_if_addrs().unwrap_or_default() {
        let ip = interface.ip();
        if !interface.is_oper_up()
            || interface.is_loopback()
            || interface.is_link_local()
            || ip.is_unspecified()
            || ip.is_multicast()
            || result.iter().any(|item: &Network| item.ip == ip)
        {
            continue;
        }
        result.push(Network {
            ip,
            label: interface.name,
        });
    }
    result.sort_by_key(|item| match item.ip {
        IpAddr::V4(ip) if ip.is_private() => 0,
        IpAddr::V4(_) => 1,
        IpAddr::V6(_) => 2,
    });
    result.push(Network {
        ip: std::net::Ipv4Addr::LOCALHOST.into(),
        label: "This computer only".into(),
    });
    result
}

struct Running {
    id: String,
    ready: Arc<AtomicBool>,
    actions: mpsc::Sender<Action>,
    stop: oneshot::Sender<()>,
    task: JoinHandle<()>,
}

#[derive(Default)]
struct Sessions(Mutex<Option<Running>>);

impl Sessions {
    fn lock(&self) -> std::sync::MutexGuard<'_, Option<Running>> {
        self.0.lock().unwrap_or_else(|e| e.into_inner())
    }

    fn submit(&self, id: &str, action: Action) -> Result<()> {
        let current = self.lock();
        let running = current
            .as_ref()
            .filter(|s| s.id == id && s.ready.load(Ordering::Acquire))
            .ok_or(INACTIVE)?;
        running
            .actions
            .try_send(action)
            .map_err(|error| match error {
                mpsc::error::TrySendError::Full(_) => "The connection is busy. Try again.",
                mpsc::error::TrySendError::Closed(_) => INACTIVE,
            })
    }
}

#[tauri::command]
async fn start_session(
    state: State<'_, Sessions>,
    session_id: String,
    nickname: String,
    request: Request,
    events: Channel<Event>,
) -> Result<()> {
    let mut current = state.lock();
    if current
        .as_ref()
        .is_some_and(|s| !s.task.is_finished() && !s.actions.is_closed())
    {
        return Err("End your current session before starting another.");
    }
    let (actions, receiver) = mpsc::channel(32);
    let (stop, cancelled) = oneshot::channel();
    let ready = Arc::new(AtomicBool::new(false));
    let connected = Arc::clone(&ready);
    let task = tokio::spawn(async move {
        let notify = |event| {
            if matches!(event, Event::Connected { .. }) {
                connected.store(true, Ordering::Release);
            }
            events.send(event).map_err(|_| INACTIVE)
        };
        let result = session::run(request, nickname, receiver, cancelled, &notify).await;
        connected.store(false, Ordering::Release);
        let reason = result.err().unwrap_or("Your peer ended the session.");
        let _ = notify(Event::Closed { reason });
    });
    *current = Some(Running {
        id: session_id,
        actions,
        stop,
        ready,
        task,
    });
    Ok(())
}

#[tauri::command]
fn send_message(
    state: State<'_, Sessions>,
    session_id: String,
    id: u32,
    text: String,
) -> Result<()> {
    if id == 0 || !wire::valid_message(&text) {
        return Err("Use 1 to 2,000 characters without control codes.");
    }
    state.submit(&session_id, Action::Send { id, text })
}

#[tauri::command]
fn set_typing(state: State<'_, Sessions>, session_id: String, active: bool) -> Result<()> {
    state.submit(&session_id, Action::Typing(active))
}

#[tauri::command]
async fn disconnect(state: State<'_, Sessions>, session_id: String) -> Result<()> {
    let previous = state.lock().take_if(|s| s.id == session_id);
    if let Some(running) = previous {
        let _ = running.stop.send(());
        running
            .task
            .await
            .map_err(|_| "The session stopped unexpectedly.")?;
    }
    Ok(())
}

#[tauri::command]
fn open_author() -> Result<()> {
    open::that("https://github.com/Razee4315")
        .map_err(|_| "Couldn’t open the profile in your browser.")
}

pub fn run() {
    tauri::Builder::default()
        .manage(Sessions::default())
        .on_page_load(|webview, payload| {
            // Reloading a webview must never orphan a listener or a live chat.
            if matches!(payload.event(), PageLoadEvent::Started) {
                if let Some(running) = webview.state::<Sessions>().lock().take() {
                    let _ = running.stop.send(());
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            networks,
            start_session,
            disconnect,
            send_message,
            set_typing,
            open_author
        ])
        .run(tauri::generate_context!())
        .expect("could not start RawTalk");
}
