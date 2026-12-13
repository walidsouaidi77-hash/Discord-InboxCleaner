"""One user-initiated pass through the visible Discord Web Inbox."""
import asyncio
import time
from pathlib import Path
from urllib.parse import urlsplit

from playwright.async_api import Error as BrowserError, TimeoutError as BrowserTimeout

HOME = "https://discord.com/channels/@me"
INSPECT = Path(__file__).with_name("controls.js").read_text(encoding="utf-8")


class Attention(Exception):
    """A public status code, never a browser error or page content."""


def screen(url):
    parts = urlsplit(url)
    if parts.scheme != "https" or parts.netloc != "discord.com":
        return "outside"
    if parts.path.startswith("/channels/"):
        return "app"
    if parts.path.lstrip("/").partition("/")[0] in {"login", "verify", "verify-email", "app", "register", "check-email", "sso", "mfa"}:
        return "login"
    return "outside"


class Inbox:
    def __init__(self, page, report, *, speed=1.0):
        self.page = page
        self.report = report
        self.speed = speed
        self.actions = 0
        self.checks = 0
        self.last_status = None
        self.previous_row = None
        self.same_row = 0

    async def status(self, name):
        info = (name, self.actions, self.checks)
        if self.last_status != info:
            self.last_status = info
            await self.report(*info)

    def where(self):
        if self.page.is_closed():
            raise Attention("closed")
        place = screen(self.page.url)
        if place == "outside":
            raise Attention("outside")
        return place

    async def click(self, action):
        if self.where() != "app":
            raise Attention("signin")
        handle = await self.page.evaluate_handle(INSPECT, action)
        try:
            target = handle.as_element()
            if not target:
                return False
            if action == "single":
                # A non-responsive fallback button must not be clicked indefinitely.
                same = False
                if self.previous_row:
                    try:
                        same = await target.evaluate("(target, old) => target === old", self.previous_row)
                    except BrowserError:
                        pass
                    await self.previous_row.dispose()
                    self.previous_row = None
                self.same_row = self.same_row + 1 if same else 1
                if self.same_row > 3:
                    raise Attention("left")
                self.previous_row = handle
            try:
                await target.click(timeout=2700)
            except BrowserTimeout:
                raise Attention("blocked") from None
            return True
        finally:
            if handle is not self.previous_row:
                await handle.dispose()

    async def run(self):
        try:
            await self._check()
        finally:
            if self.previous_row:
                try:
                    await self.previous_row.dispose()
                except BrowserError:
                    pass
                self.previous_row = None

    async def _check(self):
        # Never equate a vanished button, an empty page or a timeout with success.
        now = time.monotonic
        entered = now()
        last = None
        changed = entered
        empty_since = None
        confirmed_after_reload = False
        pending_until = 0
        next_action = 0
        unchanged_bulk = 0
        opens = selections = 0
        shortcut_used = False
        was_login = False
        failures = 0
        while True:
            if self.where() == "login":
                if not was_login:
                    await self.page.bring_to_front()
                    await self.status("signin")
                    was_login = True
                    entered = now()
                if now() - entered > 600:
                    raise Attention("expired")
                await asyncio.sleep(0.55)
                continue
            if was_login:
                was_login = False
                last = empty_since = None
                self.checks = pending_until = 0
                confirmed_after_reload = False
                await self.status("opening")
            try:
                state = await self.page.evaluate(INSPECT, "state")
            except BrowserError:
                # A redirect may replace the document between the two checks.
                self.where()
                failures += 1
                if failures > 6:
                    raise Attention("blocked") from None
                await asyncio.sleep(0.35)
                continue
            failures = 0
            t = now()
            if state != last:
                last, changed = state, t
            age = (t - changed) / self.speed
            if state != "empty":
                empty_since = None
            if state == "outside" and self.where() == "login":
                continue
            if state in ("outside", "ambiguous", "modal"):
                raise Attention(state)
            if state == "confirm":
                if t > pending_until:
                    raise Attention("modal")
                if await self.click(state):
                    pending_until = 0
                    next_action = now() + 3 * self.speed
                await asyncio.sleep(0.6 * self.speed)
                continue
            if state == "empty":
                opens = selections = 0
                if empty_since is None:
                    empty_since = t
                await self.status("verify")
                if t - empty_since >= 2.0 * self.speed:
                    self.checks += 1
                    if confirmed_after_reload:
                        await self.status("done")
                        return
                    # Reopen a freshly loaded Inbox. This catches optimistic UI
                    # updates and unreads that arrived during the first check.
                    await self.status("verify")
                    confirmed_after_reload = True
                    pending_until = unchanged_bulk = 0
                    empty_since = last = None
                    shortcut_used = False
                    await self.page.reload(wait_until="domcontentloaded", timeout=45000)
                    continue
            elif state in ("mark", "single"):
                opens = selections = 0
                confirmed_after_reload = False
                self.checks = 0
                if t >= next_action and age >= 0.55:
                    if unchanged_bulk >= 3 or self.actions >= 200:
                        raise Attention("left")
                    await self.status("marking")
                    if await self.click(state):
                        self.actions += 1
                        if state == "mark":
                            unchanged_bulk += 1
                            pending_until = now() + 7 * self.speed
                        else:
                            pending_until = 0
                        next_action = now() + (4 if state == "mark" else 1.5) * self.speed
                        await self.status("marking")
            elif state in ("open", "unreads", "shortcut"):
                if not self.checks and not self.actions:
                    await self.status("opening")
                if state == "shortcut":
                    if not shortcut_used and age >= 2:
                        if self.where() == "app":
                            await self.page.keyboard.press("Control+i")
                            shortcut_used = True
                    elif age > 15:
                        raise Attention("unknown")
                elif age >= 0.4:
                    if state == "open":
                        if opens >= 2:
                            raise Attention("unknown")
                        opens += 1
                    else:
                        if selections >= 2:
                            raise Attention("unknown")
                        selections += 1
                    if await self.click(state):
                        await asyncio.sleep(1.1 * self.speed)
                        continue
            elif state == "loading":
                if age > 45:
                    raise Attention("network")
            elif age > 10:
                raise Attention("unknown")
            await asyncio.sleep(0.4 * self.speed)
