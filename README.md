# Discord-InboxCleaner
A lightweight Python tool that detects Discord servers with unread mentions and automatically marks them as read. Built with an animated interface by SAKARAT77 (Sherlocked) .

﻿SAKARAT77   /   Discord Inbox 1.2   /   Windows
==================================================

QUICK START

1. Close the previous version, extract this ZIP to a new folder and launch
   Start.bat. Keep the console open. Use Discord Web in English or French.
   The EN/FR switch only changes the dashboard language.
2. Choose Open Discord to check the account. If prompted, sign in only on
   https://discord.com in the browser tab. Version 1.2 uses the same local
   profile as versions 1.0 and 1.1. Sign out before switching accounts.
3. Choose the scope before pressing Start.
   * Mentions only (default) marks only servers with a detected mention
     counter. The action applies to the WHOLE matching server, including
     ordinary unread channels. Other servers and DMs are skipped.
   * All servers checks every server menu, including ordinary unreads.
   * Servers + Inbox also handles DMs and group chats.
4. Click Start. Leave Discord open and avoid interacting with its tab while
   the tool runs. Use Stop in the dashboard if necessary. Closing the
   dashboard ends the tool. Stop does not undo completed clicks.

ACCOUNT RISK AND MANUAL OPTION

Discord prohibits automating normal user accounts outside its authorized
interfaces. Browser automation may put an account at risk of termination.
This is an independent tool. Read markers may be lost permanently. No message
is sent or deleted. For manual use, open Discord normally and right-click
each server, then choose Mark As Read. You can also open a server and press
Shift + Esc. For DMs, use Ctrl + I, Unreads, then Mark Inbox As Read.

MENTIONS ONLY

* Start opens Discord Home and scans server icons, including those inside
  recognizable folders. It looks for positive mention counts in accessible
  labels or the server's visible numbered badge. A plain unread dot, an
  active menu command or the folder's combined count is insufficient.
* The tool rechecks the individual server before choosing Mark As Read.
  If the badge disappears, the action is skipped. This mode never starts
  bulk Inbox clearing, opens a server chat or uses Shift + Esc.
* It rechecks after refreshing. New or persistent badges trigger targeted
  retries. If it cannot verify a menu or remove a persistent badge, check
  Discord manually. No automatic switch to either broader mode occurs.
* Scanned counts distinct servers inspected. Matched counts servers where
  a qualifying badge was detected. Marked counts servers for which the
  tool issued a read action. All counts refer to servers, not messages.
* This uses public on-screen indicators. It cannot tell whether a ping was
  personal, @everyone or a role mention. Hidden badges can be missed and
  custom layouts can make counters ambiguous. Discord's Mentions history
  may remain visible after the red badge clears.

OTHER MODES AND LIMITS

* All servers and Servers + Inbox open every recognized server menu. For
  resistant badges or missing options these modes can open a server and
  use Shift + Esc after checking the selected server. This can change the
  channel shown in the tool's dedicated browser tab.
* In the combined mode, the Inbox step also checks Unreads twice around a
  refresh. Messages outside that view, requests, history in the Mentions tab
  and unrelated notification dots can remain. New pings can arrive later.
* The tool cannot prove an account-wide zero. It checks the controls and
  badges it can recognize. If a server cannot be verified, a menu is unclear
  or a badge persists, review that status in Discord. Expand any unsupported
  folders manually, close overlays, check the language and retry. Folder
  state is restored where possible. A stop or error may leave a folder open.
* One run has a 20-minute limit, including up to 10 minutes to sign in.
  There are up to three server follow-up passes and a final visual check
  if needed. The Inbox step allows up to 200 read actions. The tool does
  not run scheduled checks between sessions.

SETUP AND PRIVACY

* Windows 10/11 with Internet access. Start.bat uses Python 3.10 to 3.14
  with pip and venv. If necessary, it tries to install Python 3.13 for
  the current user via WinGet. If WinGet is unavailable, install Python
  3.13 with pip from python.org, then run Start.bat again.
* Playwright runs in a dedicated environment. The tool uses Edge or Chrome
  and tries to install a separate Chromium build if neither is available.
  Keep one copy of SAKARAT77 open. Follow local browser and network policies.
* The browser stores the session in %LOCALAPPDATA%\SAKARAT77\Inbox, separate
  from your normal browser. The tool does not request tokens, export cookies
  or log chat content. Server navigation keys stay in memory during a run.
  Never share the browser profile. Sign out on shared PCs.
* To uninstall, sign out, close the tool and remove the extracted folder.
  Removing the above Inbox folder also removes the profile and environment
  shared across versions. Python stays installed.

FRANÇAIS

Ferme la version précédente, extrais tout le ZIP et lance Start.bat.
Vérifie le compte avec Ouvrir Discord et connecte-toi sur discord.com.
Utilise Discord Web en français ou en anglais.

Mentions seules est le mode par défaut. Clique sur Démarrer. L'outil
parcourt les icônes, y compris dans les dossiers. Il vérifie le compteur
de mentions ou le badge chiffré du serveur avant de choisir Marquer comme lu.
Un simple point blanc ou le compteur global d'un dossier ne suffit pas.
Cette action marque TOUT le serveur ciblé comme lu, y compris ses messages
ordinaires. Les autres serveurs et les MP sont ignorés. Un badge masqué
peut passer inaperçu. L'historique des mentions peut rester visible.

Tous les serveurs inclut les serveurs sans mention. Serveurs + boîte traite
aussi les messages privés et les groupes. Laisse l'onglet Discord ouvert
sans intervenir. Arrêter ne rétablit pas les repères de lecture.

Discord peut fermer un compte personnel automatisé. Pour la méthode manuelle,
ouvre Discord normalement, fais un clic droit sur le serveur concerné et
choisis Marquer comme lu. Déconnecte-toi sur un PC partagé.

OFFLINE CHECKS

After setup, run this command in the extracted folder from Command Prompt.
"%LOCALAPPDATA%\SAKARAT77\Inbox\venv-1.62\Scripts\python.exe" -B tests\check.py

Tests use Edge by default on Windows. Set TEST_CHANNEL=chrome or TEST_CHROMIUM
to a browser executable as needed. Test requests are intercepted in memory.
No live account is needed. Tests cannot guarantee every Discord layout.

Discord support
https://support.discord.com/hc/en-us/articles/225977308--Windows-Discord-Hotkeys
https://support.discord.com/hc/en-us/articles/360045027712-Inbox-FAQ
https://support.discord.com/hc/en-us/articles/115002192352-Automated-User-Accounts-Self-Bots
