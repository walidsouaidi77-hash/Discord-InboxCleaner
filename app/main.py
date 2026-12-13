"""SAKARAT77 • local dashboard and isolated Discord Web window."""
import asyncio
import os
import subprocess
import sys
from contextlib import suppress
from pathlib import Path

from playwright.async_api import async_playwright, Error as BrowserError, TimeoutError as BrowserTimeout
from inbox import Attention, HOME, screen
from servers import Sweep

UI = Path(__file__).with_name("index.html").resolve().as_uri()
BASE = Path(os.getenv("LOCALAPPDATA") or Path.home() / ".local" / "share") / "SAKARAT77" / "Inbox"


class Panel:
    def __init__(self, context, page):
        self.context = context
        self.ui = page
        self.discord = None
        self.worker = None
        self.closed = asyncio.Event()
        self.current = {"code": "ready", "actions": 0, "checks": 0, "busy": False}

    def trusted(self):
        return not self.ui.is_closed() and self.ui.url == UI

    async def show(self, code, actions=0, checks=0, busy=True, stats=None):
        self.current = dict(code=code, actions=actions, checks=checks, busy=busy and code != "done", stats=stats or {})
        if self.trusted():
            with suppress(BrowserError):
                await self.ui.evaluate("s => window.render?.(s)", self.current)
                if not self.current["busy"] or code in {"opening","finding"}:
                    await self.ui.bring_to_front()

    async def discord_tab(self):
        if self.discord is None or self.discord.is_closed() or screen(self.discord.url) == "outside":
            self.discord = await self.context.new_page()
            await self.discord.goto(HOME, wait_until="domcontentloaded", timeout=60000)
        return self.discord

    async def work(self, inspect_only=False, servers_only=False, mentions_only=False):
        job = None
        try:
            if not inspect_only:
                await self.show("connecting",stats=dict(only=servers_only or mentions_only, mentions=mentions_only))
            page = await self.discord_tab()
            if inspect_only:
                await page.bring_to_front()
                return
            job = Sweep(page, self.show, servers_only=servers_only, mentions_only=mentions_only)
            # A persistent redirect to the login page is handled by Sweep.run().
            await asyncio.wait_for(job.run(), timeout=1200)
            return
        except asyncio.CancelledError:
            code = "stopped"
        except Attention as error:
            code = str(error)
        except (BrowserTimeout, asyncio.TimeoutError):
            code = "network"
        except BrowserError:
            code = "closed" if self.discord is not None and self.discord.is_closed() else "network"
        except Exception as error:
            print("Unexpected error:", type(error).__name__)
            code = "blocked"
        await self.show(code, job.actions if job else 0, job.checks if job else 0, False, job.stats() if job else {})

    def command(self, source, action):
        if not self.trusted() or source["frame"] != self.ui.main_frame:
            return
        active = self.worker and not self.worker.done()
        if action == "sync":
            return self.current
        if action == "stop":
            if active:
                self.worker.cancel()
        elif action == "discord" and active:
            if self.discord and not self.discord.is_closed():
                asyncio.create_task(self.discord.bring_to_front())
        elif action in ("start", "servers", "mentions", "discord") and not active:
            self.worker = asyncio.create_task(self.work(action == "discord", action == "servers", action == "mentions"))

    async def serve(self):
        self.ui.on("close", lambda *_: self.closed.set())
        self.context.on("close", lambda *_: self.closed.set())
        await self.ui.expose_binding("inboxControl", self.command)
        await self.ui.goto(UI)
        await self.ui.bring_to_front()
        self.ui.on("framenavigated", lambda frame: self.closed.set()
                   if frame == self.ui.main_frame and frame.url != UI else None)
        await self.closed.wait()
        if self.worker and not self.worker.done():
            self.worker.cancel()
            with suppress(asyncio.CancelledError, BrowserError):
                await self.worker


async def launch(pw):
    BASE.mkdir(parents=True, exist_ok=True)
    # Keep the selected browser's data separate from personal browser profiles.
    for channel in ("msedge", "chrome", None):
        if channel is None and not Path(pw.chromium.executable_path).exists():
            print("No available Edge or Chrome. Installing a private Chromium build...")
            subprocess.run([sys.executable, "-I", "-m", "playwright", "install",
                            "--no-shell", "chromium"], check=True)
        try:
            return await pw.chromium.launch_persistent_context(
                str(BASE / ("profile-" + (channel or "chromium"))), channel=channel,
                headless=False, no_viewport=True, chromium_sandbox=True, accept_downloads=False,
                args=["--window-size=1120,840"], timeout=35000)
        except BrowserError as error:
            # Switching profiles on a locked running instance is confusing.
            if "executable doesn't exist" in str(error).lower() or "is not found" in str(error).lower():
                continue
            raise
    raise RuntimeError("No supported browser")


async def main():
    async with async_playwright() as pw:
        context = await launch(pw)
        try:
            page = context.pages[0] if context.pages else await context.new_page()
            await Panel(context, page).serve()
        finally:
            with suppress(BrowserError):
                await context.close()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
    except Exception as exc:
        print("Cannot open the browser (" + type(exc).__name__ + ").")
        print("Close other SAKARAT77 windows, update Edge or Chrome and try again.")
        sys.exit(1)
