"use strict";
const $ = id=>document.getElementById(id);
const words={
  en:{
    guide:"How it works", helpTitle:"How it works", open:"Open Discord", start:"Start", again:"Run again", stop:"Stop",
    session:"Discord keeps this session on this PC. Sign out on shared devices.",
    notice:"Discord can suspend accounts for automation. Use the manual option under How it works to avoid this risk.",
    one:"Select Start. If asked, sign in only on discord.com in the new tab. Return here to stop the run at any time.",
    two:"Mentions only looks for a positive mention count or a numbered server badge. Mark as Read applies to the whole matching server, including its ordinary unread messages. Unmarked servers and DMs are skipped.",
    three:"All servers includes servers without mentions. Servers + Inbox also handles direct messages. The tool rechecks after a refresh. Some indicators may be hidden. Use Discord Web in English or French.",
    manualHint:"Manual option — open Discord and right-click a server → Mark as Read, or press Shift + Esc inside the server. For the Inbox, use Ctrl + I → Unreads → Mark Inbox As Read.",
    privacy:"This tool never asks for a token. The browser keeps a separate local profile. To switch accounts, open Discord and sign out there.",
    counts:(a,c)=>a+" read actions   ·   "+c+"/2 empty checks",
    ready:["Mark all as read","Check each server for unread mentions, then clear DMs and group chats in the Inbox."],
    connecting:["Opening Discord","Wait for the Discord Web tab. Sign in on discord.com if prompted."],
    signin:["Sign in on Discord","Use the Discord tab to sign in. The check continues as soon as Discord is ready."],
    opening:["Checking the Inbox","Looking for unread conversations in Discord Web."],
    marking:["Marking as read","Using Discord’s read controls. Messages stay in your chats."],
    verify:["Checking for new messages","The Inbox needs to stay empty before and after a refresh."],
    scopeLabel:"All servers",mentionLabel:"Mentions only",allLabel:"Servers + Inbox",modeLabel:"Choose what to mark as read",
    mentionReady:["Servers with mentions","Mark the whole server as read if it has a mention badge. Skip other servers and DMs."],
    mentionScan:["Looking for mentions","Checking server badges, including inside folders. Only matching servers are marked as read."],
    mentionRecheck:["Rechecking mentions","Looking for new or remaining mention badges after refresh."],
    mentionDone:["Mention check complete","No mention badges remain on the checked servers. DMs and other servers were skipped."],
    noMentions:["No mention badges found","No servers were marked as read. DMs were skipped."],
    mentionLeft:["Check remaining mentions","Some servers still show a mention badge or could not be verified. Open Discord to check them."],
    mentionCounts:s=>s.visited+" scanned   ·   "+s.matched+" matched   ·   "+s.marked+" marked"+(s.left?"   ·   "+s.left+" to review":""),

    summary:s=>s.visited+" / "+s.total+" servers checked   ·   "+s.marked+" marked"+(s.left?"   ·   "+s.left+" to review":""),
    onlyReady:["Check every server","Go server by server, including folders. Skip the Inbox and direct messages."],
    finding:["Finding servers","Waiting for Discord’s server list to load."],
    servers:["Checking each server","Opening server menus one by one and marking unread items as read."],
    rescan:["Rechecking server badges","Checking folders and looking for remaining mentions after refresh."],
    badges:["Servers need review","Some badges remain or a server could not be verified. Check Discord before trying again."],
    rail:["Server check incomplete","Could not verify the entire server list. Expand your server folders and try again."],
    menuopen:["Close the open menu","Close the menu in the Discord tab, then start again."],
    folders:["Check your folders","Some folders opened during the run may need to be closed manually."],
    incomplete:["Inbox needs review","The server check finished. Open Discord to verify your Inbox manually."],
    onlyDone:["Server check complete","No unread badges detected on the checked servers. The Inbox and DMs were skipped."],
    done:["Servers and Inbox clear","No unread badges detected on the checked servers. Unreads was empty twice. Mention history can remain."],
    stopped:["Stopped","No further actions will run. Any completed read actions remain in place."],
    network:["Check incomplete","Check your connection, open Discord and try again."],
    unknown:["Check the Inbox","Open Discord and press Ctrl + I. Look for Unreads in English or French. If Discord changed its layout, use the manual option."],
    ambiguous:["Several controls found","No button was chosen. Close extra panels on Discord and try again."],
    closed:["Discord tab closed","Select Start to open Discord and check again."],
    expired:["Sign-in timed out","Finish signing in on Discord, then start again."],
    blocked:["Action unavailable","Check for a pop-up on Discord. Close it if appropriate, then try again."],
    outside:["Discord page changed","For safety, read actions only run on discord.com/channels/. Start again when ready."],
    modal:["Discord needs your attention","Review the dialog in the Discord tab yourself. Start again when it’s closed."],
    left:["Unreads still visible","Discord still shows unread items. Check the Discord tab before starting again."],
    offline:["Open Start.bat","Extract the entire folder, then run Start.bat to connect this dashboard to Python."]
  },
  fr:{
    guide:"Mode d’emploi", helpTitle:"Mode d’emploi", open:"Ouvrir Discord", start:"Démarrer", again:"Relancer", stop:"Arrêter",
    session:"Discord conserve la session sur ce PC. Déconnecte-toi sur un PC partagé.",
    notice:"Discord peut suspendre un compte automatisé. Pour éviter ce risque, utilise l’option manuelle du mode d’emploi.",
    one:"Clique sur Démarrer. Connecte-toi uniquement sur discord.com dans le nouvel onglet. Reviens ici pour arrêter à tout moment.",
    two:"Mentions seules cible les serveurs avec un compteur de mentions ou un badge chiffré. Marquer comme lu concerne tout le serveur sélectionné, y compris les messages ordinaires. Les autres serveurs et les MP sont ignorés.",
    three:"Tous les serveurs inclut les serveurs sans mention. Serveurs + boîte traite aussi les MP. L’outil revérifie les badges après actualisation. Certains peuvent être masqués. Utilise Discord en français ou en anglais.",
    manualHint:"Option manuelle — clic droit sur un serveur → Marquer comme lu, ou Maj + Échap dans le serveur. Pour la boîte, utilise Ctrl + I → Non lus → Marquer la boîte de réception comme lue.",
    privacy:"Aucun jeton demandé. Le navigateur conserve un profil local séparé. Pour changer de compte, déconnecte-toi dans l’onglet Discord.",
    counts:(a,c)=>a+" actions de lecture   ·   "+c+"/2 vérifications",
    ready:["Tout marquer comme lu","Vérifie les mentions serveur par serveur, puis marque les MP et les groupes comme lus."],
    connecting:["Ouverture de Discord","Connecte-toi sur discord.com dans le nouvel onglet si nécessaire."],
    signin:["Connexion à Discord","Connecte-toi dans l’onglet Discord. La vérification reprendra automatiquement."],
    opening:["Vérification des non-lus","Recherche des conversations non lues dans Discord Web."],
    marking:["Marquage en cours","Discord marque les conversations comme lues. Les messages restent en place."],
    verify:["Dernière vérification","La boîte doit rester vide avant et après l’actualisation."],
    scopeLabel:"Tous les serveurs",mentionLabel:"Mentions seules",allLabel:"Serveurs + boîte",modeLabel:"Choisir les messages à marquer comme lus",
    mentionReady:["Serveurs avec mentions","Marque tout le serveur comme lu si un badge de mention est visible. Les autres serveurs et les MP restent inchangés."],
    mentionScan:["Recherche de mentions","Recherche des badges, y compris dans les dossiers. Seuls les serveurs concernés sont marqués comme lus."],
    mentionRecheck:["Vérification des mentions","Recherche de nouvelles mentions ou de badges restants après actualisation."],
    mentionDone:["Mentions vérifiées","Aucun badge de mention restant sur les serveurs vérifiés. Les MP et les autres serveurs ont été ignorés."],
    noMentions:["Aucun badge de mention","Aucun serveur marqué comme lu. Les MP ont été ignorés."],
    mentionLeft:["Mentions à vérifier","Des badges restent ou certains serveurs n’ont pas pu être vérifiés. Consulte Discord."],
    mentionCounts:s=>s.visited+" vérifiés   ·   "+s.matched+" ciblés   ·   "+s.marked+" marqués"+(s.left?"   ·   "+s.left+" à vérifier":""),

    summary:s=>s.visited+" / "+s.total+" serveurs vérifiés   ·   "+s.marked+" marqués comme lus"+(s.left?"   ·   "+s.left+" à vérifier":""),
    onlyReady:["Vérifier les serveurs","Parcours les serveurs, même dans les dossiers, sans toucher aux MP ni à la boîte de réception."],
    finding:["Recherche des serveurs","Chargement de la liste des serveurs Discord."],
    servers:["Vérification des serveurs","Ouverture du menu de chaque serveur pour le marquer comme lu."],
    rescan:["Vérification des badges","Recherche de mentions restantes après actualisation, y compris dans les dossiers."],
    badges:["Serveurs à vérifier","Des badges restent ou certains serveurs n’ont pas pu être vérifiés. Ouvre Discord avant de réessayer."],
    rail:["Liste des serveurs incomplète","Impossible de vérifier tous les serveurs. Déplie les dossiers et réessaie."],
    menuopen:["Ferme le menu ouvert","Ferme le menu dans Discord, puis relance l’opération."],
    folders:["Vérifie tes dossiers","Certains dossiers ouverts pendant la vérification peuvent être restés ouverts."],
    incomplete:["Boîte de réception à vérifier","Vérification des serveurs terminée. Vérifie ta boîte manuellement dans Discord."],
    onlyDone:["Serveurs vérifiés","Aucun badge non lu détecté sur les serveurs vérifiés. La boîte et les MP ont été ignorés."],
    done:["Serveurs et boîte vérifiés","Aucun badge non lu détecté sur les serveurs vérifiés. Boîte vide deux fois. L’historique des mentions peut rester."],
    stopped:["Opération arrêtée","Les messages déjà marqués restent lus."],
    network:["Vérification incomplète","Vérifie ta connexion, ouvre Discord et réessaie."],
    unknown:["Vérifie ta boîte de réception","Ouvre Discord et appuie sur Ctrl + I. Vérifie l’onglet Non lus en français ou anglais. Si l’interface a changé, utilise l’option manuelle."],
    ambiguous:["Plusieurs boutons détectés","Aucun bouton choisi. Ferme les panneaux supplémentaires de Discord et réessaie."],
    closed:["Onglet Discord fermé","Clique sur Démarrer pour rouvrir Discord et recommencer."],
    expired:["Délai de connexion dépassé","Termine la connexion sur Discord, puis relance l’opération."],
    blocked:["Action indisponible","Vérifie si une fenêtre bloque Discord et réessaie."],
    outside:["Page Discord différente","Par sécurité, l’outil agit uniquement sur discord.com/channels/. Relance l’opération."],
    modal:["Intervention nécessaire","Vérifie la fenêtre dans l’onglet Discord. Relance l’opération après l’avoir fermée."],
    left:["Des non-lus restent","Discord indique encore des non-lus. Vérifie l’onglet Discord avant de recommencer."],
    offline:["Lance Start.bat","Extrais le dossier complet, puis lance Start.bat pour connecter cette interface à Python."]
  }
};
let lang="en", state={code:"ready",actions:0,checks:0,busy:false};
try { if(localStorage.getItem("lang77")==="fr") lang="fr"; } catch {}
const connected=typeof window.inboxControl==="function";
const modes=[...document.querySelectorAll('#scope input')];
const selectedMode=()=>modes.find(m=>m.checked)?.value||"mentions";
function render(s){
  if(s) state=s;
  const w=words[lang], {code,busy,actions,checks}=state;
  document.documentElement.lang=lang;
  document.querySelectorAll(".langs button").forEach(b=>b.setAttribute("aria-pressed",String(b.lang===lang)));
  document.body.dataset.status=busy?"busy":code==="done"?"done":["ready","stopped"].includes(code)?"ready":"issue";
  for (const key of ["guide","helpTitle","open","scopeLabel","mentionLabel","allLabel","one","two","three","privacy","session","manualHint","notice"]) $(key).textContent=w[key];
  $("help").setAttribute("aria-label",w.guide);
  $("close").setAttribute("aria-label",lang==="fr"?"Fermer":"Close");
  const stats=state.stats||{};
  $("scope").setAttribute("aria-label",w.modeLabel);
  if (typeof stats.only==="boolean") {
    const current=stats.mentions?"mentions":stats.only?"only":"all";
    $(current).checked=true;
  }
  modes.forEach(m=>m.disabled=busy||!connected);
  $("summary").hidden=!stats.total;
  $("summary").textContent=stats.total?(stats.mentions?w.mentionCounts(stats):w.summary(stats)):"";
  let display=code;
  if (code==="ready") display={mentions:"mentionReady",servers:"onlyReady",start:"ready"}[selectedMode()];
  else if (stats.mentions) display=({
    servers:"mentionScan",rescan:"mentionRecheck",badges:"mentionLeft",
    done:stats.marked?"mentionDone":"noMentions"
  })[code]||code;
  else if(code==="done" && stats.only)display="onlyDone";
  const [head,description]=w[display]||w.unknown;
  $("headline").textContent=head;
  $("description").textContent=description;
  $("action").textContent=busy?w.stop:code==="done"?w.again:w.start;
  $("go").disabled=$("discord").disabled=!connected;
  $("activity").hidden=stats.only||!(busy||actions||checks);
  $("counts").textContent=w.counts(actions,checks);
  document.querySelectorAll(".progress i").forEach((el,i)=>el.classList.toggle("checked",checks>i));
  $("warning").hidden=busy||code==="done";
  document.title=busy?head+" · SAKARAT77":"SAKARAT77 · Discord Inbox";
}
window.render=render;
modes.forEach(m=>m.onchange=()=>render({code:"ready",actions:0,checks:0,busy:false}));
document.querySelectorAll(".langs button").forEach(b=>b.onclick=()=>{
  lang=b.lang;
  try {localStorage.setItem("lang77",lang);} catch {}
  render();
});
$("help").onclick=()=>$("manual").showModal();
$("close").onclick=()=>$("manual").close();
$("manual").onclick=e=>{if(e.target===$("manual") && !e.target.matches(":hover")) e.target.close();};
$("go").onclick=async ()=>{
  $("go").disabled=true;
  try { await window.inboxControl(state.busy?"stop":selectedMode()); }
  finally { $("go").disabled=false; }
};
$("discord").onclick=()=>window.inboxControl("discord");
if (connected) window.inboxControl("sync").then(render);
else render({...state,code:"offline"});
