"""Walk the visible Discord server rail, including folders and scroll pages."""
import asyncio
from pathlib import Path
from urllib.parse import urlsplit

from playwright.async_api import Error as BrowserError, TimeoutError as BrowserTimeout
from inbox import Attention, Inbox, INSPECT, HOME, screen

RAIL = Path(__file__).with_name("servers.js").read_text(encoding="utf-8")


class Sweep:
    def __init__(self, page, report, *, servers_only=False, mentions_only=False, speed=1.0):
        self.page = page
        self.report = report
        self.mentions = mentions_only
        self.only = servers_only or mentions_only
        self.matched = set()
        self.speed = speed
        self.box = Inbox(page, self._inbox, speed=speed)
        self.visited = set()
        self.acted = set()
        self.uncertain = set()
        self.changed_folders = set()
        self.server_clicks = 0
        self.remaining = 0
        self.round = 0
        self.total = 0
        self.server_status = None
        self.inbox_status = None
        self.unidentified = False

    @property
    def actions(self):
        return self.box.actions + self.server_clicks

    @property
    def checks(self):
        return self.box.checks

    def stats(self):
        return dict(visited=len(self.visited), total=self.total, marked=len(self.acted),
                    left=self.remaining, only=self.only, scan=self.round,
                    mentions=self.mentions, matched=len(self.matched))

    async def say(self, code, busy=True):
        await self.report(code, self.actions, self.checks, busy, self.stats())

    async def _inbox(self, code, actions, checks):
        if code != "done":
            await self.say(code)

    async def pause(self, seconds):
        await asyncio.sleep(seconds * self.speed)

    def check_url(self):
        if self.page.is_closed():
            raise Attention("closed")
        if screen(self.page.url) != "app":
            raise Attention("outside")

    async def info(self, op="list", **kwargs):
        self.check_url()
        return await self.page.evaluate(RAIL, dict(op=op, mentionsOnly=self.mentions, **kwargs))

    async def click(self, kind, key, *, right=False):
        self.check_url()
        if self.mentions and kind == "guild" and not right:
            return False
        handle = await self.page.evaluate_handle(RAIL, dict(op=kind, key=key, mentionsOnly=self.mentions))
        try:
            item = handle.as_element()
            if not item:
                return False
            await item.click(button="right" if right else "left", timeout=2600)
            return True
        except BrowserTimeout:
            return False
        finally:
            await handle.dispose()

    async def ready(self, *, allow_login=False):
        # No interaction with authentication pages. Account changes mid-run
        # end the operation rather than applying the same run to another user.
        waiting = False
        closed_inbox = False
        for _ in range(110):
            if self.page.is_closed():
                raise Attention("closed")
            if screen(self.page.url) == "login" and allow_login:
                await self.say("signin")
                await self.page.bring_to_front()
                for _ in range(1200):
                    if self.page.is_closed():
                        raise Attention("closed")
                    if screen(self.page.url) != "login":
                        break
                    await self.pause(.5)
                else:
                    raise Attention("expired")
                waiting = False
                continue
            self.check_url()
            if not waiting:
                await self.say("finding")
                waiting = True
            try:
                data = await self.info()
                if "error" not in data:
                    await self.pause(.5)
                    return
                if data["error"] == "modal":
                    # Only close a recognized Inbox, never a confirmation.
                    if await self.page.evaluate(INSPECT,"state") in {"mark","single","empty","unreads"}:
                        if closed_inbox:
                            raise Attention("modal")
                        closed_inbox = True
                        await self.page.keyboard.press("Escape")
                        await self.pause(.65)
                        continue
                    raise Attention("modal")
                if data["error"] != "loading":
                    raise Attention(data["error"])
            except BrowserError:
                if self.page.is_closed():
                    raise Attention("closed") from None
            await self.pause(.35)
        raise Attention("rail")

    async def current(self):
        info = await self.info()
        if "error" in info:
            raise Attention("rail" if info["error"] == "loading" else info["error"])
        if info["unknown"]:
            self.unidentified = True
        return info

    async def dismiss_menu(self):
        state = (await self.info("menu")).get("error")
        if state == "absent":
            return
        if state in {"modal","ambiguous","outside"}:
            raise Attention(state)
        await self.page.keyboard.press("Escape")
        for _ in range(10):
            await self.pause(.08)
            if (await self.info("menu")).get("error") == "absent":
                return
        raise Attention("menuopen")

    async def shortcut(self, key):
        # Secondary route only for a remaining badge or a known server menu
        # with no matching action. Confirm the exact selected server first.
        if self.mentions or not await self.click("guild",key):
            return False
        expected = key[1:]
        for _ in range(20):
            await self.pause(.2)
            self.check_url()
            if urlsplit(self.page.url).path.split("/")[2] == expected:
                await self.pause(.45)
                if (await self.info("shortcut",key=expected)).get("ok"):
                    await self.page.keyboard.press("Shift+Escape")
                    return True
                return False
        return False

    async def mark(self, row):
        key = row["key"]
        acted = False
        if self.mentions and not row["mention"]:
            return "skip"
        if self.mentions:
            self.matched.add(key)
        if not self.mentions and self.round > 1 and row["badge"] and key in self.acted:
            acted = await self.shortcut(key)
        if not acted:
            if not await self.click("guild",key,right=True):
                return "uncertain"
            for _ in range(16):
                await self.pause(.12)
                menu = await self.info("menu",key=key)
                reason = menu.get("error")
                if reason != "absent":
                    break
            if reason in {"ambiguous","modal","outside"}:
                raise Attention(reason)
            if not reason:
                acted = await self.click("read", key)
                await self.pause(.25)
            await self.dismiss_menu()
            if reason == "disabled" and not row["badge"]:
                return "clear"
            if reason == "wrongmenu":
                return "uncertain"
            if not self.mentions and not acted and (reason == "missing" or (reason == "disabled" and row["badge"])):
                acted = await self.shortcut(key)
        if not acted:
            return "uncertain"
        self.acted.add(key)
        self.server_clicks += 1
        await self.pause(.55)
        return "marked"

    async def expand(self, row):
        key = row["key"]
        if row["expanded"] is None:
            self.unidentified = True
            return
        if row["expanded"]:
            return
        if not await self.click("folder",key):
            self.unidentified = True
            return
        self.changed_folders.add(key)
        await self.pause(.45)
        for _ in range(10):
            data = await self.current()
            if any(r["key"] == key and r["expanded"] for r in data["rows"]):
                return
            await self.pause(.15)
        self.unidentified = True

    async def walk(self, *, restore=False, verify=False):
        # Walk overlapping viewports so recycled off-screen rows are not lost.
        data = await self.current()
        start = data["top"]
        seen, badges, folders = set(), set(), set()
        if start > 0:
            await self.info("scroll",position=0)
            await self.pause(.25)
        for _ in range(1400):
            data = await self.current()
            rows = data["rows"]
            self.total = max(self.total, len(self.visited | {r["key"] for r in rows if not r["folder"]}))
            visible = [r for r in rows if r.get("onScreen",True)]
            # Unchanged icons can share one snapshot during verification.
            prior = len(self.visited)
            for entry in visible:
                k = entry["key"]
                # Scan unbadged servers in batches. They must never have
                # their menu opened in the mentions-only mode.
                if self.mentions and not restore and not entry["folder"] and not entry["mention"]:
                    seen.add(k)
                    self.visited.add(k)
                    self.uncertain.discard(k)
                    continue
                if not entry["folder"] and (restore or (
                        k in self.visited and k not in self.uncertain and not entry["badge"])):
                    seen.add(k)
            if self.mentions and len(self.visited) != prior:
                await self.say("servers" if self.round == 1 else "rescan")
            fresh = [r for r in visible if r["key"] not in seen]
            if not fresh:
                if data["top"] >= data["limit"]-1:
                    break
                await self.info("scroll",position=min(data["limit"],data["top"]+max(1,data["height"]*.72)))
                await self.pause(.2)
                if (await self.current())["top"] <= data["top"] + .5:
                    self.unidentified = True
                    break
                continue
            row = fresh[0]
            key = row["key"]
            seen.add(key)
            if row["folder"]:
                folders.add(key)
                if not restore:
                    await self.expand(row)
                elif key in self.changed_folders and row["expanded"]:
                    if await self.click("folder",key):
                        self.changed_folders.discard(key)
                        await self.pause(.3)
                continue
            if restore:
                continue
            if row["badge"]:
                badges.add(key)
            if verify:
                if key not in self.visited:
                    self.uncertain.add(key)
                continue
            if key not in self.visited or key in self.uncertain or row["badge"]:
                await self.say("servers" if self.round == 1 else "rescan")
                result = await self.mark(row)
                self.visited.add(key)
                if result == "uncertain":
                    self.uncertain.add(key)
                else:
                    self.uncertain.discard(key)
                await self.say("servers" if self.round == 1 else "rescan")
        else:
            self.unidentified = True
        if data["height"]:
            await self.info("scroll",position=start)
            await self.pause(.18)
        return seen - folders, badges

    async def _process(self):
        self.round = 1
        # In the narrow mode start from Home even if the existing tab
        # was previously left on a channel, rather than reloading that chat.
        if self.mentions and screen(self.page.url) == "app" and self.page.url != HOME:
            await self.page.goto(HOME, wait_until="domcontentloaded",timeout=45000)
        await self.ready(allow_login=True)
        await self.say("servers")
        await self.walk()
        # The existing Inbox step still clears private/group messages, but
        # an empty Inbox alone is no longer a success condition.
        if not self.only:
            try:
                await self.box.run()
            except Attention as exc:
                if str(exc) not in {"unknown","left"}:
                    raise
                self.inbox_status = str(exc)
        self.round = 2
        await self.say("rescan")
        if self.mentions and self.page.url != HOME:
            self.check_url()
            await self.page.goto(HOME, wait_until="domcontentloaded",timeout=45000)
        elif self.only or self.inbox_status:
            await self.page.reload(wait_until="domcontentloaded",timeout=45000)
        await self.ready()
        for attempt in range(3):
            self.round = 2 + attempt
            before = self.server_clicks
            await self.say("rescan")
            seen, badges = await self.walk()
            missing = self.visited - seen
            self.remaining = len(self.uncertain | missing | badges)
            if self.server_clicks == before and not self.remaining:
                break
            await self.pause(1.4)
        else:
            seen, badges = await self.walk(verify=True)
            self.remaining = len(self.uncertain | (self.visited - seen) | badges)
        if self.remaining or self.unidentified:
            self.server_status = "badges" if self.remaining else "rail"
        if self.changed_folders:
            await self.walk(restore=True)
            if self.changed_folders:
                self.server_status = self.server_status or "folders"
        if self.server_status or self.inbox_status:
            raise Attention(self.server_status or "incomplete")
        await self.say("done",False)

    async def run(self):
        try:
            await self._process()
        except Attention as error:
            if str(error) == "rail" and self.round==1 and not self.only and not self.visited:
                # Keep the Inbox useful even if the server list layout changed.
                await self.box.run()
            raise
