"""Offline browser tests. All HTTP(S) requests are intercepted and served in memory."""
import asyncio
import os
import sys
from pathlib import Path
from urllib.parse import urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "app"))
from main import Panel, async_playwright
from servers import Sweep
FAKE_RAIL=Path(__file__).with_name("rail.js").read_text(encoding="utf-8")
from inbox import HOME, INSPECT, Attention, Inbox, screen

MOCK = """<!doctype html><meta charset="utf-8">
<div data-list-id="guildsnav"></div>
<button aria-label="Inbox (Ctrl+I)" id="inbox">I</button>
<article><button aria-label="Mark Inbox As Read" onclick="window.unwanted=true">bad</button></article>
<div id="pop"></div>
<script>
const options = OPTIONS;
FAKE_RAIL_JS
const fr = options.fr;
const pop = document.querySelector("#pop");
let n = options.total;
const empty = fr ? 'Tu es à jour !' : "You’re all caught up!";
const bulk = fr ? 'Marquer la boîte de réception comme lue' : "Mark Inbox As Read";
const single = fr ? 'Marquer comme lu' : 'Mark as Read';
const tab = fr ? 'Messages non lus' : 'Unreads';
function cleared(){
  if (!options.stuck) n=options.rows ? n-1 : 0;
  const d=document.querySelector("#confirm");
  if(d)d.remove();
  sessionStorage.clicks=Number(sessionStorage.clicks||0)+1;
  if(!options.stuck)display(true);
}
function mark(){
  if(options.confirm) {
    const d = document.createElement('div');
    d.id="confirm";
    d.setAttribute("role","alertdialog");
    d.innerHTML='<h2>'+ (options.other?'Something else':bulk) + '?</h2><button onclick="cleared()">Confirm</button><button>Cancel</button>';
    document.body.appendChild(d);
  } else cleared();
}
function display(selected){
  let content = n ? '<article><h3>'+empty+'</h3><button aria-label="'+bulk+'" onclick="window.unwanted=true">bad</button></article>' : '<div class="emptyState_X"><h3>'+empty+'</h3></div>';
  if(options.rows && n)content+='<div class="channelHeader_X"><button aria-label="'+single+'" onclick="mark()">one</button></div>';
  pop.innerHTML='<section role="dialog" aria-label="Inbox"><div role="tablist"><div role="tab" aria-selected="'+selected+'" aria-controls="items" onclick="display(true)">'+tab+'</div><div role="tab">Mentions</div></div>'+
    (n && selected && !options.rows? '<button aria-label="'+bulk+'" onclick="mark()">all</button>':'')+
    '<div role="tabpanel" id="items">'+(selected?content:'<h3>'+empty+'</h3>')+'</div></section>';
}
const launch=document.querySelector('#inbox');
launch.onclick=()=>display(!options.mentions);
if(fr) launch.setAttribute('aria-label','Boîte de réception');
if(options.shortcut){
 launch.remove();
 document.addEventListener('keydown',e=>{if(e.ctrlKey && e.key==='i'){e.preventDefault();display(true);}});
}
</script>"""


async def tests(browser):
    import json
    ctx = await browser.new_context(service_workers="block")
    loads = []
    config = {}
    async def route(r):
        if r.request.url.startswith("https://discord.com/channels/"):
            assert r.request.resource_type == "document"
            seq = config["loads"]
            data = {**config, "pass":len(loads)+1, "total":seq[min(len(loads),len(seq)-1)]}
            loads.append(data["total"])
            await r.fulfill(content_type="text/html",body=MOCK.replace("OPTIONS",json.dumps(data)).replace("FAKE_RAIL_JS",FAKE_RAIL))
        elif r.request.url == "https://discord.com/login":
            await r.fulfill(content_type="text/html",body="<button>Sign in</button>")
        elif urlsplit(r.request.url).scheme in {"http","https"}:
            await r.abort()
        else:
            await r.continue_()
    await ctx.route("**/*",route)
    async def setup(seq,**opts):
        config.clear()
        config.update(loads=seq,**opts)
        loads.clear()
        page=await ctx.new_page()
        await page.goto(HOME)
        return page
    async def run(name,seq,expected,error=None,**opts):
        page=await setup(seq,**opts)
        logs=[]
        async def report(*args):
            logs.append(args)
        job=Inbox(page,report,speed=.08)
        try:
            await asyncio.wait_for(job.run(),12)
            assert not error and logs[-1]==("done",expected,2),logs
            assert loads==seq,loads
        except Attention as e:
            assert str(e)==error,(e,logs)
            assert "done" not in [s[0] for s in logs]
        assert job.actions==expected,(name,logs)
        assert not await page.evaluate("window.unwanted")
        if not error:
            assert await page.evaluate("Number(sessionStorage.clicks||0)")==expected
        print("PASS",name)
        await page.close()

    await run("bulk and a trusted confirmation", [900,0],1,confirm=True)
    await run("French Inbox starting on Mentions", [15,0],1,fr=True,mentions=True)
    await run("empty at the start", [0,0],0)
    await run("new unread on verification", [20,1,0],2)
    await run("per-group fallback", [3,0],3,rows=True)
    await run("keyboard fallback", [9,0],1,shortcut=True)
    await run("unrelated modal remains untouched", [111],1,error="modal",confirm=True,other=True)
    await run("stale bulk action never reports success", [4],3,error="left",stuck=True)
    await run("nonresponsive row is bounded", [30],3,error="left",stuck=True,rows=True)
    page=await setup([1])
    assert screen("https://discord.com.example.com/channels/1")=="outside"
    assert screen("http://discord.com/channels/1")=="outside"
    assert screen("https://discord.com/login")=="login"
    assert screen("https://discord.com")=="outside"
    assert screen("https://discord.com/channels/@me")=="app"
    print("PASS origin and sign-in restrictions")
    shell='<div role="dialog"><div role="tab" aria-selected="true">Unreads</div>{}</div>'
    for case,html,want in [
        ("no controls", "", "unknown"),
        ("disabled is insufficient", '<button disabled>Mark Inbox as Read</button>', "unknown"),
        ("text in a message is not an empty state", "<article><h2>You're all caught up!</h2></article>", "unknown"),
        ("positive unread message", "<h3>You have unread messages</h3>", "unknown"),
        ("busy UI", '<div aria-busy="true"><h3>All caught up!</h3></div>', "loading"),
        ("two possible bulk buttons", '<button>Mark all as read</button><button>Mark all as read</button>', "ambiguous"),
        ("button inside a message component", '<div class="actionRow_a"><button>Mark all as read</button></div>', "unknown"),
        ("hidden state", '<h3 hidden>All caught up!</h3>', "unknown"),
        ("legitimate empty state", '<h3>No unread messages</h3>', "empty"),
        ("wrong dialog", '<div role="alertdialog"><h3>Leave server?</h3><button>Confirm</button></div>', "modal")
    ]:
        await page.set_content(shell.format(html))
        got=await page.evaluate(INSPECT,"state")
        assert got==want,(case,got)
        print("PASS",case)
    await page.goto("https://discord.com/login")
    assert await page.evaluate(INSPECT,"state")=="outside"
    events=[]
    async def report(*args):
        events.append(args)
    job=asyncio.create_task(Inbox(page,report,speed=.06).run())
    await asyncio.sleep(.3)
    assert events[-1][0]=="signin"
    job.cancel()
    try: await job
    except asyncio.CancelledError: pass
    assert page.url.endswith("/login")
    print("PASS cancelled during login")
    await page.close()

    async def scan(name,rail,*,only=True,fr=False,status="done",expected=(),blocked=(),count=None,seq=(0,0),mentions=False,targets=None):
        page=await setup(seq,rail=rail,fr=fr)
        history=[]
        async def report(*args):
            history.append(args)
        sweep=Sweep(page,report,servers_only=only,mentions_only=mentions,speed=.085)
        try:
            await asyncio.wait_for(sweep.run(),timeout=24)
            got=history[-1][0]
        except Attention as exc:
            got=str(exc)
        events=await page.evaluate("JSON.parse(sessionStorage.events||'[]')")
        assert got==status,(name,got,history[-2:],events)
        assert "BAD" not in events and set(expected).issubset(events),(name,events)
        assert not set(blocked).intersection(events),(name,events)
        if count is not None:
            assert len(sweep.visited)==count,(name,sweep.stats(),events)
        if mentions:
            assert not any(t.startswith("visit") or t.startswith("s") for t in events),events
            if targets is not None:
                assert {int(t[4:]) for t in events if t.startswith("menu")}==set(targets),(name,events)
                assert {int(t[4:]) for t in events if t.startswith("read")}<=set(targets),(name,events)
            assert sweep.stats()["mentions"] and sweep.stats()["only"]
            assert not any(t[0] in ("opening","marking","verify") for t in history)
        if only or mentions:
            assert await page.evaluate('Number(sessionStorage.clicks||0)')==0
        if status!="done": assert all(e[0]!="done" for e in history)
        print("PASS",name)
        await page.close()

    await scan("mentions filter separates regular unreads from pings",dict(count=5,unread=[1,2,3,4],
               ordinary=[1,4],silent=3),mentions=True,only=False,targets=[2],count=5,expected=["read2"],seq=[7,7])
    await scan("zero mentions leaves all server menus and DMs alone",dict(count=4,unread=[1,2,3,4],
               ordinary=[1,2],silent=3,zero=4),mentions=True,targets=[],count=4)
    await scan("notification, unrelated counters and hidden badges are ignored",dict(count=5,unread=[1,2,3,4,5],
               notification=1,generic=2,event=3,hiddenBadge=4,overflow=5),mentions=True,targets=[5],expected=["read5"])
    await scan("folder counter never selects every member",dict(count=2,folder=4,unread=[1,4,5,6],ordinary=[1,4,6],
               aria=5,folderBadge=True),mentions=True,targets=[5],fr=True,expected=["expand","collapse","read5"],count=6)
    await scan("mentions rechecked after refresh",dict(count=3,unread=[1,2],ordinary=[2],late=3),
               mentions=True,targets=[1,3],expected=["read1","read3"])
    await scan("badge disappears while opening menu",dict(count=2,unread=[1,2],ordinary=[1],disappear=2),
               mentions=True,targets=[2],blocked=["read2"])
    await scan("stuck ping leaves unrelated servers alone",dict(count=2,unread=[1,2],ordinary=[2],stuck=1),
               mentions=True,targets=[1],status="badges")
    await scan("missing option cannot fall back to visiting a server",dict(count=2,unread=[1,2],ordinary=[2],missing=1),
               mentions=True,targets=[1],status="badges",blocked=["read1"])
    await scan("visible 99+ badge inside a folder",dict(count=1,folder=2,unread=[2,3],ordinary=[3],overflow=2,decorative=2),
               mentions=True,targets=[2],expected=["read2"])
    await scan("server anchor badge",dict(count=2,unread=[2],link=2),
               mentions=True,targets=[2],expected=["read2"])

    await scan("empty Inbox plus server mentions",dict(count=3,unread=[2],aria=2),
               expected=["menu1","menu2","menu3","read2"],blocked=["read1","read3"],count=3,only=False)
    await scan("French server menus, folders and scrolling",dict(count=4,folder=3,unread=[2,5,7],link=3),fr=True,
               expected=["menu3","read2","read5","read7","expand","collapse"],count=7)
    await scan("already open folder stays open",dict(count=1,folder=2,expanded=True,unread=[3]),
               expected=["read3"],blocked=["collapse"],count=3)
    await scan("no visible badge but active menu",dict(count=2,unread=[1],silent=1),expected=["read1"],count=2)
    await scan("new mention after refresh",dict(count=2,late=2),expected=["read2"],count=2)
    await scan("persistent mention uses only verified server shortcut",dict(count=2,unread=[1],shortcut=1),
               expected=["read1","visit1","s1"],blocked=["s2"],count=2)
    await scan("missing server menu item activates verified shortcut",dict(count=1,unread=[1],missing=1),
               expected=["visit1","s1"],count=1)
    await scan("wrong server route never receives shortcut",dict(count=1,unread=[1],missing=1,badRoute=1),
               expected=["visit1"],blocked=["s1"],status="badges")
    await scan("stuck red badge cannot pass",dict(count=2,unread=[2],stuck=2),
               expected=["read2","s2"],status="badges")
    await scan("foreign context menu is skipped",dict(count=2,unread=[1,2],wrong=1),
               expected=["read2"],blocked=["read1","visit1"],status="badges")
    await scan("ambiguous menu never clicked",dict(count=1,unread=[1],ambiguous=1),
               blocked=["read1"],status="ambiguous")
    await scan("missing rail cannot report success",dict(hide=True),status="rail")
    await scan("servers only leaves inbox alone",dict(count=2,unread=[2]),expected=["read2"],count=2,seq=[9,9])
    await scan("DM and server combined",dict(count=2,unread=[1]),expected=["read1"],count=2,only=False,seq=[5,0])

    await scan("visible numeric badge with redundant aria hidden",dict(count=2,late=1,decorative=1),
               expected=["read1"],count=2)
    page=await setup([0],rail=dict(count=6,unread=[1,2,3,4,5,6]))
    progressed=asyncio.Event()
    async def progress(*args):
        if args[-1]["marked"]>=1: progressed.set()
    work=asyncio.create_task(Sweep(page,progress,servers_only=True,speed=.4).run())
    await asyncio.wait_for(progressed.wait(),10)
    work.cancel()
    try: await work
    except asyncio.CancelledError: pass
    await asyncio.sleep(.25)
    events=await page.evaluate("JSON.parse(sessionStorage.events||'[]')")
    assert "read1" in events and "read2" not in events,events
    await page.close()
    print("PASS Stop during server pass prevents subsequent clicks")

    # Start and Stop using the actual dashboard binding. Never visit a live site.
    config.clear()
    config.update(loads=[5,0],rail=dict(count=2,unread=[1]))
    loads.clear()
    ui=await ctx.new_page()
    app=Panel(ctx,ui)
    task=asyncio.create_task(app.serve())
    await ui.wait_for_selector('#go:enabled',timeout=5000)
    logo=ui.locator(".brand")
    assert (await logo.inner_text()).strip()=="SAKARAT77"
    await ui.emulate_media(reduced_motion="no-preference")
    first=await logo.evaluate("n=>getComputedStyle(n).filter")
    await ui.wait_for_timeout(170)
    assert first!=await logo.evaluate("n=>getComputedStyle(n).filter")
    print("PASS animated SAKARAT77 logo")
    await ui.locator("#help").click()
    await ui.locator("#close").click()
    await ui.locator("[lang=fr]").click()
    assert "Serveurs avec mentions" in await ui.locator("h1").inner_text()
    assert await ui.locator("#mentions").is_checked()
    await ui.locator("button[lang=en]").click()
    assert not await ui.evaluate("window.innerWidth < document.body.scrollWidth")
    await ui.locator("#discord").click()
    await asyncio.sleep(.4)
    assert app.discord and await app.discord.evaluate("typeof window.inboxControl")== "undefined"
    assert await app.discord.evaluate("Number(sessionStorage.clicks||0)")==0
    print("PASS manual mode does not click and dashboard binding is isolated")
    await ui.locator("#go").click()
    await ui.wait_for_selector("body[data-status=busy]",timeout=3000)
    await ui.locator("#go").click()
    await ui.wait_for_function("document.querySelector('h1').innerText==='Stopped'",timeout=5000)
    assert await app.discord.evaluate("Number(sessionStorage.clicks||0)")==0
    print("PASS dashboard Start, Stop and language switching")
    config.update(loads=[7,7],rail=dict(count=3,unread=[1,2],ordinary=[1]))
    loads.clear()
    await app.discord.reload()
    await ui.locator("#go").click()
    await ui.wait_for_selector("body[data-status=done]",timeout=30000)
    assert "Mention check complete" in await ui.locator("#headline").inner_text()
    assert "1 matched" in await ui.locator("#summary").inner_text()
    assert await app.discord.evaluate("Number(sessionStorage.clicks||0)")==0
    assert await app.discord.evaluate("JSON.parse(sessionStorage.events||'[]')")==["menu2","read2"]
    print("PASS dashboard starts in Mentions only and spares DMs")
    await ui.locator("#all").check()
    config.update(loads=[5,0],rail=dict(count=2,unread=[1]))
    loads.clear()
    await app.discord.reload()
    await ui.locator("#go").click()
    await ui.wait_for_selector("body[data-status=done]",timeout=36000)
    assert "2/2" in await ui.locator("#counts").inner_text()
    assert loads==[5,0],loads
    print("PASS complete dashboard run and reload")
    assert "2 / 2" in await ui.locator("#summary").inner_text()
    await ui.locator("#only").check()
    await ui.locator("#go").click()
    await ui.wait_for_selector("body[data-status=done]",timeout=36000)
    assert "Server check complete" in await ui.locator("#headline").inner_text()
    print("PASS servers-only dashboard switch")
    await ui.close()
    await asyncio.wait_for(task,3)
    await ctx.close()


async def main():
    async with async_playwright() as p:
        opts={"headless":True}
        if os.getenv("TEST_CHROMIUM"):
            opts["executable_path"]=os.environ["TEST_CHROMIUM"]
        elif os.name=="nt":
            opts["channel"]=os.getenv("TEST_CHANNEL","msedge")
        browser=await p.chromium.launch(**opts)
        try: await tests(browser)
        finally: await browser.close()

if __name__=="__main__":
    asyncio.run(main())
