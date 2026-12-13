// Inspect only controls in Discord's visible Inbox. No page text or user data
// is passed to Python. Re-evaluate before each action to avoid stale targets.
(request) => {
  "use strict";
  const result = (state, node = null) => request === "state" ? state :
    (request === state ? node : null);
  if (location.origin !== "https://discord.com" || !location.pathname.startsWith("/channels/"))
    return result("outside");
  const clean = s => (s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[’']/g,"'").replace(/\s+/g," ").trim().replace(/[.!?… :]+$/g,"");
  const visible = n => {
    if (!n || !n.getClientRects().length || n.closest('[hidden],[inert],[aria-hidden=true]')) return false;
    const css = getComputedStyle(n);
    return css.visibility === "visible" && css.opacity !== "0";
  };
  const all = (root, sel) => [...root.querySelectorAll(sel)].filter(visible);
  const message = '[role=article],article,[id^=chat-messages-],[id^=message-content-],[data-list-item-id^=chat-messages],[class*="messageContent_"],[class*="messageAccessories_"],[class*="botMessage_"],[class*="embedWrapper_"],[class*="buttonsContainer_"][class*="components_"],[class*="actionRow_"],[class*="messageListItem_"],[class*="messageAccessory_"],[class*="markup_"],[contenteditable=true]';
  const safe = n => !n.closest(message);
  const enabled = n => !n.matches(':disabled,[aria-disabled=true]') && !n.closest('[inert],[aria-disabled=true]');
  const button = 'button,[role=button]';
  const names = n => {
    const ids = (n.getAttribute('aria-labelledby') || "").split(/\s+/);
    const ref = ids.map(id => id && document.getElementById(id)).filter(Boolean)
                   .filter(safe).map(x => x.textContent).join(" ");
    const raw = [n.getAttribute('aria-label'),n.getAttribute('title'), ref,
                 n.querySelector('svg title')?.textContent,n.querySelector('svg[aria-label]')?.getAttribute('aria-label')];
    if (!n.querySelector(message) && n.childElementCount < 12) raw.push(n.innerText);
    return raw.filter(s => s && s.length <= 160).map(clean);
  };
  const matches = (n,pattern) => names(n).some(v => pattern.test(v));
  const buttons = root => all(root,button).filter(safe);
  const inbox = /^(inbox|boite de reception)(?:[ ,(·-]+(?:\d+|unread|non lu|messages? non lu|ctrl\s*\+\s*i).*)?$/;
  const unread = /^(?:unreads?|unread messages?|messages? non lus?|non lus?)(?:\s*\(?\d+\+?\)?)?$/;
  const bulk = /^(?:mark (?:the )?(?:entire inbox|inbox|all|all messages|all unreads|all channels|everything) (?:as )?read|marquer (?:la |toute la )?boite de reception comme lue?|tout marquer comme lu|marquer (?:tous les messages|tous les salons|tout) comme lus?)(?:\s*\(ctrl.*\))?$/;
  const row = /^(?:mark (?:channel |messages? )?(?:as )?read|marquer (?:le salon )?comme lus?)(?:\s*\(ctrl.*\))?$/;
  const empty = /^(?:you(?:'re| are) (?:all )?caught up|(?:you're )?all caught up(?: for now)?|you(?:'re| are) all caught up[!,]? for now|you(?:'re| are) (?:all )?up to date|you(?:'ve| have) (?:read|seen) (?:it all|everything|all (?:your )?messages)|no (?:new |more )?(?:unreads?|unread messages|unread channels|messages to read)|you (?:have (?:no|0)|don't have any) (?:unreads?|unread messages)|your inbox is empty|inbox (?:is )?empty|tu (?:es (?:a jour|a la page)|as tout (?:lu|vu)|as lu tous (?:tes|les) messages|n'as (?:plus de|aucun|pas de) messages? non lus?)|vous (?:etes a jour|avez tout lu)|tout est (?:a jour|lu)|tous les messages ont ete lus|aucun nouveau message|rien de nouveau|aucun message non lu|(?:il n'y a )?plus de messages non lus|rien a (?:lire|signaler)|ta boite de reception est vide|c'est tout pour le moment)$/;
  const dialogs = all(document, '[role=dialog],[role=alertdialog],dialog[open],[aria-modal=true]').filter(safe);
  const tabs = all(document,'[role=tab],[data-tab-id]').filter(n=>safe(n) &&
    (matches(n,unread) || /^(?:inbox[-_])?unreads$/i.test(n.getAttribute('data-tab-id') || '')));
  // Only a known read-all dialog is eligible, and only directly after a bulk action.
  const modals = dialogs.filter(d => !tabs.some(t=>d.contains(t)) &&
    (d.matches('[aria-modal=true],[role=alertdialog],dialog[open]') ||
     d.querySelector('[role=heading],h1,h2,h3,button')));
  if (modals.length>1 && !modals.every(d=>d.contains(modals.at(-1)))) return result("ambiguous");
  if (modals.length) {
    const d = modals.at(-1);
    const heading = all(d,'h1,h2,h3,[role=heading],header').filter(safe);
    const titleMatches = heading.some(h=>matches(h,bulk)) || bulk.test(clean(d.getAttribute('aria-label')));
    const actions = buttons(d).filter(n=> enabled(n) && (matches(n,bulk) || (titleMatches &&
                          matches(n,/^(?:mark as read|marquer comme lu|confirm|confirmer|yes|oui)$/))));
    if (actions.length===1 && (titleMatches || matches(actions[0], bulk))) return result('confirm',actions[0]);
    return result('modal');
  }
  if (tabs.length>1) return result('ambiguous');
  if (!tabs.length) {
    const triggers = buttons(document).filter(n=>enabled(n) && matches(n,inbox) &&
      (n.hasAttribute("aria-label") || n.hasAttribute("title") || n.closest('header,[role=toolbar]') || n.querySelector('svg')) &&
      !n.closest('nav,[role=tree],[role=listitem],[role=menu],[role=listbox],[role=tabpanel]'));
    if (triggers.length===1) return result('open',triggers[0]);
    if (triggers.length>1) return result('ambiguous');
    return result(document.querySelector('[data-list-id=guildsnav],[data-list-item-id^="guildsnav___"]') ? 'shortcut' : 'loading');
  }
  const tab = tabs[0];
  // Locate the smallest trusted panel that includes both its tab strip and body.
  const shell = '[role=dialog],[role=region],[class*="recentMentionsPopout"],[class*="inboxPopout"],[class*="messagesPopoutWrap"],[class*="popoutContainer"],[class*="inboxContainer"]';
  const panelId = tab.getAttribute('aria-controls');
  const panel = panelId ? document.getElementById(panelId) : null;
  let root = tab.closest(shell);
  const strip = tab.closest('[role=tablist]');
  const marker = '[role=tabpanel],[class*="emptyState"],[class*="emptyContainer"],[class*="scroller"],[class*="channelHeader"],[class*="recentMentions"]';
  if (!root || root.matches('[role=region]') && !root.querySelector(marker)) {
    root = null;
    for (let p=(strip||tab).parentElement,i=0; p && i<7 && p!==document.body; p=p.parentElement,i++) {
      if (p.id==='app-mount' || p.querySelector('[data-list-id=guildsnav],main,[role=main]')) break;
      const proof = all(p,'h1,h2,h3,[role=heading],[class*="title_"]').some(h=>safe(h) && matches(h,inbox)) ||
                    buttons(p).some(b=>matches(b,bulk)) || (strip && all(strip,'[role=tab]').some(t=>matches(t,/^mentions$/)));
      if (proof && ((panel && p.contains(panel)) || p.querySelector(marker))) {root=p; break;}
    }
  }
  if (!root) return result("unknown");
  const chosen = tab.getAttribute('aria-selected');
  if (chosen === "false" || (chosen===null && !visible(panel) && !tab.matches('[data-state=active],[class*="selected_"],[aria-current=true]'))) {
    return result("unreads",tab);
  }
  const body = visible(panel) && root.contains(panel) ? panel : root;
  if (body === root && all(root,'[role=tabpanel]').length>1) return result("ambiguous");
  if (all(body,'[aria-busy=true],[role=progressbar],[class*="spinner_"],[class*="loadingSpinner"]').length || body.matches('[aria-busy=true]'))
    return result('loading');
  const controls = buttons(root);
  const bulkButtons = controls.filter(n=>matches(n,bulk) && !n.closest('[role=listitem],[role=tabpanel] [class*="messageGroup"]'));
  const rows = controls.filter(n=>matches(n,row) && enabled(n) &&
    (n.hasAttribute("aria-label") || n.hasAttribute("title") || n.closest('[class*="channelHeader"],[class*="messageGroupHeader"],header')));
  const evidence = all(body,'[class*="channelHeader_"],[class*="messageGroupWrapper"],[class*="recentMentionsMessage"],[id^=chat-messages-],article,[role=article]');
  // Empty requires positive evidence in UI chrome, never a missing control or a chat message.
  const headings = all(body,'h1,h2,h3,h4,[role=heading],[class*="emptyState"] *,[class*="emptyContainer"] *,[class*="emptyState"],[class*="emptyContainer"],[class*="emptyText"],[class*="emptyHeader"],[class*="empty_"] *,[class*="emptyTitle"],[class*="emptyState" i] span,[class*="headline_"],[class*="header_"],[class*="title_"]');
  const clear = headings.some(h=>safe(h) && !h.closest('[role=listitem]') && !h.querySelector(message) &&
      h.childElementCount<4 && empty.test(clean(h.innerText)));
  if (clear && !rows.length && !evidence.length) return result('empty');
  if (bulkButtons.length>1) return result('ambiguous');
  if (bulkButtons.length===1 && enabled(bulkButtons[0])) return result('mark',bulkButtons[0]);
  if (rows.length) return result("single",rows[0]);
  return result("unknown");
}
