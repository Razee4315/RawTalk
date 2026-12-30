"""Black-box Windows acceptance tests for the two actual RawTalk executables.

Never connects to a real user. Every host binds to loopback. Clipboard success
and denial use an in-page fixture to avoid reading or replacing the OS clipboard.
Use --capture to write reviewed states, --dev for an already running Vite server,
or --history to exercise retention with more than 500 acknowledged messages.
"""
import socket
import sys
import time

from playwright.sync_api import expect, sync_playwright

from desktop import ROOT, capture, desktop, disposable_profile, free_port, size

CAPTURE = "--capture" in sys.argv
AXE = (ROOT / "node_modules" / "axe-core" / "axe.min.js").read_text(encoding="utf-8")
errors = []
audited = []


def button(page, name):
    return page.get_by_role("button", name=name, exact=True)


def field(page, name):
    return page.get_by_label(name, exact=True)


def tab(page, name):
    return page.get_by_role("tab", name=name, exact=True)


def expect_fit(page):
    too_wide = page.evaluate("""() => {
      const selectors = ['html', 'body', 'main', '.setup', '.chat-width', '.dialog-body', 'ol', '.bubble',
        '.field', '.session-info', '.network-fields', '.compose-hint', '.theme-row', '.waiting-actions'];
      return Array.from(document.querySelectorAll(selectors.join(',')))
        .filter(e => e.clientWidth && e.scrollWidth > e.clientWidth + 1)
        .map(e => [e.tagName, e.className, e.clientWidth, e.scrollWidth]);
    }""")
    assert not too_wide, too_wide
    if page.locator("main.chat").count():
        assert page.locator("main.chat").evaluate("e => e.scrollHeight <= e.clientHeight + 1")


def check_palette(page):
    # axe does not cover every field boundary, theme token or focus ring.
    colors = page.evaluate("""() => {
      const root = getComputedStyle(document.documentElement)
      const names = ['canvas','panel','surface','text','muted','dim','accent','ink',
                     'danger','danger-ink','edge','online']
      return Object.fromEntries(names.map(n => [n, root.getPropertyValue('--'+n).trim()]))
    }""")

    def luminance(value):
        if len(value) == 4:
            value = "#" + "".join(c * 2 for c in value[1:])
        channels = [int(value[offset:offset+2], 16) / 255 for offset in [1, 3, 5]]
        linear = [x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in channels]
        return sum(x*w for x, w in zip(linear, [.2126, .7152, .0722]))

    def ratio(fg, bg):
        a, b = sorted([luminance(colors[fg]), luminance(colors[bg])])
        return (b+.05) / (a+.05)

    text_pairs = [(fg, bg) for fg in ['text', 'muted', 'dim', 'accent', 'danger']
                  for bg in ['canvas', 'panel', 'surface']]
    text_pairs += [('ink', 'accent'), ('danger-ink', 'danger')]
    controls = [('edge', 'surface'), ('edge', 'canvas'), ('online', 'panel')]
    for fg, bg in text_pairs + controls:
        assert ratio(fg, bg) >= (4.5 if (fg, bg) in text_pairs else 3), (fg, bg, ratio(fg, bg))
    print("PASS contrast", page.locator("html").get_attribute("data-theme"),
          "min text %.2f, controls %.2f" % (min(ratio(*p) for p in text_pairs),
                                             min(ratio(*p) for p in controls)))


def check_positions(page):
    """Check occlusion as well as overflow, including the short waiting screen."""
    problems = page.evaluate("""() => {
      const issues = []
      const rect = selector => document.querySelector(selector)?.getBoundingClientRect()
      const overlaps = (a,b) => a && b && a.width && b.width &&
        Math.min(a.right,b.right) - Math.max(a.left,b.left) > 1 &&
        Math.min(a.bottom,b.bottom) - Math.max(a.top,b.top) > 1
      for (const [a,b] of [
        ['.privacy', '.cancel-wait'], ['.privacy', '#setup-form'],
        ['.privacy', '.waiting-actions'], ['.privacy', '.end-session'],
        ['.composer', '.transcript'], ['.field-error', '[type=submit]'],
        ['.notice', '[type=submit]'], ['.brand', '.window-buttons']
      ]) if (overlaps(rect(a),rect(b))) issues.push([a,b])
      const root = document.querySelector('dialog[open]') || document
      for (const el of root.querySelectorAll('button, summary, select, .theme-row')) {
        const r = el.getBoundingClientRect()
        if (!r.width || !r.height || !el.checkVisibility()) continue
        const tag = el.getAttribute('aria-label') || el.className || el.tagName
        if (Math.min(r.width,r.height) < 24) issues.push([tag,'small',r.width,r.height])
        // Check visible controls only. A scrollable dialog can be taller than the viewport.
        if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) continue
        const viewport = el.closest('.transcript')?.getBoundingClientRect()
        const middle = r.top + r.height/2
        if (viewport && (middle < viewport.top || middle >= viewport.bottom)) continue
        const hit = document.elementFromPoint(r.x + r.width/2,r.y + r.height/2)
        if (!el.contains(hit)) issues.push([tag,'obscured',hit?.tagName])
      }
      return issues
    }""")
    assert not problems, problems


def inspect_sizes(page, actions, viewports):
    for width, height in viewports:
        size(page, width, height)
        expect_fit(page)
        check_positions(page)
        for action in actions:
            expect(button(page, action)).to_be_in_viewport(ratio=1)
    size(page)


def shot(page, name):
    expect_fit(page)
    if CAPTURE:
        capture(page, name)


def matched_shots(page, name):
    """Match the five release views captured before the visual redesign."""
    if not CAPTURE:
        return
    for width, height, tag in [(900, 700, ""), (480, 520, "-compact"), (390, 680, "-narrow")]:
        size(page, width, height)
        page.evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
        shot(page, name + tag)
    size(page)


def audit(page, name):
    page.evaluate("document.fonts.ready")
    if not page.evaluate("!!window.axe"):
        page.evaluate(AXE)
    violations = page.evaluate("""async () => {
      const result = await axe.run(document, {runOnly: {type: 'tag',
        values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}});
      return result.violations.map(x => [x.id, x.nodes.map(n => [n.target, n.failureSummary])])
    }""")
    print("axe", name, "OK" if not violations else violations)
    audited.append(name)
    if violations:
        errors.append((name, violations))


def observe(page):
    page.on("pageerror", lambda error: errors.append(("webview", str(error)[:200])))
    page.on("request", lambda req: errors.append(("external request", req.resource_type))
            if req.url.startswith(("http:", "https:")) and
            not req.url.startswith(("http://localhost:1420/", "http://tauri.localhost/",
                                    "http://ipc.localhost/")) else None)
    size(page)
    expect(button(page, "Create invite")).to_be_enabled()


def settings(page, theme):
    button(page, "Settings").click()
    dialog = page.get_by_role("dialog")
    dialog.get_by_text(theme, exact=True).click()
    expect(page.locator("html")).to_have_attribute("data-theme", theme.lower())
    page.keyboard.press("Escape")
    expect(dialog).not_to_be_visible()


def configure(page, nickname, port):
    tab(page, "Host").click()
    field(page, "Your nickname").fill(nickname)
    summary = page.get_by_text("Network settings", exact=True)
    if not field(page, "Listen on").is_visible():
        summary.click()
    field(page, "Listen on").select_option("127.0.0.1")
    field(page, "Port").fill(str(port))


def reveal(page):
    button(page, "Show invite").click()
    invite = field(page, "Full invite").input_value()
    button(page, "Hide invite").click()
    assert invite.startswith("127.0.0.1:") and len(invite.split(" | ")[1]) == 43
    return invite


def invite_host(page, nickname="Mira"):
    port = free_port()
    configure(page, nickname, port)
    button(page, "Create invite").click()
    return reveal(page)


def join(page, invite, nickname="Jonah"):
    tab(page, "Join").click()
    field(page, "Your nickname").fill(nickname)
    field(page, "Invitation").fill(invite)
    button(page, "Join chat").click()


def end(page):
    button(page, "End session").click()
    button(page.get_by_role("dialog"), "End session").click()


def test_setup(page):
    shot(page, "after-home")
    audit(page, "host")
    check_palette(page)
    for width, height in [(320, 570), (360, 400), (390, 680), (390, 844), (480, 520), (900, 700), (1366, 768)]:
        size(page, width, height)
        expect_fit(page)
        check_positions(page)
        expect(button(page, "Create invite")).to_be_in_viewport(ratio=1)
        if width == 480:
            shot(page, "after-compact")
        if width == 390 and height == 680:
            shot(page, "after-narrow")
        if width == 1366:
            shot(page, "after-wide")
    size(page)
    tab(page, "Host").press("ArrowRight")
    expect(tab(page, "Join")).to_be_focused()
    matched_shots(page, "after-join")
    audit(page, "join")
    inspect_sizes(page, ["Join chat"], [(480, 520), (390, 680)])
    button(page, "Join chat").click()
    expect(field(page, "Your nickname")).to_be_focused()
    expect(page.get_by_role("alert")).to_be_visible()
    size(page, 360, 540)
    field(page, "Your nickname").fill("Río")
    size(page, 360, 480)
    field(page, "Invitation").fill("bad invite")
    field(page, "Invitation").press("Enter")
    expect(page.get_by_role("alert")).to_be_in_viewport(ratio=1)
    expect(button(page, "Join chat")).to_be_in_viewport(ratio=1)
    check_positions(page)
    button(page, "Enter separately").press("Enter")
    field(page, "Host address").fill("127.0.0.1:7777")
    key = field(page, "Shared key")
    key.fill("short")
    key.press("Enter")
    expect(key).to_be_focused()
    expect(page.get_by_role("alert")).to_be_in_viewport(ratio=1)
    expect(button(page, "Join chat")).to_be_in_viewport(ratio=1)
    check_positions(page)
    size(page, 360, 540)
    expect(page.get_by_role("alert")).to_be_in_viewport(ratio=1)
    expect(button(page, "Join chat")).to_be_in_viewport(ratio=1)
    shot(page, "after-validation")
    audit(page, "compact error")
    button(page, "Use one invite").click()
    tab(page, "Join").press("ArrowLeft")
    expect(field(page, "Your nickname")).to_have_value("Río")
    size(page)
    page.keyboard.press("F1")
    expect(page.get_by_role("dialog", name="How it works")).to_be_visible()
    shot(page, "after-help")
    page.locator("dialog summary").first.click()
    expect(page.get_by_role("dialog")).to_contain_text("127.0.0.1 · This PC")
    page.locator("dialog summary").nth(1).click()
    expect(page.get_by_role("dialog")).to_contain_text("part of your encrypted message")
    audit(page, "help")
    page.keyboard.press("Escape")
    page.keyboard.press("Control+,")
    expect(page.get_by_role("dialog", name="Settings")).to_be_visible()
    shot(page, "after-settings")
    audit(page, "settings")
    check_positions(page)
    page.keyboard.press("Tab")
    expect(page.get_by_role("radio", name="Obsidian")).to_be_focused()
    page.keyboard.press("ArrowRight")
    expect(page.get_by_role("radio", name="Phosphor")).to_be_checked()
    page.keyboard.press("ArrowLeft")
    expect(page.get_by_role("radio", name="Obsidian")).to_be_checked()
    page.keyboard.press("Escape")
    settings(page, "Phosphor")
    audit(page, "phosphor")
    check_palette(page)
    page.reload()
    expect(button(page, "Create invite")).to_be_enabled()
    expect(page.locator("html")).to_have_attribute("data-theme", "phosphor")
    expect(field(page, "Your nickname")).to_have_value("")
    settings(page, "Snowfall")
    audit(page, "snowfall")
    check_palette(page)
    tab(page, "Join").click()
    shot(page, "after-snowfall")
    settings(page, "Obsidian")
    print("PASS setup, keyboard, inline errors, modes, reload and widths")


def test_recovery(host, guest):
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        listener.listen()
        port = listener.getsockname()[1]
        configure(host, "Mira", 65536)
        button(host, "Create invite").click()
        expect(field(host, "Port")).to_be_focused()
        field(host, "Port").fill(str(port))
        button(host, "Create invite").click()
        expect(host.get_by_role("alert")).to_contain_text("port")
        expect(field(host, "Your nickname")).to_have_value("Mira")
        expect(field(host, "Listen on")).to_have_value("127.0.0.1")
        shot(host, "after-busy-port")
        audit(host, "port error")
        join(guest, f"127.0.0.1:{port} | " + "A" * 43)
        button(guest, "Cancel").click()
        expect(button(guest, "Join chat")).to_be_enabled()
    button(guest, "Join chat").click()
    expect(guest.get_by_role("alert")).to_contain_text("reach", timeout=12000)
    size(host, 480, 520)
    expect(button(host, "Create invite")).to_be_in_viewport(ratio=1)
    shot(host, "after-busy-compact")
    button(host, "Dismiss").click()
    size(host)
    field(host, "Port").fill(str(port))
    shot(host, "after-host")
    size(host, 480, 520)
    expect(button(host, "Create invite")).to_be_in_viewport(ratio=1)
    shot(host, "after-host-compact")
    size(host)
    button(host, "Create invite").click()
    old = reveal(host)
    matched_shots(host, "after-waiting")
    # A Windows close request must follow the same path as the custom close button.
    import ctypes
    assert ctypes.windll.user32.PostMessageW(ctypes.c_void_p(host.test_hwnd), 0x0010, 0, 0)
    dialog = host.get_by_role("dialog", name="Close RawTalk?")
    expect(button(dialog, "Cancel")).to_be_focused()
    host.keyboard.press("Escape")
    assert reveal(host) == old
    button(host, "Cancel").click()
    expect(button(host, "Create invite")).to_be_enabled()
    expect(field(host, "Listen on")).to_have_value("127.0.0.1")
    configure(host, "Mira", port)
    button(host, "Create invite").click()
    initial = reveal(host)
    assert initial != old
    button(host, "New invite").click()
    current = reveal(host)
    assert current != initial
    expect(host.get_by_text("New invite ready.", exact=True)).to_be_visible()
    expect(host.get_by_text("previous invite no longer works", exact=False)).to_be_visible()
    shot(host, "after-renewed")
    audit(host, "waiting")
    inspect_sizes(host, ["Copy invite", "New invite", "Cancel"], [(360, 480), (480, 520), (390, 680), (900, 700)])
    print("PASS busy port, connection cancellation, missing host, cancelling, rebinding and replacing a key")
    return initial, current


def test_clipboard_fixture(host, invite):
    host.evaluate("""() => {
      Object.defineProperty(navigator,'clipboard', { configurable:true, value: {
        writeText: async value => { window.copiedForTest = value; }
      }});
    }""")
    button(host, "Copy invite").click()
    expect(button(host, "Invite copied")).to_be_visible()
    assert host.evaluate("window.copiedForTest") == invite
    host.evaluate("""() => {
      delete window.copiedForTest;
      navigator.clipboard.writeText = async () => { throw new Error('denied'); };
    }""")
    button(host, "Invite copied").click()
    expect(host.get_by_text("Clipboard unavailable.", exact=False)).to_be_visible()
    expect(field(host, "Full invite")).to_be_focused()
    assert field(host, "Full invite").evaluate("e=>e.selectionEnd-e.selectionStart") == len(invite)
    button(host, "Hide invite").click()
    host.evaluate("delete navigator.clipboard")
    print("PASS clipboard value and denial recovery (isolated fixture)")

def test_pair(host, guest, expired, current):
    field(guest, "Invitation").fill(expired)
    button(guest, "Join chat").click()
    expect(guest.get_by_role("alert")).to_contain_text("verify")
    expect(host.get_by_text("An attempt", exact=False)).to_be_visible()
    expect(guest.get_by_role("alert")).to_be_in_viewport(ratio=1)
    button(guest, "Enter separately").click()
    field(guest, "Host address").fill(current)
    field(guest, "Shared key").press("Enter")
    for page, name, role in [(host, "Jonah", "Guest"), (guest, "Mira", "Host")]:
        expect(page.get_by_role("heading", name=name, exact=True)).to_be_visible()
        expect(field(page, "Message")).to_be_visible()
        button(page, "Session details").click()
        expect(page.get_by_role("dialog").get_by_text(role, exact=True)).to_be_visible()
        if page == host:
            shot(page, "after-details")
            audit(page, "session details")
        page.keyboard.press("Escape")
    shot(host, "after-empty")
    audit(host, "empty chat")
    print("PASS replaced key rejected, fresh paste in separate fields, roles, names, details")


def transmit(sender, receiver, text):
    entry = field(sender, "Message")
    entry.fill(text)
    entry.press("Enter")
    expect(receiver.locator(".incoming .bubble p").last).to_have_text(text)
    expect(sender.locator(".outgoing .receipt").last).to_have_class("receipt delivered")



def test_quoted_reply(host, guest):
    draft = field(host, "Message")
    draft.fill("I’ll bring the map.")
    button(host, "Session details").focus()
    host.keyboard.press("Tab")
    expect(button(host, "End session")).to_be_focused()
    host.keyboard.press("Tab")
    expect(host.get_by_role("log")).to_be_focused()
    host.keyboard.press("Tab")
    actions = host.get_by_role("button", name="Reply to", exact=False)
    expect(actions.last).to_be_focused()
    host.keyboard.press("ArrowUp")
    host.keyboard.press("ArrowUp")
    expect(actions.nth(2)).to_be_focused()
    host.keyboard.press("Enter")
    expect(draft).to_be_focused()
    preview = host.locator("#quote-preview")
    expect(preview).to_contain_text("The footbridge opens at 7.")
    expect(draft).to_have_value("I’ll bring the map.")
    shot(host, "after-reply")
    audit(host, "quoted reply")
    draft.press("Escape")
    expect(preview).not_to_be_visible()
    expect(draft).to_have_value("I’ll bring the map.")
    actions.nth(2).hover()
    actions.nth(2).click()
    expect(preview).to_be_visible()
    button(host, "Remove quote").click()
    expect(draft).to_be_focused()
    expect(preview).not_to_be_visible()
    actions.nth(2).click()
    draft.fill("🚀" * 2000)
    expect(button(host, "Send message")).to_be_disabled()
    expect(host.get_by_role("alert")).to_contain_text("Remove 29 characters")
    draft.fill("I’ll bring the map.")
    draft.press("Enter")
    expect(preview).not_to_be_visible()
    expect(draft).to_have_value("")
    expected = "> The footbridge opens at 7.\nI’ll bring the map."
    expect(guest.locator(".incoming .quoted-text").last).to_contain_text("The footbridge")
    for page in [host, guest]:
        assert page.locator(".bubble p").last.text_content() == expected
    expect(host.locator(".outgoing .receipt").last).to_have_class("receipt delivered")
    shot(host, "after-quoted")
    print("PASS keyboard and pointer replies, quote cancellation, quote budget and exact delivery")


def test_burst_context(host, guest):
    for n in range(1, 20):
        transmit(host, guest, "Address line " + str(n))
    for width, height in [(900, 700), (360, 480)]:
        size(guest, width, height)
        expect(guest.locator(".stamp strong").last).to_be_in_viewport(ratio=1)
        expect(guest.get_by_text("Address line 19", exact=True)).to_be_in_viewport(ratio=1)
    size(guest)
    print("PASS 19 consecutive short messages keep the sender visible at desktop and compact widths")
    for _ in range(2):
        transmit(host, guest, "Same text")
    actions = guest.get_by_role("button", name="Reply to Mira")
    duplicates = guest.get_by_role("button", name="Same text")
    expect(duplicates).to_have_count(2)
    labels = actions.evaluate_all("items => items.map(item => item.getAttribute('aria-label'))")
    assert len(set(labels)) == len(labels)
    assert all("Same text" in name and "message" in name for name in labels[-2:])
    print("PASS distinct accessible replies for identical consecutive messages")


def test_chat(host, guest):
    draft = field(host, "Message")
    draft.fill("Got the new route?")
    expect(guest.locator(".typing")).to_contain_text("Mira")
    draft.press("Enter")
    expect(guest.locator(".typing")).to_be_empty()
    expect(guest.get_by_text("Got the new route?", exact=True)).to_be_visible()
    transmit(guest, host, "Yep. I marked the two stops on the north side.")
    transmit(guest, host, "The footbridge opens at 7.")
    transmit(host, guest, "Great, meet you by the entrance at 7:30?")
    transmit(guest, host, "See you then!")
    matched_shots(host, "after-chat")
    audit(host, "chat")
    inspect_sizes(host, ["End session", "Session details", "Send message"],
                  [(360,400),(390,680),(480,520),(704,600),(705,600),(900,700),(1366,768)])
    expect(host.get_by_role("log").locator(".grouped")).to_have_count(1)
    button(host, "End session").click()
    expect(button(host, "Cancel")).to_be_focused()
    shot(host, "after-confirm")
    audit(host, "end confirmation")
    button(host, "Cancel").click()
    draft.focus()
    size(host, 390, 680)
    settings(host, "Phosphor")
    shot(host, "after-phosphor")
    audit(host, "green chat")
    settings(host, "Snowfall")
    audit(host, "light chat")
    size(host)
    draft.focus()
    matched_shots(host, "after-chat-light")
    settings(host, "Obsidian")
    test_quoted_reply(host, guest)
    test_burst_context(host, guest)
    draft.fill("Line one")
    draft.press("Shift+Enter")
    draft.press_sequentially("Line two")
    expect(draft).to_have_value("Line one\nLine two")
    button(host, "Send message").click()
    expect(guest.locator(".incoming .bubble p").last).to_have_text("Line one\nLine two")
    assert guest.locator(".incoming .bubble p").last.text_content() == "Line one\nLine two"
    transmit(guest, host, "<b>Plain text only</b> 💬 مرحباً")
    assert host.locator(".incoming .bubble b").count() == 0
    draft.fill("  ")
    expect(button(host, "Send message")).to_be_disabled()
    before = host.locator(".outgoing").count()
    draft.fill("x" * 2001)
    draft.press("Enter")
    expect(draft).to_have_value("x" * 2001)
    expect(host.get_by_role("alert")).to_have_text("Remove 1 character to send.")
    expect(button(host, "Send message")).to_be_disabled()
    assert host.locator(".outgoing").count() == before
    transmit(host, guest, "🚀" * 1001)
    transmit(guest, host, "💬" * 2000)
    print("PASS typing, both directions, delivery, multiline, plain text, 2,000 Unicode characters")

    size(host, 360, 480)
    expect_fit(host)
    log = host.get_by_role("log")
    log.evaluate("e => e.scrollTop = 0")
    host.wait_for_function("document.querySelector('[role=log]').scrollTop === 0")
    log.press("Home")
    transmit(guest, host, "First unread")
    transmit(guest, host, "Second unread")
    button(host, "2 new messages").press("Enter")
    expect(draft).to_be_focused()
    expect(host.get_by_text("Second unread", exact=True)).to_be_in_viewport()
    draft.fill("unsent words")
    for shortcut in ("F5", "Control+r"):
        host.keyboard.press(shortcut)
        expect(draft).to_have_value("unsent words")
    host.keyboard.press("Control+w")
    expect(host.get_by_role("dialog", name="Close RawTalk?")).to_be_visible()
    host.keyboard.press("Escape")
    expect(draft).to_have_value("unsent words")
    button(host, "Close window").click()
    expect(host.get_by_role("dialog", name="Close RawTalk?")).to_be_visible()
    host.keyboard.press("Escape")
    expect(draft).to_have_value("unsent words")
    size(host)
    button(host, "End session").click()
    expect(button(host, "Cancel")).to_be_focused()
    button(host, "Cancel").click()
    expect(draft).to_have_value("unsent words")
    button(guest, "Session details").click()
    end(host)
    for page in [host, guest]:
        expect(page.get_by_role("dialog")).not_to_be_visible()
        expect(button(page, "Create invite")).to_be_enabled()
        expect(page.locator(".bubble")).to_have_count(0)
        expect(field(page, "Your nickname")).to_have_value("")
        expect(field(page, "Listen on")).to_have_value("127.0.0.1")
        assert page.evaluate("Object.keys(localStorage)") == ["rawtalk-theme"]
        assert page.evaluate("sessionStorage.length") == 0
    shot(guest, "after-ended")
    audit(guest, "session ended")
    print("PASS scroll, keyboard focus, cancel exit, clear on both sides, local-only network retained")


def test_session_boundary(host, guest):
    invite = invite_host(host, "You")
    join(guest, invite, "You")
    for page in [host, guest]:
        expect(field(page, "Message")).to_have_value("")
        expect(page.locator(".bubble")).to_have_count(0)
    transmit(guest, host, "New conversation")
    transmit(host, guest, "Two directions")
    expect(host.locator(".incoming .sr-only")).to_have_text("From You")
    expect(host.locator(".outgoing .sr-only")).to_have_text("Sent by you")
    guest.reload()
    expect(button(host, "Create invite")).to_be_enabled(timeout=10000)
    expect(button(guest, "Create invite")).to_be_enabled()
    expect(host.get_by_text("New conversation", exact=True)).not_to_be_visible()
    print("PASS restart, duplicate names, reload disconnect and transcript cleanup")


def test_native_controls(page):
    # Look up the native window by the PID of this specific test process.
    import ctypes
    from ctypes import wintypes as wt
    ui = ctypes.windll.user32
    handles = []
    callback = ctypes.WINFUNCTYPE(wt.BOOL, wt.HWND, wt.LPARAM)

    @callback
    def collect(handle, _):
        pid = wt.DWORD()
        ui.GetWindowThreadProcessId(handle, ctypes.byref(pid))
        if pid.value == page.test_pid and ui.IsWindowVisible(handle):
            title = ctypes.create_unicode_buffer(128)
            ui.GetWindowTextW(handle, title, 128)
            if title.value == "RawTalk":
                handles.append(handle)
        return True

    ui.EnumWindows(collect, 0)
    assert len(handles) == 1, "Expected a single visible window for this test process"
    hwnd = handles[0]
    page.test_hwnd = hwnd

    def wait_native(condition):
        for _ in range(80):
            if condition():
                return
            page.wait_for_timeout(50)
        raise AssertionError("Timed out waiting for a native RawTalk window state")

    button(page, "Maximize").click()
    wait_native(lambda: ui.IsZoomed(hwnd))
    button(page, "Restore").click()
    wait_native(lambda: not ui.IsZoomed(hwnd))
    page.locator(".brand").dblclick()
    wait_native(lambda: ui.IsZoomed(hwnd))
    button(page, "Restore").click()
    wait_native(lambda: not ui.IsZoomed(hwnd))
    button(page, "Minimize").click()
    wait_native(lambda: ui.IsIconic(hwnd))
    ui.ShowWindowAsync(hwnd, 9)  # SW_RESTORE, only our disposable client
    wait_native(lambda: not ui.IsIconic(hwnd))
    print("PASS native maximize, restore, title bar double-click and minimize")


def test_shared_profile(pw):
    # A second ordinary launch may reuse WebView2's existing browser process.
    # The user-data directory is shared only by these two disposable windows.
    import os
    import subprocess
    from desktop import TARGET

    with disposable_profile() as profile:
        with desktop(pw, profile=profile) as first:
            observe(first)
            port = first.test_url.split(":")[-1]
            environment = {**os.environ, "WEBVIEW2_USER_DATA_FOLDER": profile,
                "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS":
                    f"--remote-debugging-address=127.0.0.1 --remote-debugging-port={port} "
                    "--disable-background-networking --disable-component-update --no-first-run"}
            kind = "debug" if "--dev" in sys.argv else "release"
            other = subprocess.Popen([str(TARGET / kind / "rawtalk.exe")], env=environment, cwd=ROOT)
            try:
                second = first.context.wait_for_event("page", timeout=12000)
                second.set_default_timeout(6000)
                second.locator("#root > *").first.wait_for(state="visible")
                observe(second)
                settings(first, "Phosphor")
                expect(second.locator("html")).to_have_attribute("data-theme", "phosphor")
                invite = invite_host(first)
                join(second, invite)
                transmit(first, second, "Shared profile, separate chats")
                transmit(second, first, "Still two clients")
                assert first.evaluate("Object.keys(localStorage)") == ["rawtalk-theme"]
                other.terminate()
                other.wait(timeout=10)
                expect(button(first, "Create invite")).to_be_enabled(timeout=10000)
                expect(first.get_by_text("Shared profile, separate chats", exact=True)).not_to_be_visible()
                print("PASS two process launches sharing a disposable WebView2 profile and abrupt peer loss")
            finally:
                if other.poll() is None:
                    other.terminate()
                    other.wait(timeout=10)
                time.sleep(.4)


def test_close(pw):
    with desktop(pw) as host, desktop(pw) as guest:
        observe(host)
        observe(guest)
        size(host, 360, 480)
        host.emulate_media(reduced_motion="reduce")
        host.evaluate("document.documentElement.style.fontSize = '200%'")
        expect_fit(host)
        host.keyboard.press("Control+,")
        expect_fit(host)
        host.keyboard.press("Escape")
        configure(host, "W" * 33, free_port())
        button(host, "Create invite").click()
        expect(host.get_by_role("alert")).to_contain_text("32")
        expect_fit(host)
        field(host, "Your nickname").fill("W" * 32)
        button(host, "Create invite").click()
        invite = reveal(host)
        expect_fit(host)
        join(guest, invite, "ن" * 32)
        size(guest, 320, 480)
        expect(field(guest, "Message")).to_be_visible()
        transmit(host, guest, "x" * 1600)
        expect_fit(guest)
        size(host, 320, 400)
        field(guest, "Message").fill("Draft")
        expect(host.locator(".typing")).to_contain_text("typing")
        field(host, "Message").fill("x" * 1900)
        expect_fit(host)
        expect(button(host, "Send message")).to_be_in_viewport(ratio=1)
        field(host, "Message").fill("x" * 2001)
        expect_fit(host)
        expect(host.get_by_role("alert")).to_be_in_viewport(ratio=1)
        button(host, "Session details").click()
        expect_fit(host)
        host.keyboard.press("Escape")
        host.emulate_media(forced_colors="active")
        host.evaluate("document.documentElement.style.fontSize = '100%'")
        expect_fit(host)
        print("PASS 200% text, long nicknames, reduced motion and high-contrast layout")
        button(guest, "Close window").click()
        button(guest.get_by_role("dialog"), "Close RawTalk").click()
        expect(button(host, "Create invite")).to_be_enabled()
        print("PASS compact long labels and close from live session")


def test_history(pw):
    with desktop(pw) as host, desktop(pw) as guest:
        observe(host)
        observe(guest)
        join(guest, invite_host(host))
        for index in range(1, 506):
            started = time.monotonic()
            transmit(host, guest, f"History check {index:04}")
            if index % 100 == 0:
                print(index, "acknowledged", flush=True)
            # Pace the synthetic input below the protocol's update limit.
            delay = .065 - (time.monotonic() - started)
            if delay > 0:
                host.wait_for_timeout(int(delay * 1000))
        for page in (host, guest):
            expect(page.get_by_text("Showing the last 500 messages", exact=True)).to_be_visible()
            bubbles = page.locator(".bubble p")
            expect(bubbles).to_have_count(500)
            assert bubbles.all_text_contents() == [f"History check {n:04}" for n in range(6, 506)]
            expect_fit(page)
            expect(bubbles.last).to_be_in_viewport()
        transmit(guest, host, "Reply after 505")
        end(guest)
        expect(button(host, "Create invite")).to_be_enabled()
        for page in (host, guest):
            expect(page.locator(".bubble")).to_have_count(0)
        print("PASS 505 receipts, exact 500-message window on both sides, reply and cleanup")


def main():
    with sync_playwright() as pw:
        with desktop(pw) as host, desktop(pw) as guest:
            observe(host)
            observe(guest)
            test_native_controls(host)
            test_setup(host)
            old, invite = test_recovery(host, guest)
            test_clipboard_fixture(host, invite)
            test_pair(host, guest, old, invite)
            test_chat(host, guest)
            test_session_boundary(host, guest)
        test_close(pw)
        test_shared_profile(pw)
        if "--history" in sys.argv:
            test_history(pw)
    assert not errors, errors
    print("PASS", len(audited), "accessibility scans, no external HTTP requests or unhandled page errors observed")


if __name__ == "__main__":
    main()
