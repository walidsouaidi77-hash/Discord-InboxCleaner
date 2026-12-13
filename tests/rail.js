// Synthetic server list. This file is only loaded by the offline test runner.
(() => {
 const nav=document.querySelector('[data-list-id=guildsnav]');
 nav.style.cssText="width:160px;overflow-y:auto;height:126px";
 const cfg=options.rail||{};
 const id=n=>"1000000000000000"+String(n).padStart(2,"0");
 const storage=sessionStorage;
 const log=entry=>{storage.events=JSON.stringify([...JSON.parse(storage.events||'[]'),entry]);};
 const flags=new Set(cfg.unread||[]);
 if (storage.cleared) for (const n of JSON.parse(storage.cleared)) flags.delete(n);
 if (cfg.late && options.pass===2) flags.add(cfg.late);
 let opened=cfg.expanded||false;
 const reset=()=>document.querySelector('[role=menu]')?.remove();
 const read=(n,method)=>{
   log(method+n);
   if(n!==cfg.stuck && (n!==cfg.shortcut || method==='s')){
     flags.delete(n);
     storage.cleared=JSON.stringify([...JSON.parse(storage.cleared||'[]'),n]);
   }
   reset();draw();
 };
 const add=(raw,label,href)=>{
   const li=document.createElement("div");
   li.className="listItem_a";
   li.style.cssText="height:40px;position:relative";
   const b=document.createElement(href?"a":"button");
   if(href)b.href=href;
   if(raw)b.setAttribute("data-list-item-id","guildsnav___"+raw);
   b.setAttribute("role","treeitem");
   b.setAttribute("aria-label",label);
   b.textContent=label;
   b.style.cssText="display:inline-block;padding:4px;min-width:34px";
   li.append(b);nav.append(li);
   return b;
 };
 function server(n){
   const b=add(n===cfg.link?null:id(n),"Test "+n,n===cfg.link?"/channels/"+id(n)+"/test":null);
   if(flags.has(n) && n!==cfg.silent){
     if ((cfg.ordinary||[]).includes(n)) {
       b.setAttribute('data-unread','true');
       b.setAttribute('aria-label',options.fr?'3 messages non lus, Serveur '+n:'Unread, Test '+n);
       b.parentNode.insertAdjacentHTML('beforeend','<i data-unread="true" style="display:inline-block;width:7px;height:7px;background:white"></i>');
     }
     else if (n===cfg.zero) b.setAttribute('aria-label','0 mentions, Test '+n);
     else if (n===cfg.notification) b.parentNode.insertAdjacentHTML('beforeend','<span class="notificationBadge_Q"><b class="numberBadge_a">6</b></span>');
     else if (n===cfg.generic) b.parentNode.insertAdjacentHTML('beforeend','<span data-badge-count="9" aria-label="9 notifications">9</span>');
     else if (n===cfg.event) b.parentNode.insertAdjacentHTML('beforeend','<span class="numberBadge_X" aria-label="4 events">4</span>');
     else if (n===cfg.hiddenBadge) b.parentNode.insertAdjacentHTML('beforeend','<span hidden class="numberBadge_b">6</span>');
     else if (n===cfg.aria)b.setAttribute("aria-label",options.fr?"Serveur "+n+", 2 mentions non lues":"2 mentions, Test "+n);
     else{
       const badge=document.createElement('span');
       badge.className="numberBadge_j";
       if (n===cfg.decorative)badge.setAttribute("aria-hidden","true");
       badge.textContent=n===cfg.overflow?"99+":"4";b.parentNode.appendChild(badge);
     }
   }
   b.onclick=e=>{
     e.preventDefault();
     log("visit"+n);
     if(cfg.badRoute!==n)history.pushState({},'',"/channels/"+id(n)+"/200000000000000000");
   };
   b.oncontextmenu=e=>{
     e.preventDefault();log("menu"+n);reset();
     if(cfg.disappear===n){
       storage.cleared=JSON.stringify([n]);flags.delete(n);
       b.parentNode.querySelector(".numberBadge_j")?.remove();
     }
     const m=document.createElement("div");
     m.setAttribute("role","menu");
     m.id=cfg.wrong===n?"user-context":"guild-context";
     m.style.cssText="z-index:100;position:fixed;top:5px;left:180px;background:white;padding:8px";
     const leave=document.createElement("button");leave.setAttribute("role","menuitem");
     leave.textContent="Leave Server";leave.onclick=()=>log("BAD");m.append(leave);
     if(n!==cfg.missing){
       const item=document.createElement("div");
       item.setAttribute("role","menuitem");
       item.id=m.id+"-mark-guild-read";
       item.textContent=options.fr?"Marquer comme lu":"Mark As Read";
       if(!flags.has(n)) item.setAttribute("aria-disabled","true");
       item.onclick=()=>read(n,"read");m.append(item);
       if(cfg.ambiguous===n)m.append(item.cloneNode(true));
     }
     document.body.appendChild(m);
   };
 }
 function draw(){
   nav.replaceChildren();
   if(cfg.hide)return;
   add('home','Home','/channels/@me');
   const dm=add(id(99),"DM","/channels/@me/"+id(99));
   dm.parentNode.insertAdjacentHTML('beforeend','<span class="numberBadge_d">9</span>');
   dm.oncontextmenu=dm.onclick=e=>{e.preventDefault();log('BAD');};
   const before=cfg.count||0;
   for(let i=1;i<=before;i++)server(i);
   if(cfg.folder){
      const folder=add("3101","Folder");
      folder.setAttribute("aria-expanded",String(opened));
      if(cfg.folderBadge)folder.parentNode.insertAdjacentHTML('beforeend','<span class="numberBadge_d">19</span>');
      folder.onclick=()=>{opened=!opened;log(opened?"expand":"collapse");draw();};
      if(opened)for(let i=1;i<=cfg.folder;i++)server(i+before);
   }
   add('create-join-container','Add server');
 }
 document.addEventListener("keydown",e=>{
   if(e.key!=="Escape")return;
   if(!e.shiftKey){reset();document.querySelector("#pop").replaceChildren();return;}
   const n=Number(location.pathname.split("/")[2].slice(-2));
   if(!n || n===99)log("BAD");else read(n,"s");
 });
 draw();
})();
