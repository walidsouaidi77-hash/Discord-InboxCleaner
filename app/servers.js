// Discord Web only. Inspect the server rail and its context menu. The return
// value contains local navigation keys and status flags, never server names.
(args) => {
  "use strict";
  const {op,key,position,mentionsOnly=false}=args;
  const nodeRequest = ["folder","guild","read"].includes(op);
  const fail = code => nodeRequest ? null : {error:code};
  if (location.origin !== "https://discord.com" || !location.pathname.startsWith("/channels/"))
    return fail("outside");
  const visible = n => {
    if (!n || n.closest('[hidden],[inert],[aria-hidden=true]')) return false;
    const r=n.getBoundingClientRect(), style=getComputedStyle(n);
    return r.height>0 && r.width>0 && style.visibility==="visible" && style.opacity!=="0";
  };
  const find = (base,css)=>[...base.querySelectorAll(css)].filter(visible);
  const clean = s=>(s||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").trim()
                           .replace(/\s+/g," ").toLowerCase();
  const labels=n=>[n.getAttribute("aria-label"),n.getAttribute("title"),n.innerText].map(clean);
  // In Mentions only mode, a white unread dot or a generic notification
  // is insufficient. Require a positive server mention counter. Never
  // inherit a count from another icon, including a folder or a DM.
  const itemSel='[data-list-item-id^="guildsnav___"]';
  const railSel='[data-list-id="guildsnav"],nav,[role=tree]';
  const positive=s=>/^[1-9]\d*\+?$/.test(clean(s));
  const countText=s=>clean(s).split(/[,;|·•()\[\]]/).some(part=>
      /^(?:[1-9]\d*\+? (?:new |unread |nouvelles? )?mentions?(?: non lues?)?|mentions?\s*:?\s*[1-9]\d*\+?)$/.test(part.trim()));
  const painted=n=>{
    const rect=n.getBoundingClientRect();
    if(!rect.height || !rect.width) return false;
    for(let a=n;a && !a.matches(railSel);a=a.parentElement){
      const style=getComputedStyle(a);
      if(a.hidden || style.visibility!=="visible" || style.opacity==="0") return false;
    }
    return true;
  };
  const serverBox=(n,rail)=>{
    const box=n.closest('[class*="listItem_"],li') || n.parentElement || n;
    if(!rail || box===rail || !rail.contains(box) || box.querySelectorAll(itemSel).length>1) return n;
    if([...box.querySelectorAll('a[href^="/channels/"]')].some(a=>a!==n && !a.contains(n) && !n.contains(a))) return n;
    return box;
  };
  const isDM=n=>!!(n.closest('a[href^="/channels/@me"],[class*="privateChannels_"],[class*="directMessages_"],[class*="dmIcon_"],[class*="privateChannel_"]') ||
                     n.querySelector('a[href^="/channels/@me"]'));
  const hasMention=(n,box)=>{
    if (isDM(n) || !painted(n)) return false;
    const labels=[n,box].map(x=>clean(x.getAttribute("aria-label")));
    if(labels.some(x=>/(?:^|[,;|·•(] *)(?:0|no|aucune) mentions?\b/.test(x))) return false;
    if([n,box].some(x=>x.getAttribute("data-mention-count")==="0")) return false;
    if(labels.some(countText) || [n,box].some(x=>positive(x.getAttribute("data-mention-count")))) return true;
    const selectors='[class*="numberBadge"],[class*="mentionsBadge"],[class*="mentionBadge"],[data-mention-count],[aria-label*="mention" i]';
    return [...box.querySelectorAll(selectors)].some(x=>{
      if(!painted(x) || isDM(x) || x.closest('[class*="folderPreview"],[class*="eventBadge"],[class*="voiceBadge"],[class*="notificationBadge"]')) return false;
      const label=clean(x.getAttribute("aria-label"));
      if(countText(label) || positive(x.getAttribute("data-mention-count"))) return true;
      if(/(?:unread|non lu|notifications?|events?|evenements?|participants?|friend requests?|0 mentions?\b)/.test(label)) return false;
      if(!x.matches('[class*="numberBadge"],[class*="mentionsBadge"],[class*="mentionBadge"]')) return false;
      return positive(x.getAttribute("data-badge-count") || x.innerText || x.textContent);
    });
  };
  // Recheck the very same icon while the context menu is open. A badge
  // can disappear on another device before the menu receives the click.
  const stillMentioned=()=>{
    if(!/^g\d{15,22}$/.test(key)) return false;
    const id=key.slice(1);
    const selector=['','guild-','guild_','server-','server_'].map(p=>
      '[data-list-item-id="guildsnav___'+p+id+'"]').join(',')+
      ',a[href^="/channels/'+id+'/"],a[href="/channels/'+id+'"]';
    const icons=[...document.querySelectorAll(selector)].filter(n=>
      n.closest(railSel) && !n.closest('[role="menu"],article,[role="article"]') && painted(n));
    if(!icons.length || icons.some(n=>!n.contains(icons[0]) && !icons[0].contains(n))) return false;
    const n=icons[0];
    return hasMention(n,serverBox(n,n.closest(railSel)));
  };
  const menuNodes=find(document,'[role=menu]').filter(el=>!el.closest('article,[role=article]'));
  const dialogs=find(document,'[aria-modal=true],[role=alertdialog],dialog[open],[role=dialog]');
  if (dialogs.length) return fail("modal");
  if (op==="menu" || op==="read") {
    if (!menuNodes.length) return fail("absent");
    if (menuNodes.length!==1) return fail("ambiguous");
    const m=menuNodes[0];
    if (/^(?:channel|user|gdm|dm|message|guild-folder|folder|thread|stream|role|guild-channel)-/.test(m.id))
      return fail("wrongmenu");
    const items=find(m,'[role=menuitem],button').filter(n=>n.closest('[role=menu]')===m);
    const serverMenu = /^(?:guild|server)-context/.test(m.id) ||
                       items.some(n=>/^(?:guild|server)-context-/.test(n.id)) ||
                       labels(m).slice(0,2).some(x=>/^(?:(?:server|guild) (?:actions|menu)|(?:menu|actions) (?:du )?serveur)$/.test(x));
    if (mentionsOnly && (!serverMenu || !stillMentioned())) return fail("unchecked");
    const isRead = /^(?:mark (?:this server |server |all channels )?(?:as )?read|marquer (?:ce serveur |le serveur )?comme lu|marquer tous les salons comme lus|tout marquer comme lu)(?:\s*\(?(?:shift|maj)\s*\+?\s*(?:esc(?:ape)?|echap)\)?)?$/;
    const matches=items.filter(n=>(!n.hasAttribute("aria-haspopup") || n.getAttribute("aria-haspopup")==="false") &&
        labels(n).some(v=>isRead.test(v)) && !/leave|delete|mute|folder|channel-|user-/.test(n.id));
    if (matches.length>1) return fail("ambiguous");
    if (matches.length!==1) return fail(serverMenu?"missing":"wrongmenu");
    const item=matches[0];
    if (!serverMenu && (m.id || item.id) && !/^(?:guild|server)-/.test(item.id)) return fail("wrongmenu");
    if (item.matches(':disabled,[aria-disabled=true],[class*="disabled_"]') || item.closest('[aria-disabled=true]'))
      return fail("disabled");
    return op==="read" ? item : {status:"ready"};
  }
  if (menuNodes.length) return fail("menuopen");
  if (op==="shortcut") {
    if (mentionsOnly) return {ok:false};
    return {ok: /^\d{15,22}$/.test(key) && location.pathname.split('/')[2]===key &&
      !!document.querySelector('[data-list-item-id="guildsnav___'+key+'"],a[href^="/channels/'+key+'/"]') &&
      !document.activeElement?.matches('input,textarea')};
  }
  const guildLists=find(document,'[data-list-id="guildsnav"]');
  if (guildLists.length>1) return fail("ambiguous");
  const first=find(document,itemSel)[0];
  const rail=guildLists[0] || first?.closest('nav,[role=tree]') ||
      find(document,'nav[aria-label],[role=tree][aria-label]').find(n=> /^(servers|serveurs)$/.test(clean(n.getAttribute('aria-label'))));
  if (!rail || rail.matches('[aria-busy=true]')) return fail("loading");
  // The Home button can be fixed above the scrolling part of the rail.
  let scroller=find(rail,itemSel).find(n=>/___(guild[-_]|folder[-_])?\d+$/.test(n.dataset.listItemId)) || first || rail;
  while(scroller && scroller!==document.body && scroller!==document.documentElement){
    if(scroller.scrollHeight>scroller.clientHeight+2 && /auto|scroll|overlay/.test(getComputedStyle(scroller).overflowY)) break;
    scroller=scroller.parentElement;
  }
  if(!scroller || scroller===document.body || scroller===document.documentElement) scroller=null;
  if(op==="scroll"){
    if(scroller) scroller.scrollTo({top:position,behavior:"instant"});
    return {ok:!!scroller};
  }
  const nodes=new Map(), rows=[];
  let unknown=0;
  const badge=(n,container)=>{
    const descriptive = clean(n.getAttribute('aria-label') || "")+" "+clean(container.getAttribute("aria-label")||"");
    if (/(?:^|[\s,(])(?:[1-9]\d*\+? (?:mentions?|unread|notifications?|messages? non lus?)|unread(?: messages?)?[, :)]|non lu(?:s)?[, :)])/.test(descriptive)) return true;
    // Numeric badges may be visibly painted but aria-hidden when the same
    // mention count is also provided by the icon's accessible name.
    const glyphs=[...container.querySelectorAll('[class*="numberBadge"],[class*="mentionsBadge"],[class*="mentionBadge"],[data-badge-count],[data-unread="true"],[aria-label*="mention" i]')].filter(x=>{
      const box=x.getBoundingClientRect(), css=getComputedStyle(x);
      return box.height>0 && box.width>0 && css.visibility==="visible" && css.opacity!=="0";
    });
    return glyphs.some(x=>x.getAttribute("data-unread")==="true" ||
      /^[1-9][0-9]*\+?$/.test(clean(x.getAttribute("data-badge-count")||x.innerText)) ||
      /\b[1-9]\d*\+? mentions?\b/.test(clean(x.getAttribute("aria-label"))));
  };
  const candidates=find(rail,itemSel+',a[href^="/channels/"]');
  for(const n of candidates){
    if (n.closest('[role=article],article,[role=menu]')) continue;
    const a = n.closest("a[href]") || n.querySelector('a[href^="/channels/"]');
    const path = a?.getAttribute("href")||"";
    if (path.startsWith("/channels/@me") || n.closest('[class*="privateChannels_"],[class*="directMessages_"]')) continue;
    const raw = (n.getAttribute('data-list-item-id')||"").replace(/^guildsnav___/,"");
    const id=raw.match(/^(?:(?:guild|server|folder)[-_])?(\d{1,22})$/)?.[1] ||
             path.match(/^\/channels\/(\d{15,22})(?:\/|$)/)?.[1];
    if(!id) {
      if (/^(?:guild[-_]|folder[-_]|server[-_])?\d/.test(raw)) unknown++;
      continue;
    }
    if (isDM(n)) continue;
    const wrapper=serverBox(n,rail);
    const toggle=n.matches('[aria-expanded]')? n :
      n.querySelector('[aria-expanded]') || wrapper.querySelector('[aria-expanded]');
    const folder=!!toggle || /^folder/.test(raw) || n.matches('[class*="folderButton"],[class*="folderIcon"]') ||
                 !!n.querySelector('[class*="folderPreview"],[class*="folderIcon"],[class*="folderButton"]');
    if (path && !path.startsWith("/channels/")) continue;
    if (!folder && id.length < 15) { unknown++; continue; }
    const k=(folder?"f":"g")+id;
    if (nodes.has(k)) {
      const prev=nodes.get(k);
      if(!prev.contains(n) && !n.contains(prev)) unknown++;
      continue;
    }
    let expanded=null;
    if (folder) {
      const value=toggle?.getAttribute("aria-expanded");
      if (value==="true"||value==="false") expanded=value==="true";
      else {
        const group=n.closest('[class*="folderGroup_"],[class*="folderGroupWrapper_"]');
        if (group) expanded=!!find(group,itemSel).find(s=>s!==n && !n.contains(s));
      }
    }
    nodes.set(k, n);
    const ping=!folder && hasMention(n,wrapper);
    rows.push({key:k,folder,expanded,mention:ping,badge:mentionsOnly?ping:(ping||badge(n,wrapper))});
  }
  if (nodeRequest) {
    const found=rows.find(r=>r.key===key);
    if(!found || found.folder!==(op==="folder") || (found.folder && found.expanded===null)) return null;
    if (mentionsOnly && op==="guild" && !found.mention) return null;
    return nodes.get(key);
  }
  const ready=rows.length || (candidates.some(n=>/___(?:home|@me|direct-messages)$/.test(n.dataset.listItemId||"")) &&
    candidates.some(n=>/___(?:create-join-container|guild-add|add-server|create-join-button)$/.test(n.dataset.listItemId||"")));
  if(!ready && !unknown) return fail("loading");
  const r=scroller?.getBoundingClientRect();
  if (r) for(const row of rows){
    const box=nodes.get(row.key).getBoundingClientRect();
    row.onScreen=box.bottom>r.top+1 && box.top<r.bottom-1;
  }
  return {rows,unknown, top:scroller?.scrollTop||0, height:scroller?.clientHeight||0,
          limit:scroller ? scroller.scrollHeight-scroller.clientHeight:0};
}
