"""Launch only the test binaries, each with its own disposable WebView2 profile."""
import os
import socket
import subprocess
import sys
import tempfile
import time
from contextlib import contextmanager, nullcontext
from pathlib import Path
from urllib.request import ProxyHandler, build_opener

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / "src-tauri" / "target"
SHOTS = ROOT / "docs" / "screenshots"


def free_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


@contextmanager
def disposable_profile():
    profile = tempfile.TemporaryDirectory(dir=TARGET, prefix="rawtalk-test-", ignore_cleanup_errors=True)
    try:
        yield profile.name
    finally:
        # The last WebView2 process can release profile files after its host exits.
        # Retry only this temporary directory, without touching the user's profile.
        deadline = time.monotonic() + 15
        while True:
            try:
                profile.cleanup()
            except OSError as error:
                # Python can raise during chmod even with ignore_cleanup_errors
                # while WebView2 still has its crash metrics or cache open.
                if getattr(error, "winerror", None) not in (5, 32, 33, 145):
                    raise
            if not Path(profile.name).exists():
                break
            if time.monotonic() >= deadline:
                raise RuntimeError(f"Temporary test profile still locked: {profile.name}")
            time.sleep(.2)


@contextmanager
def desktop(pw, kind=None, profile=None):
    kind = kind or ("debug" if "--dev" in sys.argv else "release")
    binary = TARGET / kind / "rawtalk.exe"
    port = free_port()
    with (nullcontext(profile) if profile else disposable_profile()) as tmp:
        env = {
            **os.environ,
            "WEBVIEW2_USER_DATA_FOLDER": str(tmp),
            "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS":
                f"--remote-debugging-address=127.0.0.1 --remote-debugging-port={port} "
                "--disable-background-networking --disable-component-update --no-first-run",
        }
        process = subprocess.Popen([str(binary)], env=env, cwd=ROOT)
        browser = None
        try:
            url = f"http://127.0.0.1:{port}"
            opener = build_opener(ProxyHandler({}))
            for _ in range(180):
                if process.poll() is not None:
                    raise RuntimeError(f"RawTalk exited early ({process.returncode})")
                try:
                    with opener.open(url + "/json/version", timeout=.5):
                        break
                except OSError:
                    time.sleep(.1)
            else:
                raise RuntimeError("WebView2 did not expose the test page")
            browser = pw.chromium.connect_over_cdp(url, timeout=12000)
            context = browser.contexts[0]
            page = context.pages[0] if context.pages else context.wait_for_event("page", timeout=10000)
            page.set_default_timeout(6000)
            page.wait_for_url("http://localhost:1420/**" if "--dev" in sys.argv else "**://tauri.localhost/**", timeout=12000)
            page.locator("#root > *").first.wait_for(state="visible")
            page.test_url = url
            page.test_pid = process.pid
            yield page
        finally:
            try:
                if browser:
                    browser.close()
            finally:
                if process.poll() is None:
                    process.terminate()
                    process.wait(timeout=10)


def size(page, width=900, height=700):
    page.set_viewport_size({"width": width, "height": height})


def capture(page, name):
    sensitive = page.locator('[aria-label="Full invite"]:visible, #invite[type=text]:visible, #secret[type=text]:visible')
    if sensitive.count():
        raise RuntimeError("Disable invitation reveal before capturing a screenshot")
    SHOTS.mkdir(parents=True, exist_ok=True)
    page.mouse.move(3, 3)
    page.evaluate("document.fonts.ready")
    page.screenshot(path=SHOTS / f"{name}.png", animations="disabled")


def baseline():
    # Run against the embedded 0b0775b binary before applying the rebuild.
    with sync_playwright() as pw, desktop(pw, "debug") as page:
        print(page.url, page.title(), page.viewport_size)
        size(page)
        capture(page, "before-home")
        size(page, 480, 520)
        capture(page, "before-compact")
        size(page)
        page.get_by_role("button", name="Join Session").click()
        capture(page, "before-join")
        page.get_by_role("button", name="Back").click()
        page.get_by_role("button", name="Host Session").click()
        page.get_by_placeholder("Enter your nickname").fill("Mira")
        capture(page, "before-host")
        size(page, 480, 520)
        capture(page, "before-host-compact")
        size(page)
        page.get_by_role("button", name="Start Hosting").click()
        page.wait_for_timeout(500)
        print(page.locator("body").inner_text()[:450])
        capture(page, "before-attempt")


def review():
    with sync_playwright() as pw, desktop(pw) as first, desktop(pw) as second:
        (ROOT / ".test-results").mkdir(exist_ok=True)
        print(first.test_url, second.test_url, flush=True)
        input("Review windows ready. Press Enter to close this pair.")


if __name__ == "__main__":
    if "--review" in sys.argv:
        review()
    elif "--baseline" in sys.argv:
        baseline()
