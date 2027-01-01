<p align="center"><img src="public/logo.svg" width="72" alt=""></p>

# Helfi.Space

**English** · [Deutsch](README.de.md) · [helfi.space](https://helfi.space)

A lightweight ticket system for IT departments and institutes, in German and English. Helfi.Space runs as a single Docker container with SQLite.

> **Built for my own use – use at your own responsibility.** I built Helfi.Space primarily for myself, because I wanted exactly this kind of program for my own environment. I run it in production myself, so I usually notice bugs quickly and fix them promptly. If you would like to use Helfi.Space too: you are welcome to – at your own responsibility. There is no warranty and no liability (sections 15 and 16 of the [license](LICENSE)). Try it in a test environment first and keep backups. Bug reports and suggestions for improvement are welcome – preferably as an [issue](https://github.com/soleil0815/helfi.space.ticket/issues); please report security vulnerabilities privately, as described in [SECURITY.md](SECURITY.md). I cannot promise support or response times.

![Board with tickets in four columns](docs/images/board-en.png)

- **Active Directory** (Windows Server or Samba AD): sign in with Windows accounts, roles from AD groups (nested groups too), **fetch the LDAPS certificate with one click**
- **Single sign-on** via OpenID Connect: Microsoft Entra ID, ADFS, Keycloak, Authentik …
- **Email → ticket:** a mailbox is polled via IMAP, new mails become tickets and replies land in the matching ticket. Customers get answers by email.
- **Clear and simple:** sidebar with queues (open, assigned to me, waiting for me, unassigned, waiting for customer, recently resolved, all) with live counts, per-project summary, board with drag & drop, ticket list with filters and pages (50/100/250/500 per page; a search shows the best 5000 matches), ticket view with details, comments, internal notes, attachments and history
- **Easy migration:** import from **Zammad**, **Znuny/OTRS**, **GLPI**, **Zendesk**, **Freshdesk**, **Jira** (cloud, Server/Data Center) or a **CSV file** – with comments, internal notes and attachments; ticket numbers are kept, a second run only adds what is new.
- **Paste screenshots:** images from the clipboard with Ctrl+V right into a comment, the description or "Create ticket". In internal notes they stay internal.
- **IT service management following ITIL** (all optional): links and subtasks, impact/urgency and major incidents, service levels, problems and known errors, change management with approval and calendar, knowledge base, service catalog with forms and approval, devices & services, satisfaction survey and key figures
- **Search with results while typing** – with where it matched, keyboard control and recently opened tickets, on desktop and phone
- **Saved filters and custom queues:** save the ticket list filters under a name – personal or shared by an admin with all agents, in the sidebar with a count, on phones as a chip
- **Components with ownership:** split projects into areas such as “VPN & remote access” or “Printers & scanners”, each with a responsible person and a deputy (for information). New tickets and mails are matched to the right component and project by keywords or the sender; nothing is ever assigned automatically – with ready-made examples for IT, facilities and administration
- **Formatted replies:** one toolbar above the comment field (ticket, knowledge articles, phone) with AI, bold/italic, lists, quote, code, link, image, emoji, @-mention and canned responses – formatted while writing, formatted in the mail
- **Teamwork:** **@-mentions** in replies and internal notes (with email and a "Mentions me" view), request participants, reply templates, **multi-select** (status, assignment, comment or link for many tickets at once), **linking with search and suggestions** (possible causes, similar tickets)
- **AI assistance (optional, every function can be switched on its own):** summary, reply suggestion, rewriting, help writing knowledge articles, detecting the component and duplicates (with hit rate) with your own model (Ollama, LM Studio, vLLM …) or any OpenAI-compatible service – suggestions only, nothing is sent automatically
- **Phone app:** its own app-like interface under `/m`, installable as an app, with photos, templates, mentions and 2FA setup
- **Self-registration and "forgot password"** for local accounts (self-registration off by default, "forgot password" on for user accounts by default), optionally only for certain domains and with approval
- **Automatic sign-out when idle,** stricter for admins and access from outside if desired, with a "Still there?" prompt
- **Knowledge articles with 👍/👎 rating** and feedback on what was missing – articles that need rework at a glance
- **Roles:** administrator (may do and sets up everything) and user (only sees their own requests). **Who works on tickets is set in the project:** lead, deputy, agent group from AD/SSO and single people – someone only responsible for facilities never sees IT tickets ([Project rights](#project-rights)).
- **Two-factor sign-in (TOTP):** on the internal network a password is enough, from outside a code from an authenticator app is required – configurable per role.
- **Passkeys:** sign in with Face ID, Touch ID, Windows Hello or the device PIN instead of password and code – for local and Active Directory accounts, on the desktop and in the phone app.
- **Local emergency admin:** created during first setup, works even when the AD is unreachable.
- **Dark mode:** choose *System* (default, follows the device), *Light* or *Dark* under *Theme* at the bottom of the sidebar – on phones under *Me → Theme*. The choice is stored with the account on all devices, also with a custom brand colour.
- **What's new:** after an update Helfi.Space shows everyone once what changed for them; all versions are listed in the user menu under *What's new*.
- Automatic backups daily and before every update

![Ticket view with comments, internal note and details](docs/images/ticket-en.png)

**Manual (PDF):** [English](docs/Manual.en.pdf) · [Deutsch](docs/Handbuch.pdf) – for users, agents and administrators.

## How big can it get?

Helfi.Space is not only for a small team. All data sits in one SQLite file – no separate database server to set up, maintain and update – and a backup is a copy of that file. A ticket system reads far more than it writes, and that is exactly what SQLite does very well.

Measured with the load test in this repository: 100,000 tickets with 300,000 replies in five projects, on a small machine with **2 CPU cores and 8 GB RAM**:

| One click, nobody else working | median | slowest 5 % |
|---|---|---|
| Open a ticket, write a reply | 4 ms | 7 ms |
| Queue of a project, my open tickets, counters in the sidebar | 4–7 ms | 23 ms |
| Full-text search | 0.1–0.15 s | 0.17 s |

| Agents working at the same time (each clicks every 10 s on average) | median | slowest 5 % |
|---|---|---|
| 50 | 7 ms | 0.17 s |
| 100 | 6 ms | 0.18 s |
| 200 | 4 ms | 0.13 s |
| 400 | 5 ms | 0.37 s |

With 400 agents the searches start to queue up (the slowest 5 % of searches take 1.6 s); everything else stays under 0.04 s. With every agent clicking without any pause, this machine answers about 80 requests per second.

- **Search in its own threads:** the full-text index lives in its own file `search.sqlite` next to `helfi.sqlite`. A helper thread keeps it current, another one answers searches – so neither holds up the other requests. The index is derived from the tickets: it is not part of the backups and is rebuilt in the background by itself when needed (missing, or after a backup was restored) – 100,000 tickets in under a minute. Until it is ready, a search finds less.
- **Limits:** Helfi.Space runs on one server, not as a cluster. If the server fails, Helfi.Space stands still until it runs again or the backup is restored – back up the `data/` folder or the whole VM (e.g. with Proxmox). The `data/` folder must be on a local disk, not on a network share (NFS/SMB): SQLite needs reliable file locking.
- **Hardware:** a faster CPU helps more than more cores. There should be enough RAM for the database and the index to stay in the cache (with 100,000 tickets about 1.1 GB together).
- **Measure yourself:** `npm ci && node scripts/loadtest.mjs --tickets=20000` in a copy of the repository – best on a test machine, as the test uses the whole CPU. It builds a throwaway instance with generated tickets in a temporary folder and never touches a real installation; the options (number of tickets, agents, pause between clicks) are listed at the top of the script.

---

## Installation

Requirement: Docker with Compose (Linux server, Synology, …).

```sh
mkdir helfi && cd helfi
# download docker-compose.yml, env.example and update.sh from the latest release
cp env.example .env
nano .env            # at least set HELFI_BASE_URL
docker compose up -d
docker compose logs helfi   # shows the setup code
```

Then open `HELFI_BASE_URL` in the browser. The setup wizard asks for the **setup code** from the log and creates the **local administrator** and the first project. After that it takes you straight to the AD setup.

The host only holds a few things:

| | |
|---|---|
| `docker-compose.yml` | usually stays the same across updates |
| `update.sh` | manual update (optional, not needed with a container manager) |
| `.env` | your settings (address, port, version, PUID/PGID) |
| `data/` | database, attachments, backups, key file |

**Synology:** set `PUID`/`PGID` in `.env` to your user (e.g. `1026`/`100`, see `id` via SSH) so the files in `data/` belong to you.

### HTTPS (recommended)

Helfi.Space itself speaks HTTP on port 8080. In production, put a reverse proxy with HTTPS in front of it (Synology reverse proxy, Nginx Proxy Manager, Caddy, Traefik …). Then set `HELFI_BASE_URL=https://helfi.firma.local`. Cookies are then marked `Secure` automatically.

So that the brake against password guessing sees the real client address, enter the proxy's address in `.env`, e.g. `HELFI_TRUST_PROXY=10.0.10.5`. Separate several entries with commas, e.g. `loopback, 10.0.10.5`. Without it, Helfi.Space only trusts `X-Forwarded-For` from its own host (`loopback`), because the header could otherwise be forged. Values such as `true` or a number (count of proxies) are ignored with a warning in the log; `loopback` then applies as well. If a proxy listed by its address (not a range) forwards a request without `X-Forwarded-For`, the device behind it is unknown – the request then counts as external (2FA per the external rule).

Example Caddy:

```
helfi.firma.local {
    reverse_proxy 10.0.10.20:8080
}
```

**Redirect `http://` to `https://`:** many proxies (e.g. the Synology reverse proxy) cannot redirect custom addresses themselves. Helfi.Space does it: as soon as the `https://` address from `HELFI_BASE_URL` has been opened once over HTTPS through the configured proxy (`HELFI_TRUST_PROXY`) – under exactly that name and with a single value in `X-Forwarded-Proto`; for this the proxy must pass the public name in the `Host` header or in `X-Forwarded-Host` –, requests the proxy forwards over HTTP (`X-Forwarded-Proto: http`, or else `X-Forwarded-Port: 80`) get a permanent redirect there (301, 308 for forms). Helfi.Space remembers this in the data folder (`https-hosts.txt`); a proxy without any HTTPS is therefore never redirected into nothing. `HELFI_FORCE_HTTPS=1` redirects right away, `0` never. If `HELFI_BASE_URL` has no `https://`, or names an IP address or `localhost`, Helfi.Space never redirects and sends no HSTS. Catalytix and AssetLotse behave the same way. The target never comes from the request, so no redirect to other sites is possible. Without this header (direct access to port 8080, Docker health check) nothing changes. For this, add a second proxy rule for **HTTP, port 80** to the same container. On a Synology:

1. *Control Panel → Login Portal → Advanced → Reverse Proxy → Create.*
2. Source: protocol **HTTP**, hostname as in the HTTPS rule, port **80**.
3. Destination: exactly as in the HTTPS rule (protocol HTTP, host, port 8080). The Synology sets `X-Forwarded-Proto` itself.
4. **Check Let's Encrypt:** port 80 stays open on the router. Afterwards renew the certificate once under *Control Panel → Security → Certificate*. If that fails, delete the HTTP rule again – the existing certificate stays valid.

**HSTS** (`max-age` one year, this address only – no subdomains) is sent by Helfi.Space only where it had to redirect HTTP to HTTPS itself, i.e. behind a proxy that cannot (e.g. Synology). A proxy that redirects on its own (Nginx Proxy Manager with "Force SSL") keeps its own HSTS header – there is never a second one, which checkers such as the Mozilla HTTP Observatory or hstspreload.org count as an error. `HELFI_FORCE_HTTPS=1` always sends HSTS, `HELFI_HSTS=off` never. `HELFI_HSTS=preload` always sends HSTS (not only after a redirect) and with `includeSubDomains; preload` for the browsers' preload list – only set it if really all subdomains speak HTTPS for good. In both cases "always" means: on every request the configured proxy reports as HTTPS, and only as long as the redirect is not switched off (`HELFI_FORCE_HTTPS` not `0`) and `HELFI_BASE_URL` is set with `https://` and a name (no IP address, not `localhost`).

---

## Administration layout

*Administration* is grouped by topic (on phones as a select list with the same groups):

| Group | Sections |
|---|---|
| **Organisation** | Projects (with default project), components, users |
| **Tickets** | General (users may create tickets, start page for users, reminder to project leads, satisfaction survey), service level, change, service catalog, reply templates |
| **Email** | Incoming (fetching, inbox project, sender rules, mail loop protection), outgoing (sending, notifications) |
| **Sign-in & security** | Active Directory, single sign-on, two-factor & sessions, registration |
| **Appearance** | Name, language & design (incl. sign-in page) |
| **System** | AI, import, privacy (record of processing activities), system (info, backups, emergency access) |

Old addresses from bookmarks (`/admin/general`, `/admin/security`, `/admin/mail`) lead to the new place.

## Appearance (corporate design)

*Administration → Appearance → Name, language & design*:

- **Logo** as PNG or SVG (512 KB at most). It replaces the logo in the header, on the sign-in page and in the browser tab. SVGs with scripts or references to external content are rejected. The logo is stored in the data folder under `brand/` and is included in backups.
- **Title next to the logo** can be hidden if the logo already contains the name.
- **Main colour** for buttons, links and highlights. The page shows the contrast to white and warns below 4.5:1, because text on buttons is then hard to read.
- **Header** light or in the main colour. With very light colours the text there automatically turns dark.
- A preview shows the effect before saving; *Reset to default* restores everything.

## Customizing the sign-in page

*Administration → Appearance → Name, language & design → Sign-in page*: your own heading (e.g. "Help center"), welcome text in German and optionally English, e.g. how to get help, and your own label for the user name field ("Windows user name"). Text only: `**bold**`, links and email addresses become clickable, HTML is never executed. A preview shows the result right away.

## AI assistance (optional)

*Administration → AI* (off by default)

Agents can have tickets summarized and replies suggested, polished, shortened or translated. Everything is only a **suggestion**: nothing is sent or saved automatically, and requesters see none of it. The only exception, if explicitly set: *detect component* in *assign automatically* mode.

- **Any OpenAI-compatible API:** Ollama, LM Studio, vLLM, but also cloud providers. Enter the address (Ollama: `http://<host>:11434/v1`) and optionally an API key (stored encrypted, only sent to this address). **The installed models are fetched automatically** and offered in a list – for Ollama with parameter count, quantisation and size, cloud models in a group of their own; embedding models (they cannot answer) are hidden. If a server provides no list, enter the name via *Other model …*. *Test* checks the connection.
- **Recommended for production: self-host.** With a model in your own network, ticket content does not leave the house. Models from about 8–14 billion parameters (e.g. Qwen3, Mistral, gpt-oss:20b) give usable results; with a GPU, answers come in seconds. Cloud models (including Ollama's `…-cloud` models) send names, descriptions and replies to the provider – the settings page points this out; whether that is permitted is a data protection question.
- **What the AI gets:** title, description and public comments (newest first, shortened to a configurable length). Internal notes only if switched on; attachments never. The log only contains ticket key, task, model and duration – no content.
- **Reasoning models** (e.g. gpt-oss): reasoning is set to *low* (faster) and removed from the answer.
- Only the server talks to the model; the browser still loads nothing from outside. Calls are limited per agent.
- **Knowledge articles** (function on by default): in the article editor *AI* is the first button. It works on the selection or the whole article and keeps the formatting – polish, shorten, step-by-step guide from notes, translate, suggest title and category. For an article from a ticket the AI writes a draft on request (problem – cause – solution) without personal data. *Undo* brings back the previous text.
- **Switch functions one by one:** *summary*, *reply suggestion* and *rewrite* and *knowledge articles* (on by default) and *detect component* and *detect duplicates* (off by default). Functions that are off do not appear anywhere.
- **Detect component:** for new tickets that no [component](#components) rule matches, the AI picks from the list of components (with description and keywords) in the background – or reports “none fits”. Two modes:
  - *Suggest* (default): the ticket shows “AI suggests: VPN & remote access – Accept / Dismiss” (phone: under *All details*). Accepting sets the component and gives the ticket to the responsible person like the rules do.
  - *Assign automatically*: the component is set directly; the history says “by AI” with the model.
  - The **hit rate** is shown on the AI page, e.g. “87 % (52 of 60 accepted)”: accepted ones and automatic ones nobody changed, against corrected and dismissed ones.
  - With a cloud model, the title and description of every new ticket without a rule match go to the provider for this – the page points it out.
- **Detect duplicates** (off by default): for a new ticket, Helfi.Space first searches similar **open** tickets of the same project from the last 30 days by full text, without AI (at most 8). Only if there are any does the AI check whether the new ticket reports the same problem. Agents then see “Possible duplicate of IT-12 – reason” in the ticket with **Close as duplicate** (opens the dialog with the original filled in) and **Not a duplicate** – also on phones. Nothing is ever closed automatically; customers do not see the hint, and it only names tickets the viewer may open. The hit rate is shown on the AI page. With a cloud model, the title and description of the new ticket and of up to 8 possible originals (the first 1500 characters each) go to the provider for this.

## Self-registration and forgotten passwords

*Administration → Sign-in & security → Registration* (registration is off by default)

Without AD or SSO, external people simply send an email and are kept as an email contact; they cannot sign in with it. With **self-registration** they create a local account themselves via "Create account" on the sign-in page (role "User") and then also see their requests in the browser.

- **Confirmation link:** enter name, email address and password, then a link arrives (valid for 24 hours). Only then is the account created. If there already is an email contact for the address, it becomes the account, with all previous requests. Unconfirmed registrations expire on their own.
- **Sign-in** with the email address as user name. Afterwards only an admin can change the address.
- **Allowed mail domains** (optional, subdomains included) and **approval by an admin** (optional: admins get an email and approve the account under *Users*; the person is notified).
- **Forgot password:** link by email, valid for 60 minutes and usable once; afterwards all sessions are ended. By default for local accounts with the role "User" that do not work on any project (lead, deputy and agents of a project then get no link), optionally for all local accounts or off. The link only appears if such accounts exist. Accounts from AD or SSO change their password there; two-factor sign-in stays in place.
- **New email address in the profile** (other local accounts): enter it with the current password, then a link goes to the new address (valid for 24 hours, usable once). It only applies once the link is opened – until then the old one stays and mails from the new address are assigned to nobody; the old address is told by email. If the new address is already known as an email contact, its tickets then move to the account. Without outgoing mail an admin changes the address.
- **Requires** outgoing mail. The page never says whether an address is already known (the person learns it by email). Requests per IP and address are limited, an invisible field keeps simple bots away; there is no captcha because it would have to load something from the internet.
- **Two-factor:** if 2FA is required for everyone from outside but enrollment is only allowed inside the company network, external people could never sign in. The settings page points this out.

## Setting up Active Directory

*Administration → Active Directory*

1. Enter the **domain controller** using the name in its certificate (e.g. `dc01.firma.local`). Encryption: **LDAPS (636)** or **StartTLS (389)**.
2. **Fetch certificate** retrieves the certificate directly from the DC and shows the SHA-256 fingerprint. Compare it with the one on the server, then click **Accept certificate**.
   - Windows: `certlm.msc` → Personal → Certificates → the DC's certificate → Details → Thumbprint (SHA-256 via PowerShell: `Get-ChildItem Cert:\LocalMachine\My | Format-List Subject, @{n='SHA256';e={$_.GetCertHashString('SHA256')}}`)
   - Samba: `openssl x509 -in /var/lib/samba/private/tls/cert.pem -noout -fingerprint -sha256`
3. Enter a **service account**, e.g. `svc-helfi@firma.local` (a normal domain account, no special rights needed). Without a service account, Helfi.Space searches with the account that is signing in and then checks the password once more against the found account (so another account's UPN never leads to the wrong sign-in).
4. Enter the **admin group**, e.g. `Helfi-Admins` (pre-Windows 2000 name (sAMAccountName) of a **security group** or full DN – display name, cn and distribution groups do not count; a name is searched in the whole domain, so the group may live in a different OU than the users). Nested groups are taken into account. Optionally, an "allowed users" group restricts who may sign in at all (admins and members of a project group always may). Who works on which tickets is set in each project ([Project rights](#project-rights)). If a group name is ambiguous, no role is assigned and the log says so – enter the full DN in that case. The same applies to the "allowed users" group and the projects' agent groups.
5. **Test connection**, ideally with a test sign-in. If the base DN is empty, it is taken from the AD. If there is a Microsoft certification authority (AD CS), the test finds it and offers to accept it too. Renewed DC certificates then stay valid automatically.
6. **Enable AD sign-in** and save.

Users sign in with `m.muster`, `FIRMA\m.muster` or `m.muster@firma.local`. Users are created on their first sign-in. Their role follows from their groups at every sign-in, unless an admin has locked it under *Users* with "fixed role". If an admin changes a role by hand, it is locked automatically. In addition every project can have an **agent group** of its own (see [Project rights](#project-rights)); *Test connection* also shows these groups and, with a test sign-in, the person's projects.

**Good to know**

- A Windows DC only offers LDAPS if it has a certificate (AD CS or installed manually, see [Domain without LDAPS](#domain-without-ldaps)). Samba AD creates one itself during provisioning.
- Every day Helfi.Space checks whether the stored certificate still matches and whether it expires soon. Problems appear as a notice for admins. After a renewal on the DC, simply **fetch the certificate** again.
- **Suggest participants from AD** (default: on, requires the service account): see [Request participants](#request-participants).
- Local accounts take precedence: if a local account has the same name as an AD account, the local one wins.
- If the AD is unreachable, local accounts (the emergency admin) can still sign in.

### Domain without LDAPS

Helfi.Space signs in with an **LDAP bind** (user name and password go to the DC, which checks them) – no NTLM, no Kerberos, no computer account in the domain. This works with every Active Directory (Windows Server 2003 to 2025) and with Samba AD. The only difference is whether the DC accepts unencrypted sign-ins:

| | older Windows DCs | Windows Server 2025, hardened domains | Samba AD |
|---|---|---|---|
| **LDAPS / StartTLS** | works | works | works |
| **None** (port 389) | usually works | often refused (“LDAP signing required”) | refused (default) |

“No LDAPS” almost always means: the DC has no certificate. You do not need your own certificate authority – a self-signed certificate is enough, with *Fetched certificate* Helfi.Space trusts exactly that one. On the Windows DC, in PowerShell as administrator:

```powershell
New-SelfSignedCertificate -DnsName "dc01.firma.local" `
  -CertStoreLocation "Cert:\LocalMachine\My" `
  -TextExtension @("2.5.29.37={text}1.3.6.1.5.5.7.3.1") `
  -NotAfter (Get-Date).AddYears(5)
```

Then choose **LDAPS** or **StartTLS** in Helfi.Space, *Fetch certificate*, compare the fingerprint, accept and test. If the certificate is renewed, the daily check reports it – then fetch it once more.

**Without any encryption** (setting *None*) it also works as long as the DC allows it (Windows: policy *Domain controller: LDAP server signing requirements* set to “None”; Samba: `ldap server require strong auth = no`). But then all passwords travel through the network in plain text – only for testing or in an isolated network.

## Two-factor sign-in (2FA)

*Administration → Sign-in & security → Two-factor & sessions*

Default: **on the internal network a password is enough, from outside a second factor is required.** That is a 6-digit code from an authenticator app such as Microsoft Authenticator, Google Authenticator, Aegis or 2FAS. The requirement can be set separately per role:

| Setting | Options |
|---|---|
| Required when signing in from outside | all users (default) · agents and administrators · administrators only · nobody |
| Inside the internal network | no two-factor prompt (default) · administrators only · agents and administrators · all users |

Example: customers without a code, agents with a code from outside, administrators always with a code. Installations that had "always" or "never" set keep that behaviour.

- **Requests from the server itself** (127.0.0.1) do not count as internal automatically. A reverse proxy on the same host must set X-Forwarded-For, otherwise every request would look like it came from the server itself. For testing, `127.0.0.1` can be added to the list.
- **Internal networks** are listed in the settings, one entry per line (default: `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `fc00::/7`). The default covers all private ranges, including Docker networks and a guest Wi-Fi. Best narrow it down to the real company networks, e.g. `10.0.10.0/24`. The page shows how your current address is classified.
- **Own internet connection:** when a computer inside the company opens Helfi.Space via its public address, it often arrives with the public IP of your own connection (hairpin NAT). Enter that IP or a DynDNS name (e.g. `203.0.113.10` or `helfi.dyndns.example`) and such requests count as internal. Names are resolved again every 5 minutes; if DNS is briefly unreachable, the last known address keeps counting. Caution: if a guest Wi-Fi uses the same connection, guests count as internal too.
- **Behind a reverse proxy** its address must be in `HELFI_TRUST_PROXY`. Otherwise Helfi.Space only sees the proxy and, to be safe, treats every request as external. Admins then get a notice.
- **Setup:** everyone sets up 2FA under *Profile → Two-factor authentication*: scan the QR code, enter a code, save 10 recovery codes. For security, first-time setup only works on the internal network, in every mode. Exception: after an SSO sign-in whose second factor was checked by the identity provider ("SSO sign-ins count as second factor"). Once 2FA is set up, it can only be turned off with a valid code and then set up again (e.g. new phone). This way nobody with a stolen password can register their own second factor from outside. For people who only work remotely, *Two-factor & sessions* can allow "first-time setup from outside too".
- **Sessions:** if you signed in at the office without a code and later use the same browser from home, you have to sign in again with a code there. Every session ends at the latest 30 days after sign-in, even with constant use.
- **Automatic sign-out** (*Administration → Sign-in & security → Two-factor & sessions*): whoever does nothing for a while (no clicks, no typing) is signed out – everyone after `HELFI_SESSION_HOURS` (default 12 hours) or the value set there, admins after 60 minutes by default, optionally shorter for access from outside the company network; the shortest applicable period counts. Two minutes before, Helfi asks "Still there?". As long as someone works, including typing a long reply, the session continues. Optionally the sign-in ends when the browser is closed.
- **Lost phone:** sign in with a recovery code. Alternatively, an admin resets 2FA under *Users → Reset 2FA*, and the person sets it up again at the office.
- **Applies to** local accounts and Active Directory sign-ins. For **SSO**, *Two-factor & sessions → SSO sign-in as second factor* decides whether the sign-in at the identity provider is enough:
  - **Only if the provider reports MFA** (default): the token must show a multi-factor sign-in, i.e. `amr` with e.g. `mfa`, `otp` or `hwk` (Entra ID: `mfa`), or one of the `acr` values entered under *Single sign-on → acr values for MFA* (e.g. Keycloak level `2`). Otherwise Helfi.Space asks for its own code.
  - **Always** or **Never** (then always its own code as well).
  - Installations with SSO enabled keep their previous behaviour (“Always”) on update; *Two-factor & sessions* then shows a notice with the recommendation.
- Docker note: with some Docker setups all requests seem to come from the Docker gateway, e.g. with rootless Docker or IPv6. That address therefore only counts as internal if it is listed on its own.

![Two-factor sign-in settings](docs/images/2fa-en.png)

## Passkeys

*Administration → Sign-in & security → Two-factor & sessions → Passkeys* (on by default)

With a passkey you sign in using Face ID, Touch ID, Windows Hello or the device PIN – without password and without code. A passkey counts as two-factor sign-in (device plus face, finger or PIN), also from outside. Only the public key is stored; on iPhone/Mac the passkey lives in the iCloud Keychain, on Android in Google Password Manager.

- **Setup:** everyone under *Profile → Passkeys* or in the phone app under *Me → Passkeys*. The first passkey only where 2FA may be set up too (company network, "first-time setup from outside too" or after a sign-in with a second factor) – otherwise someone with a stolen password could register their own passkey from outside. If the account already has a second factor (authenticator app or passkey), another passkey – or the app – is only added with that factor, also inside the company network: accounts with the app confirm once in the profile with the current code, accounts with a passkey sign in with it. Knowing only the password is therefore not enough to add a factor of one's own.
- **Signing in:** the *Sign in with a passkey* button on the sign-in page, or the browser suggests the passkey right in the "Username" field.
- **Confirm instead of the code:** if the saved password was filled in instead of the passkey (phones and browsers often offer both), the code step shows *Confirm with a passkey* – only with a passkey of the same account; this also works when no authenticator app is set up yet.
- **Hint on the start page:** people without a passkey see *Sign in faster – with a passkey* at the top of the start page (and in the first tab of the phone app) after signing in, with *Set up passkey*, *Later* (14 days) and *Don't ask again* – only where adding works right away. Can be switched off via *Suggest passkeys*.
- **Address:** passkeys belong to the host name from `HELFI_BASE_URL` and need HTTPS with a name (not an IP address). Use the same name inside and outside (e.g. split DNS). If the name changes, everyone has to add their passkeys again.
- **Active Directory:** needs a **service account** (read access is enough). Without a password, Helfi.Space uses the service account on every passkey sign-in to check that the account still exists, is enabled and is in the allowed group, and applies role and project groups as on a password sign-in.
- **SSO accounts** sign in at the identity provider and have no passkeys here.
- **Lost device:** remove the passkey in the profile – this also signs out all other sessions of the account. Renaming and removing only work after a confirmation with the second factor (code from the app or signing in with another passkey); otherwise the password alone could remove a passkey and add an own one. Without another factor an admin chooses *Users → Remove passkeys* (also signs the person out).

![Passkeys in the profile](docs/manual/img/en/profile-passkeys.jpg)

## Single sign-on (OpenID Connect)

*Administration → Single sign-on*

1. Create an app or client at your provider and enter the displayed address as redirect URI: `https://helfi.firma.local/auth/oidc/callback`.
2. Enter issuer URL, client ID and client secret, then **Test**.
   - **Microsoft Entra ID:** `https://login.microsoftonline.com/<tenant ID>/v2.0`. Add the groups claim under *Token configuration*. The token then contains group IDs, and you enter those IDs as admin group or as a project's agent group.
   - **ADFS (Windows Server):** `https://adfs.firma.local/adfs`, application group "Server application accessing a web API". Issue the `groups` claim via a claim rule.
   - **Keycloak:** `https://keycloak.firma.local/realms/<realm>`, mapper "Group Membership" with claim `groups`.
3. Optionally enable "redirect straight to SSO". The normal sign-in page stays reachable at `/login?local=1`, e.g. for the emergency admin.

**SSO and AD together:** if you enter your domain under "Merge with AD accounts for domain" (e.g. `firma.local`), `m.muster@firma.local` from SSO is the same account as the AD user `m.muster`. Only enter the domain if the provider really controls it, i.e. does not allow guest accounts from other organizations. Without it, SSO accounts stay separate, and a guest `m.muster@fremd.example` can never take over the account `m.muster`. If the token contains no user name (`preferred_username`/UPN) but only the email address, accounts are only merged if the provider reports it as verified (`email_verified`). Email addresses from SSO are only taken over and merged with email contacts if the provider reports them as verified or if they equal the user name of the allowed domain (e.g. Entra ID: UPN = email address).

**Stable merge via the AD identifier (recommended):** with some providers (e.g. Keycloak, Authentik) the user name can be chosen freely. So enter under *Claim with AD identifier* the claim that holds the `objectSid` or `objectGUID` of the AD account: the optional claim `onprem_sid` for Entra ID, a custom mapping to `objectGUID` for Keycloak or Authentik (as text with dashes, hex or Base64). Then accounts are merged **only** this way, no longer by name and domain. With a service account, Helfi.Space checks the AD account on every SSO sign-in like a password sign-in: disabled or no longer in the “Allowed users” group means no access, the role follows the AD groups, and an AD account not known yet is created (unless “only existing accounts” is set). If the AD is unreachable at that moment, the SSO sign-in is cancelled instead of creating a separate account. Without a service account the known AD account is signed in, and role and projects come from the groups in the token as with any SSO sign-in (if the token has no groups claim at all, the sign-in is refused – without groups there is no proof of any rights; the administration points this out under *SSO*, the log names the reason, for Entra ID also “too many groups”. Fix: set up the groups claim at the provider, for Entra ID e.g. only send the groups assigned to the application, or enter an AD service account) (a locked role stays, the last admin is never demoted) – so someone removed from the admin group is no longer admin here either. If no admin group is set for SSO but an AD admin group is, an admin whose role comes from that AD group cannot sign in via SSO (the token cannot prove the membership); they sign in with their password, or you set the admin group for SSO. A previously separate SSO account of the same person stays, from then on the AD account is signed in. If the claim is missing in the token or the person does not exist in AD, the SSO account stays separate.

## Email

*Administration → Email → Incoming* (fetching, inbox project, sender rules, mail loop protection) and *Outgoing* (sending, notifications)

- **Polling a mailbox (IMAP):** enter server, user and password of the help desk mailbox. New mails become tickets (including attachments up to 20 MB each and up to 30 attachments; anything not taken over is noted in the ticket; mails over 80 MB are skipped and flagged in the mailbox). Replies to mails from Helfi.Space and replies from the customer or a request participant with `[IT-123]` in the subject become comments, quoted history is cut off. Someone who only wrote in the ticket once but is neither customer nor participant gets a new ticket with `[IT-123]` in the subject. If the customer replies to a waiting or resolved ticket, it is reopened – unless it was rejected or closed as a duplicate: then the reply becomes an internal note and the ticket stays closed (an agent reopens it if needed). Out-of-office notes and automatic mails are ignored. Processed mails are marked as read or moved to a folder. Skipped mails (automatically generated, hourly limit, account disabled, no valid sender, own address, rule "Ignore") and delivery failure reports stay in the inbox, marked as read; they are not moved to the processed-mail folder and therefore not deleted automatically either.
- **Which project? – via the components:** a new mail to the central mailbox is compared with the components of **all projects** (sender, keywords in subject and text). The project of the matching component gets the ticket – with this component, assigned to nobody. “Heating in room 12 cold” thus lands in facilities with the component “Heating & air conditioning”. No mailbox per project is needed. A sender rule with a project takes precedence.
- **No component matches:** the ticket lands in the **inbox project** (*Administration → Email → Incoming → Inbox project*, otherwise the default project; marked “Inbox” in *Projects*). Its lead and deputy sort it with *Move* and get the reminder mail if it is left lying. With the AI function *Detect component* switched on, the AI chooses from the components of all projects for such mails – as a suggestion (“Facilities / Heating & air conditioning – accept?”) or directly; accepted, the ticket moves there. A sender rule with an archived project counts as one without a project; if the inbox project is archived, the mail lands in the default project.
- **In the wrong place?** Agents move a ticket into **any** project (details → project or multiple selection), also into one they do not work on themselves; afterwards they no longer see it there. The AI function *Detect component* does not move a manually moved ticket back; open AI suggestions from the old project are settled.
- **Sending (SMTP):** ideally use the same address as the mailbox as sender, so replies land back in the ticket.
- **Internal notes** never go to customers or participants, nor do their pictures. Only people @-mentioned in an internal note – who can only be agents of the project – get the note including its pictures by email.
- **A reply sets “Waiting”:** when an agent replies to the customer on an open or in-progress ticket, it is set to *Waiting* afterwards (history, SLA paused, counted under *Waiting for customer*). Below the reply field *Then wait for the customer* can be unticked, e.g. for an interim update. Internal notes, own tickets, major incident messages and approvals do not change the status. When updating, open tickets whose last reply came from an agent are switched once (with a history entry, without emails).
- **Waiting for me:** a queue (sidebar, a chip on phones) with the tickets assigned to you that are *Open* or *In progress* and where the customer replied last publicly – on the web or by email. Your public reply takes the ticket out (also an interim update), internal notes do not; new tickets without a reply are under *Assigned to me*. Also as the filter `waitingFor=me` in saved filters. When updating, the state of existing tickets is taken once from their last public reply.
- **Sending errors:** if the mail to one recipient fails, the others still get theirs. If the mail server refuses a mail with pictures (e.g. because it is too big), it is sent once more as plain text with "[Image: name]".
- Only people involved may reply by ticket number in the subject: the customer, request participants and everyone who has already written in the ticket. The assignee does not automatically count. Anyone who merely guesses the number gets a new ticket of their own. Replies to mails from Helfi.Space are always matched correctly via the Message-ID.
- If a reply is matched only by the number in the subject, its To/CC recipients do not become participants. That only happens for new tickets and for replies to mails from Helfi.Space (matched via the Message-ID).
- Sender addresses can be forged. That is why a mail never counts as an agent reply, even if it comes from an agent's address: it appears with the sender address, not under the account, and is not forwarded to the customer. Agents reply through the web interface.
- Email replies to assignment, SLA or approval mails sent to agents become internal notes and do not reopen the ticket.
- Replies to a ticket-system email from someone who is no longer customer or participant (e.g. after a customer change, or an approver who is not a participant) also only become internal notes: no new participants from CC, no reopening.
- Mails from an agent's address that are matched only via `[IT-123]` in the subject become internal notes and reopen nothing; so do mails from an agent's address that reply to a mail sent to someone else (e.g. the customer's notification) – a mail's sender can be forged and the ticket number guessed. So write replies to the customer in the ticket.
- Helfi.Space marks processed mails with its own IMAP flag (`$HelfiDone`). If someone reads the mailbox in parallel in Outlook or on a phone, the mails are still processed. If the mail server cannot store custom flags, Helfi.Space fetches only unread mails as before – then do not read the mailbox in parallel. A folder for processed mails is recommended.
- Confirmations of receipt go out at most 60 times per hour (protection against abuse with forged senders).
- Loop protection: more than 20 new tickets per hour from the same sender are ignored.
- **Mail loop protection** (e.g. with monitoring systems, printers, backup software):
  - Delivery failure reports (Exchange, Postfix, …) and read receipts never become tickets or comments and are never answered.
  - If a report belongs to a mail from Helfi.Space, the ticket gets an internal note "delivery failed".
  - The affected address gets no mail for 7 days. Only addresses from real header lines of the report (`X-Failed-Recipients`) or from its `message/delivery-status` part are blocked, never addresses from the mail text – and only if the report refers to a mail Helfi.Space sent to exactly that address (a forged report blocks nothing otherwise). The list is under *Administration → Email → Incoming → Blocked recipients*, where an address can also be released early.
  - **Sender rules** (address or pattern like `*@zabbix.firma.local`): "Create ticket, never reply", optionally into a separate project, or "Ignore". Automatically generated emails (header `Auto-Submitted`, `Precedence: bulk`, sender `noreply@…`), as sent by Proxmox, NAS systems or monitoring, are only accepted with the rule "Create ticket, never reply". Without a rule they are skipped. *Administration → Email → Incoming* lists the recently skipped emails with sender and reason.
- Senders without an account are kept as *email contacts*. If they later sign in via AD or SSO with the same address, their tickets are taken over.
- **Look up senders in AD** (default: on, requires AD sign-in with a service account): Helfi.Space searches unknown senders in AD. It checks `mail`, `userPrincipalName` and the alias addresses in `proxyAddresses`, and skips disabled accounts. With exactly one match, the person is created as an AD user right away, with the role from their groups, as if they had signed in. An existing email contact is taken over. Not found, ambiguous or AD unreachable: they become an email contact as before. Unknown addresses are not looked up again for one hour. A mail still never grants agent rights.
- **Retention:** "Delete processed mail after … days" (default 0 = never, otherwise at least 7). Once a day, older mails in the processed-mail folder are permanently deleted, at most 500 per run. Nothing is ever deleted in the inbox. If no separate folder is set, Helfi.Space deletes nothing. The content stays in the tickets.

### HTML emails

Helfi.Space shows HTML emails **formatted** in descriptions and replies, with tables, bold text, colours, signature and embedded images. A **"Formatted | Text"** switch changes to the text version; the browser remembers the choice. Editing always uses the text version. After a description has been edited, only the text applies.

- **Security:** the HTML is cleaned when the mail arrives. Scripts, forms, embedded pages, event attributes and `javascript:` links are removed. It is also shown in an isolated frame with its own security policy in which no script can run.
- **Images:** embedded images such as logos, signatures or pasted screenshots are shown. Small logos do not appear in the attachment list. **Images from the internet** (often tracking pixels) are never loaded; a notice states how many there were.
- **Replies:** the quoted history (Outlook, Gmail, Apple Mail, Thunderbird) is collapsed: "Show quoted text".
- Applies to mails received after the update.

## Search

The search box at the top searches all tickets in full text: title, description, replies, labels and attachment names. Agents also find internal notes and the people involved (customer, assignee, people who replied, also by email address and logon name). Users without the agent role find tickets by title, description, public replies, attachment names, labels and the names they also see in the ticket (customer, assignee, people who replied) – never by internal notes, email addresses or logon names.

- **Results while typing:** from two characters a list below the search box shows up to eight tickets with key, title, status and where they matched (e.g. "Reply from Eva Berger: …"). ↑/↓ choose, Enter or click opens the ticket, Enter without a choice or *Show all results* leads to the ticket list with all results and filters as before; Esc closes. A ticket key appears as "Open IT-42" at the top. In the empty field the recently opened tickets appear (stored in the browser only, removed at sign-out). The same on phones in the *Tickets* tab.
- **Parts of words** are found: `printer` also finds "networkprinter". Upper and lower case do not matter.
- **Several words** in any order must all occur, `"exact phrase"` in quotes, `-word` excludes.
- **Best matches first:** title matches count most. Clicking a column sorts as usual, "Best matches first" switches back.
- **Where it was found:** below each hit is an excerpt with highlighted words and where it comes from (description, reply from …, attachment).
- A ticket key such as `HELP-123` jumps straight to the ticket. The search index is built once at the first start after the update (under a second for 7000 tickets) and kept up to date afterwards.

## Request participants

Besides the customer, other people can be involved in a ticket, e.g. colleagues with the same problem or a manager.

- **Add:** in the ticket view under *Request participants → Add*.
  - Agents search by name or enter any email address. Suggestions appear while typing and the cursor stays in the field; pick with a click or ↑/↓ and Enter, Esc cancels.
  - **From AD:** from 3 characters on, agents also see people from AD (marked “AD”), searched by name, logon name and email addresses including aliases. The chosen person is created or updated as an AD user, with email address and role from AD; an existing email contact is taken over. A typed email address is looked up in AD as well. People whose groups do not allow them to use Helfi.Space are added as an email contact. If AD is unreachable, only existing people are shown. Can be turned off under *Administration → Active Directory → Suggest participants from AD*; requires the service account.
  - Customers and participants can add colleagues who have an account, but no arbitrary addresses.
  - At most 20 per ticket.
- **Right when creating:** the *Create ticket* dialog (and *Report a problem* on the phone) has a *Request participants* field with the same search and the same rules. They are saved together with the ticket – if one of them is invalid, no ticket is created and the dialog says why. Each one gets the usual “added” email; the person entered as customer is not added twice.
- **By email:** anyone in *To* or *CC* of a new mail or of a reply to a mail from Helfi.Space automatically becomes a participant (not when a reply is matched only by the number in the subject). This applies to at most 10 addresses per mail; the helpdesk address and agents are not counted. Can be turned off under *Administration → Email → Incoming*.
- **What participants can do:**
  - see the ticket, also under *My requests* with the filter "I am a participant"
  - comment and attach files on the web or by replying to a mail
- **What participants cannot do:** see internal notes, change status, assignee or title. Of the customer and other people who replied they only see the name, not the email address and logon name (the same applies to approvers without the agent role and in the people search).
- **The sender is always the ticket system** (no agent addresses or signatures). Reply and resolved mails end with “Kind regards”, the agent’s name and the system name; if the ticket is assigned to someone else, “Your contact person: …” is added.
- **Reminder to project leads** (*Administration → Tickets → General*, off by default): once a day at the set time, the lead and deputy of each project get one mail with the open tickets without assignee that were created at least X days ago – with links to the tickets and the filtered list. If there is neither a lead nor a deputy with an email address and an active account, it goes to the admins; without forgotten tickets no mail is sent. Monday to Friday only by default (can be switched off); *Check and send now* for trying it out.
- **Notifications:** participants get the same mails as the customer (replies, resolved), each one separately in their language, without the other addresses. People added on the web get a short mail.
- **Remove:** agents, the customer or the person themselves.

## Resolving with a closing comment

*Done* in the status menu opens a window for an optional closing comment: **reply to customer** (default, then no extra “Resolved” mail) or **internal note**, with reply templates and placeholders. Comment and close in one step; without text the ticket is simply resolved, <kbd>Ctrl</kbd>+<kbd>Enter</kbd> resolves right away. The same in the multiple selection and on phones (*Status → Done*).

## Project rights

Who works on a project's tickets is set **in the project** (*Administration → Projects → Edit*, also when creating it) – not in the user management:

- **Lead** and optionally **deputy:** one person each (search by name, then pick from the list – typed text alone is not saved; with AD also people who have never signed in). Both work on the tickets and get the reminder mail.
- **Agent group (AD/SSO):** e.g. `Helpdesk` (for AD the pre-Windows 2000 name of a security group or the full DN, for SSO as in the token). All members work on this project's tickets. Membership is checked at every sign-in; when the group is changed, the old memberships stop counting at once.
- **More agents:** single people in addition, e.g. without an AD account.

There are only two roles: **administrator** (sees and may do everything and decides who works on what) and **user** (own requests – plus the projects where one is lead, deputy, group member or added by hand). Under the role *Users* shows for information what someone works on, e.g. “Works on: IT (lead)”. There is no general agent group for all projects any more; after updating to this version, enter each project's group.

For every other project one is a normal user: only one's own requests (or those one takes part in), without internal notes, history and agent tools. Restricted everywhere: ticket lists, search (internal notes of other projects find nothing), board, queues and counts, summary, reports, SLA, problems, changes, major incidents, links, device history, AI functions, @-mentions in internal notes and assigning (only to people working on the project). Moving works into any project (afterwards one no longer sees the ticket there). Whoever may no longer work on a project (removed from the project, lead changed, AD group lost, account deactivated), or whose ticket moves to a project they do not work on, is removed as assignee of its open tickets – with an entry in the history; the tickets then show up under *Unassigned* again. The update cleans up existing cases once. The knowledge base and reply templates are separated by project too (see there); shared are devices & services and the people search.

Example: create the project IT, agent group `Helpdesk`, yourself as lead and a colleague as deputy – done.

## Rejecting and duplicates

A done ticket has a **resolution**: *Done*, *Rejected* or *Duplicate*. Internally the status stays “Done” – service levels, board, reports, automatic closing and reopening therefore work as usual.

- **Reject:** *Reject …* in the ticket's status menu (phone: status → *Reject …*). The **reason is required** and goes to the customer and participants as a reply – instead of the “Resolved” mail. Reply templates and placeholders work; there is no satisfaction survey.
- **Close as duplicate:** choose the original ticket (number or search). The ticket is linked with the original; the customer gets a standard note with the original's number (or your own text). Optionally customer and participants are **added to the original** and kept up to date there – only tick this if the original contains nothing confidential. Only tickets one works on can be chosen as the original; if the original is itself a duplicate, the same applies to the tickets it points to.
- **Several at once:** in the ticket list via the multiple selection → *Status* → *Reject …* or *Close as duplicate …*; placeholders are filled per ticket.
- **Display:** lozenge *Rejected* or *Duplicate* instead of *Done* (lists, ticket, *My requests*, phone), “Duplicate of IT-12” with a link, entry in the history. Filter *Resolution* in the ticket list once the status *Done* is chosen.
- **Reopening:** a reply mail to a ticket closed as rejected or as a duplicate does not reopen it but becomes an internal note (a “thanks” or a forged mail should not undo the decision). If the customer writes in the web interface, the ticket reopens as usual; reopening resets the resolution. A ticket that is already done can be rejected or marked as a duplicate afterwards.
- **Reports:** rejected tickets and duplicates have their own column in the per-component report and do not count towards the avg. resolution time (also per agent).
- **Service catalog:** a rejected approval closes the request as *Rejected*.
- **Import:** resolutions or status names from the source system like “Won't Do”, “Declined”, “Rejected/Abgelehnt” or “Cancelled” become *Rejected*, “Duplicate/doppelt” becomes *Duplicate*.

## Entering tickets for others

When a request comes in by phone, in passing or to another mailbox, agents enter the ticket right away on behalf of that person. It then shows up under their *My requests*, and they get used to the ticket system.

- **When creating:** the *Create ticket* dialog shows the **customer** at the top, “Me” by default. *Enter for someone else* opens the search:
  - existing accounts by name, user name or email address
  - from 3 characters also people from AD (as for participants; they are created as AD users when saving)
  - or any email address; without an account, an email contact is created as for tickets by email
- **Notify** (on by default): the person gets an email with the ticket key and link. People with an account also get a hint that they can report new requests in Helfi.Space themselves. If mail fetching is set up, they can reply to the email.
- **Traceable:** the history shows which agent created the ticket for whom.
- **Change later:** in the details *Customer → Change customer* (phone: *All details → Customer*). The previous customer keeps access as a request participant; agents and pure email contacts do not. The change is recorded in the history.
- **Agents only:** users cannot enter another customer (the server refuses). Disabled accounts cannot be chosen.
- **On phones:** *+ → Report a problem* shows agents the *Customer* field at the top.

## Order of the activity

On the computer the activity in a ticket (*Comments*, *History*, *All*) shows **newest first** by default. The button to the right of the tabs reverses the order: **oldest first**, like a chat. The **reply box always stays on top**, the entries below in the chosen order. A reply already being written is kept when switching.

- The choice applies **per person** to all tickets on every computer (saved in the account); it can also be set in the *profile* under *Language and display*.
- With *Oldest first* the ticket scrolls to the new reply after sending.
- In the phone app the activity always stays a chat (oldest first, reply bar at the bottom); the setting does not apply there.

## Deleting comments

A comment can be deleted, e.g. when a password ended up in the ticket by mistake. On the computer the **bin icon** appears on the right of the comment when the mouse is over it; on the phone it is always in the header of the message. After a confirmation the comment is gone.

- **Who may:** everyone their **own** comments; **agents of the project** and **admins** also those of others, internal notes included. Notices of Helfi.Space itself (e.g. “Delivery failed”) stay.
- **What happens:** the text, attached files (also pasted pictures) and the stored original email are deleted **for good** – also from the search and from a stored AI summary. In their place it then says *Comment deleted by … on …*, the history notes it.
- **What stays:** notification emails already sent cannot be recalled, older backups still contain the comment. The decision of an approval stays, only its comment goes. The ticket itself is never deleted.

## Editing comments

Your **own** comments can be edited – e.g. to fix a typo or add a detail. On the computer the **pencil** appears next to the bin when the mouse is over your comment; the text turns into the formatted field in place, *Save* stores it, *Cancel* or <kbd>Esc</kbd> leaves it as it was. On the phone the pencil is in the header of the message and opens a sheet. Older comments can be edited too.

- **Who may:** only the **author** – also agents and admins only their own. Emails, automation rules and notices of Helfi.Space itself stay as they arrived.
- **What happens:** the comment shows *edited* (time in the tooltip), the history notes it. The old text is not kept. @-mentions follow the new text: newly mentioned colleagues are notified, removed ones lose the entry under *Mentions me*. Pictures removed from the text are deleted with their files. Search and a stored AI summary follow the new text.
- **No new email:** anyone who already got the comment by email keeps the old text – the editor says so. If the change matters to the customer, write a new reply.

## Formatting replies

Above the comment field there is a toolbar – in tickets, in comments on knowledge articles and on phones (there it appears while writing and can be swiped sideways):

- **AI** (if set up): suggest a reply, polish, shorten, translate.
- **Formatting:** bold (Ctrl+B), italic (Ctrl+I), underline, strikethrough, code; bullets, numbered list, quote, code block. Code blocks show in their own box with a **copy button** at the top right – in tickets and knowledge articles, for older ones too. The formatting is visible while writing; “- ”, “1. ” or “> ” at the start of a line work too.
- **Link** (Ctrl+K, also ticket numbers such as IT-42), **image** (or Ctrl+V), **emoji** (also “:)”) and **@** to mention someone.
- **Canned responses** on the right of the bar, *Save as template* in the same menu. Ctrl+Enter saves.

The text is stored in the format of knowledge articles. Customers and participants get the reply formatted by email (HTML) with a readable text part without asterisks. **Pictures in the email:** pictures in the reply travel with the email and appear in place in the text – the recipient does not need to sign in or allow anything. Up to 5 pictures per email (only real PNG, JPEG, GIF and WebP files, each up to 2 MB, about 5 MB in total; a picture inserted several times travels once); anything beyond that appears as a note “[Image: name]” in the email and is visible in the ticket. Pictures from internal notes never go to customers or participants. Older comments and mails are shown as before. **Limits:** info boxes, quotes and lists are shown nested up to 8 levels deep, tables with at most 50 columns and 5000 cells; anything beyond that appears as plain text. That way no comment can bring down the browser or the server.

## @-mentions

Agents bring colleagues into a ticket directly: in the reply field (desktop and phone) type **@** and a few letters, then pick a person (click/tap or ↑/↓ and Enter or Tab; Esc closes the list). The name is highlighted in the comment, your own mentions in colour.

- **Who can be mentioned:** in an **internal note** only agents; in a **reply** also the ticket's customer, participants and approvers. People who cannot see the ticket are not offered – and a reference typed by hand becomes plain text when saving. Customers do not mention anyone; neither do comments from emails (senders can be forged).
- **Notification:** people mentioned get an email from the ticket system ("[IT-12] Anna mentioned you: …") with the comment and the link. Customers and participants who get the reply by email anyway do not get a second one. Mentioning yourself sends nothing. Pictures in the comment travel with the email as for replies; mentioned agents of the project thus also get the text and pictures of an internal note. Replies to an agent's email become internal notes as usual. Can be switched off under *Channels: email → Notifications*.
- **Finding them again:** *Mentions me* in the sidebar (phone: *Mentions* chip under *Tickets*) lists all tickets with a mention; the number next to it counts those not opened yet. New mentions are marked with **@** in lists, and so is the comment in the ticket. Opening the ticket marks the mention as seen.
- Mentions do not add people as participants or watchers – that is what *Request participants* is for.

## Saved filters and queues

Set filters, search and sorting in the ticket list and choose **Save filter**. The filter appears on the left under *Saved filters* with its current count (phone: as a chip under *Tickets*); the list then carries its name.

- **Personal:** every agent has their own filters (up to 50). Others do not see them.
- **For a project:** the lead and deputy of a project (and admins) choose “All agents of …” under *Who sees it?* when saving. The filter appears in the sidebar of every agent of the project when the project is selected (phone: as a chip) and always shows tickets of this project only. The lead, deputy and admins can change it; a new lead takes it over, for archived projects it is hidden. Up to 50 per project.
- **For all agents:** admins choose “All agents” when saving. It appears as a queue for all agents (with a people icon). “Assigned to me” then refers to each person.
- **Managing:** the icon next to *Saved filters* opens the list to rename, sort (↑/↓) and delete, grouped into *For all agents*, projects and *My filters*. Queues for everyone are changed by admins only, project filters by the lead, deputy and admins.
- Only ticket list filters are saved (project, status, type, priority, assignee, component, label, search, sorting …).

## Components

*Administration → Components* (or *Projects → Components*)

Components split a project into areas of responsibility. Each has a name, a short description, a **responsible person**, optionally a **deputy**, **keywords** and optionally **sender patterns**.

- **Matching:** new mails are compared with the components of **all projects** and land in the project of the matching component (see [Email](#email)). When a ticket is created in a project (web, phone, service catalog), a matching sender (e.g. `*@zabbix.firma.local`) decides first, otherwise the keywords: a hit in the title counts 3, in the description 1. On a tie the component further up wins. From 4 letters a keyword also counts inside a word (“print” finds “printer”), shorter ones only as a whole word (“pc” does not find “PCIe”).
- **No automatic assignment:** the responsible person and deputy are shown on the component for information only. New tickets stay “Unassigned” until one of the project's agents takes the ticket or someone assigns it by hand – so nothing sits with someone who is away. If a ticket stays unassigned, the reminder mail goes to the project's lead and deputy.
- **Traceable:** the history shows “component VPN & remote access (keywords: vpn, forticlient)” (older tickets may still show “assigned to … (responsible for …)” – that existed up to version 1.41.0). Every change by hand is recorded too.
- **Several components:** a ticket can have up to 20 components, all equal (e.g. “Printers” and “Network”). Agents add and remove them in the ticket, when creating it or for several tickets at once (phone: under *All details*). Rules and AI only ever set one, the best match.
- **Testing:** below the list you try out with title, description and sender which component a ticket would get and why.
- **Take over examples:** ready-made components with description and German and English keywords for IT support (workplace & PC, printers & scanners, email & calendar, network & Wi-Fi, VPN & remote access, user account & password, telephony & mobile devices, software & licences, servers & storage, website & intranet), facilities (heating & air conditioning, electrics & lighting, locks & keys, rooms & furniture, plumbing & water, cleaning & waste, building & grounds, safety & fire protection) and administration/service (access & permissions, procurement, people, finance & travel expenses, events & media technology) – each with many keywords, so that as many mails as possible land in the right place without extra work.
- **List and reports:** filter and column *Component* in the ticket list (with a project selected); under *Reports* tickets, open ones and average resolution time per component. A ticket with several components appears and counts under each of them – the rows in the report can therefore add up to more than the number of tickets.
- Components are only visible to agents. Deleting only takes this component off the tickets (the tickets and their other components stay); archived components stay visible on old tickets but are no longer assigned. Moving a ticket to another project clears its components.
- If the source system provides components, the **import** brings all of them along and creates them in the target project if they do not exist yet. Up to version 1.63 only the first one came along: importing again adds the others, except on tickets whose components were changed here.
- **Sort existing tickets:** at the bottom of the page you assign a component to tickets without one afterwards – e.g. after the import or when components are added. *Preview* shows how many there are and how many a rule matches; *Start sorting* applies the rules first and sends the rest – if the AI function *Detect component* is on – to the AI one after the other (in the background, with progress, can be cancelled at any time).
  - Open tickets only by default; done ones only with *Also done tickets* ticked. At most 1000 tickets go to the AI per run (start again for the rest); before starting it shows how much text goes to the AI – with a note on possible costs for an AI on the internet. Tickets the AI already checked are skipped (unless *Check tickets the AI already checked again* is ticked).
  - By default the AI only makes **suggestions**: under *Review AI suggestions* you accept or dismiss them one by one or several at once. Optionally it sets the component directly (“by AI” in the history).
  - Afterwards **no mails** are sent, nobody gets tickets **assigned**, and the “Updated” time stays so lists keep their order. The history shows where the component came from.

**Tip – cutting components sensibly:** by responsibility, not by technology; 6–12 components rather than 40; each needs a responsible person; take keywords from real ticket titles and check them with the test field.

## Automation rules

*Administration → Automation* (admins: every project and *All projects*) or *Automation* in the sidebar (lead and deputy: their projects)

Rules of the kind **"when … then …"**, without programming:

- **When:** ticket created · status changes (from/to) · customer replies · agent replies to the customer · priority or component changes · **time limit passes** (X hours/days in a status, since creation or the last change; checked every 5 minutes) · SLA warning or SLA breached.
- **Only if** (optional): type, priority, status, received (mail/web), assigned yes/no, component (also "without"), words in title/description, sender patterns.
- **Then:** reply to the customer (placeholders like `{customer}`) · internal note · mail to the project lead, deputy, assignee, component lead or chosen agents · set status or priority · add a component or set it (replaces the existing ones) · assign to a person **chosen in the rule**.
- **Preview** before switching on shows which tickets the rule would hit – without changing anything. New rules start switched off.
- **Example rules** to take over: customer does not answer (remind after 7 days, close after 14 days), urgent without assignee, account locked → priority high, without component → note to the lead.
- **Working together:** component matching (keywords, senders, AI) runs first, the built-in behaviour stays (reply → "Waiting", customer reply → "Open", SLA mails, reminder about unassigned tickets). Tickets are only assigned through an explicit rule action – never otherwise.
- **Safety:** every action shows in the history as "Automation: <rule>", each rule has a protocol. Rules never react to their own changes, chains stop after three rules, scheduled rules act once per phase. More than 200 runs per hour switch a rule off (mail to the admins). No delete action, internal notes never go out, mails only to users and roles.

## Editing several tickets at once

In *All tickets* (agents):
- **Select:** checkbox in front of each row, "all" in the header, Shift+click for a range, `x` for the ticket highlighted with `j`/`k`.
- **Action bar:**
  - **Resolve** and **Status:** each with an optional comment – either a reply to customers and participants or an internal note, with templates and per-ticket placeholders. With a reply there is no extra "resolved" mail.
  - **Comment:** reply or internal note for all selected tickets without changing the status. An internal note never becomes a public reply: tickets of a project one does not work on are skipped with an error.
  - **Link …:** link all selected tickets with one ticket, e.g. "is caused by IT-42"; optionally with status and comment right away. Existing links stay as they are.
  - **Assign**, **Priority**
  - **Components:** add one (the existing ones stay) or remove one when all selected tickets belong to one project – like a change in the ticket: history entry, no mail, nobody is assigned automatically.
  - **Move to another project**
- Every change goes into the ticket history. If one ticket fails, the others still go through and the message names it.

**Tickets are never deleted**, not even by admins, so that their history remains traceable. Finished work is set to “Done”. Against spam, use a sender rule “Ignore”. A project can only be deleted if its tickets are moved to another project; reply templates, knowledge articles and catalog offerings of the project move along. If a project without tickets is deleted without a target, its shared reply templates become personal templates of the deleting admin and its offerings are switched off. To keep it together with its tickets, archive it instead.

## Links and subtasks

In the ticket view (agents) under *Links* – or faster via **Link** at the top next to the status; on phones under *Details*. Many tickets at once are linked from the multi-select. The ticket field searches by number or keyword (title, description, comments); while it is empty there are suggestions: **possible cause** (open problems and major incidents) and **similar tickets** (the same striking words in title and description, without those already linked).

- **Link:** “relates to”, “duplicates”, “blocks” / “is blocked by”, “causes” / “is caused by”, “is subtask of” / “has subtask”. The other ticket shows the link automatically, both get a history entry. With “duplicates” the ticket can be set to “Done” right away.
- **Subtasks:** create them directly (a task in the same project) or put existing tickets underneath. A progress bar shows “x of y done”. A ticket has at most one parent, circles are rejected.
- Links are only visible to agents; at most 50 per ticket.

## Impact, urgency and major incidents

- **ITIL priority:** in the details, agents set *impact* and *urgency* (high/medium/low). Once both are set, the priority follows the matrix (e.g. high × high = Highest, medium × medium = Medium). It can still be changed manually.
- **Major incident:** mark an incident with many affected people using the *Major incident* button. All agents see it as a red notice at the top. Attach affected tickets via *Link → causes*. **Inform everyone affected** posts the same reply in the major incident and all open affected tickets, so every customer and participant receives it by email. Optionally all of them are set to “Done” afterwards.

## Service level (SLA)

*Administration → Service level* (off by default):

- **Targets per priority** for the **first response** (first public reply by an agent) and the **resolution**, in business hours. Default: Highest 0.5 / 4 h, High 2 / 16, Medium 8 / 40, Low 16 / 80.
- **Business hours** (weekdays, start, end) and **public holidays** (one line per day, `2026-12-24 Christmas Eve`). No SLA time runs outside them; the container’s `TZ` applies.
- **“Waiting” pauses the resolution time** (can be turned off).
- Applies to incidents, requests and questions from users, not to tasks and agents’ own tickets and not to imported tickets.
- **Display:** the ticket view shows both clocks with time left, green, yellow from 80 % (configurable) and red when breached. The ticket list has an SLA column, the sidebar a **SLA at risk** view with a count.
- **Warning:** when the warning threshold is reached and when the target is breached, the assignee gets an email (without assignee the project lead), once each. The history records it.

## Problem management

- **Create a problem** from an incident via *Create problem*. It is linked to the incident right away. Only agents create problems; the sidebar shows open **problems** with a count.
- **Fields:** *root cause*, *workaround* and **known error** (root cause and workaround are known, the permanent fix is still pending).
- **Affected incidents** are attached via *Link → causes*. There agents see “Root cause known” with the workaround at the top and can use it as a reply with one click.
- **Inform incidents:** posts the same reply in all open affected incidents, e.g. once the fix is deployed.

## Change management

Ticket type **Change** (agents only), with its own section in the ticket:

- **Kinds:**
  - **Normal:** needs approval.
  - **Standard:** pre-approved routine from a template, no approval.
  - **Emergency:** implement immediately, approval afterwards.
- **Fields:** reason, risk, affected services and devices, planned start and end, implementation, backout and test plan.
- **Flow:** Draft → Awaiting approval → Approved/Rejected → Scheduled → Implementing → Review → Closed. The ticket status follows automatically. Missing required information is named at each step.
- **Approval (CAB):** approvers and rule (“one approval is enough” or “everyone must approve”) under *Administration → Change*. Approvers get an email and decide in the ticket (with a comment) or via the **My approvals** view. Every decision is in the history. After a rejection the change can be reworked and submitted again. Approvers need not be admins or agents of the project: they see the approval box in the ticket and decide there; the phase then moves on by itself. With it they see the change plan read-only (kind, risk, time window, affected services and devices, reason, implementation, backout and test plan) – also after their decision, but no internal notes and nothing to edit.
- **Standard change templates** (e.g. firmware update) under *Administration → Change*, applied in the change with one click.
- **Closing:** outcome “Successful”, “With issues” or “Rolled back”. For the latter two a post-implementation review is required.
- **Change calendar** in the sidebar: monthly view of all planned changes, overlapping time windows are marked red.

## Knowledge base

*Knowledge base* in the sidebar; for users it is called *Help & knowledge*. In the tab bar on phones it is just *Knowledge*.

- **Articles** with title, category and formatted content. Visibility **internal** (only the project's people) or **public** (everyone signed in).
- **Per project:** every article belongs to a project (e.g. IT or Facilities).
  - **Public** articles are read and commented on by everyone signed in, **internal** ones only by the project's people and admins – not in search, page tree, categories or images either.
  - **Create, edit, move, delete**, versions, feedback and marking comments as done: only the project's people (and admins) – also for public articles. So IT does not change facilities' articles and vice versa.
  - **Subpages inherit the project** of their parent page. Moving a page below a page of another project takes it there with its subpages (you need to work on both projects for this). You change the project of a top-level page in the editor; its subpages follow.
  - Working on several projects, you choose the project for a new article; in the list, chips filter by project.
  - Articles from before the update belong to the **default project** (*Administration → Projects*).
- **Editor:** edit in the final look with a toolbar: headings, bold/italic/underline/strikethrough, bulleted list, numbered list, checklist, quote, code block, info panel (note, tip, warning), table, divider, link (also to tickets like `IT-42` or articles `KB-3`), emoji and images (other files under *Attachments*, see below). Images go in via Ctrl+V, drag & drop or button, with size and caption. Markdown shortcuts while typing (`# `, `- `, `1. `, `[] `, `> `, ```` ``` ````, `---`), keyboard shortcuts (Ctrl+B/I/U/K/E/S). Pasting from Word or web pages keeps headings, lists, tables and links; images from external addresses are not taken over. The browser keeps unsaved changes as a draft. Stored as plain Markdown-style text, never HTML.
- **Table of contents** in the article view from three headings on.
- **Attachments:** attach PDFs, Word, Excel and other files in the editor under *Attachments* (button *Attach file* or drag them in), up to 20 per article. They are listed below the article for download – on a PC, on phones and in print (as a list). Whoever may read the article may download its attachments; files are always downloaded, never opened in the browser. Search also finds file names, the article list shows a paperclip with the number. Attachments belong to the article, not to a version: restoring an old version leaves them unchanged. Uploaded but unsaved files expire after two days (at once on *Cancel*).
- **Versions:** every save is a version (with an optional change note). *Version n · History* on the article lists all versions; two of them can be compared word by word (removed red, added green), older ones viewed and restored – this creates a new version, the history stays complete.
- **Templates:** “New article” starts with a choice: blank page, how-to, troubleshooting (FAQ), checklist, known error or a template of your own. Create your own templates in the editor with *Save as template* and manage them under *Knowledge → Templates*.
- **Page tree:** articles can sit below other articles (*Located under* in the editor, *Subpage* on the article, on a PC by dragging in the page tree; *New folder* creates a collection page without text of its own), at any depth. The start page shows the tree and recently changed articles; each article shows its path, the tree on the left (on phones behind *Pages*) and its subpages. Users only see public pages; a public page below an internal one moves up a level for them. Deleting moves subpages up one level. Moving creates no new version.
- **Print / PDF:** own print layout (title, path, date and content only; no breaks inside images, tables or info panels). With subpages you get one document with a table of contents, each page starting on a new sheet. Choose “Save as PDF” in the print dialog.
- **"Was this article helpful?"** 👍/👎 below every article, on desktop and phone: one vote per account, clicking again withdraws it. After 👎 people can briefly say what was missing – only agents see that (*Feedback* on the article). Agents see the rating in the article list; the *Needs rework* filter shows articles with 👎 votes, most first. After reworking, *Reset rating* sets the votes back to zero; the notes are kept as earlier feedback.
- **Comments:** anyone who can see an article can comment on it (including users on public articles). The author and last editor get an email, the project's people mark comments as done, your own can be deleted. The article list shows open comments.
- **Search** in title and content, title matches first; filter by category. Read count per article for agents.
- **Suggestions when reporting:** as a user types the summary in the “Create ticket” dialog, matching public articles appear (“Maybe this already helps”). They open without losing the report.
- **From a ticket:** *Knowledge article* in a ticket creates a draft with description, last reply and, for problems, root cause and workaround. Remove personal details before publishing. The ticket history links to the article.
- **Known errors:** tab with all problems marked as known error, including the workaround.
- **Import** <sup>Admin</sup> from Confluence or the knowledge base of Zammad, Zendesk, Freshdesk, GLPI and Znuny/OTRS: see [Importing knowledge articles](#importing-knowledge-articles).
- **Example articles:** *Examples* (agents) takes over ready sample articles – “How to report a problem well”, “Setting up VPN”, “Adding a printer”, “Changing or forgetting your password”, “Setting up an out-of-office reply” – in German or English. They are created **internal**: adapt the details in square brackets, then make them public.

## Portal for users

Users opening the start page land in the **portal** (`/portal`) – sign-in required.

- **Top:** greeting and a search across the service catalog's offerings and the public guides of all departments.
- **My requests:** three counters – *Active*, *Waiting for you* (status “Waiting”: IT replied or asked a question) and *Done* – and the latest own requests. A click on a counter opens exactly the counted own requests (on the computer and on the phone); the list's status filter has the option *Active* for this.
- **Departments:** every project with “Show in the portal” as a tile with symbol, colour, short description and the number of offerings and guides.
- **Department page** (`/portal/<project>`, e.g. `/portal/hm`): optional notice at the top (e.g. an emergency number), the department's offerings, **Report something else** (the ticket lands in this project) and the most recently updated public articles (frequent questions) on the right.
- **Setup** <sup>admin</sup>: in the project dialog under *In the portal* – show yes/no, short description, notice, symbol, colour and order. After the update all projects are shown; adding a symbol and short description is worth it.
- **Start page for users** (*Administration → Tickets → General*): *Portal* (default) or *My requests* as before. Only applies when the start page is opened directly – links from emails always lead straight to the ticket, approval or article. **Agents and admins** always land at the tickets; they reach the portal via *Portal* in the sidebar.
- **Phone:** in the app the portal is the first tab, next to *Requests* (the other way round if *My requests* is chosen as start page); the department page's *Report something else* leads to the report form with the project preselected.

## Service catalog

Standard requests with their own form, e.g. “New employee”, “Software request” or “Access to a network drive”. Every offering belongs to a **project**; requests from it land there.

- **Who maintains the catalog:** admins under *Administration → Service catalog*, and the **lead and deputy** of a project via *Service catalog → Manage catalog* – they see and change only the offerings of their own project. Other agents of the project may not change the catalog.
- **Grouped by project:** the overview shows the offerings per project (alphabetically). Offerings from before projects appear under **Not yet assigned to a project** (users see “More offerings” there). They are still offered – requests land in the default project – but are **not moved automatically**: the admin opens them and chooses the project. Offerings of an archived project appear there too. Offerings of a project deleted earlier are switched off and assigned to no project; a new project with the same key never takes them over.
- **Form:** fields of type text, multi-line, choice, check box or date, each optionally required. The answers appear neatly in the ticket description (type *Request*).
- **Request a service** in the sidebar shows all offers as tiles to users and agents.
- **Approval (optional):** per offer you decide who has to agree and whether one approval is enough or everybody has to agree. You add approvers via the people search; they can be people without the agent role, such as managers; they then only see the requests they decide on. They get an email and find open decisions under **My approvals**.
- **Result:** the decision is added to the ticket as a reply, so the customer also gets it by email. A rejection closes the request.
- **Text stays as approved:** while the approval runs and after it is granted, the customer can no longer change title and description – otherwise something else would be approved than carried out. Additions go into a comment; agents can still correct the text.
- **Take over examples (admins):** *Examples* creates typical offers with a ready form – new employee, employee leaving, install software, access to a drive or folder, order hardware, Wi-Fi for guests, distribution list or shared mailbox – in German or English. They start **switched off** and without a project: choose the project, check fields and approvers, then switch them on.

## Devices & services

A lean register of IT equipment and services (CI register), for agents only: *Devices & services* in the sidebar.

- **Entries** with name (e.g. `PC-0001`), kind (workstation, server, network, printer, phone/mobile, service, application, other), status (in operation, in maintenance, retired), location, user or owner, IP address, serial number, vendor, model and description. Search covers all details; retired entries are hidden by default.
- **In a ticket** you link affected devices and services in the *Devices & services* section. This works for all ticket types, including changes (affected services) and problems. A number on the entry shows that more open tickets exist for it.
- **History per entry:** all tickets for a device or service at a glance, e.g. to spot recurring faults.
- **CSV import** (administrators) from your inventory tool: first line = column names (including name/hostname, type, location, IP address, serial number, vendor, model, user, status). Separator `;`, `,` or tab. Existing entries with the same name are updated.
- **Deleting** is for administrators only, and only possible while no tickets are linked. After that, set the entry to “retired”; the history is kept.

## Satisfaction survey

Switch it on under *Administration → Tickets → General → Satisfaction survey* (default: off).

- **In the “Resolved” email** the customer gets five links from “very satisfied” to “very dissatisfied”. One click is enough, no sign-in needed. On the page they can still change the stars and optionally write a comment. Request participants get no links.
- **In the ticket** signed-in customers can rate as well. Agents see the rating and comment at the top of the ticket; changes of the stars appear in the history.
- **Security:** each link contains a random token; only its hash is stored. The link is valid for a configurable number of days (default 14) and only shows the ticket key and title. If the ticket is reopened and resolved again, there is a new survey and the old link expires.
- **Results** under *Reports → Satisfaction*: average, response rate, distribution of stars, values per agent and the latest comments. Problems and changes are not surveyed.

## On a smartphone

On phones Helfi.Space opens automatically in its own app-like interface (under `/m`). Tablets and computers keep the familiar view.

- **Tab bar at the bottom:** *My work* (agents) or *Portal* and *Requests* (users, see [Portal](#portal-for-users)), *Tickets* (agents), the round **＋** button, *Knowledge* and *Me*. Pages slide in like in an app; go back with the button, a swipe from the left edge or the back key. Pull lists down to refresh.
- **Report (＋):** report a problem with title, description, **Take photo** or **File**; agents also choose project, type and priority (as on the PC). While you type the title, Helfi.Space suggests matching knowledge articles. If there is a service catalog, its offerings appear as large tiles next to it – with all field types, required fields and approval. An unsent draft is kept until the tab is closed.
- **Ticket:** comments like a chat, reply bar at the bottom with photos and files; agents add the history (status, assignments …) via *All* – the phone remembers the choice. Agents also write internal notes, use templates, change status, assignee, priority, type and participants, link tickets and approve requests. Title and description can be changed by agents and by the customer.
- **Knowledge:** search, categories, *Recently viewed*, *Most read* and the page tree to browse. Articles with a table of contents, sideways-scrolling tables and comments. Articles are edited on the PC (the app shows the note *Editing works on a computer.*). Users only see public articles.
- **Me:** name, email and password (local accounts), language, **passkeys** (Face ID, fingerprint), **two-factor authentication** right on the phone (secret key to copy and an *Open in authenticator app* button instead of a QR code, the QR code stays available for a second device; then the recovery codes to copy or share), what's new and *Desktop view*.
- **Install as an app:** iPhone/iPad: in Safari *Share* → *Add to Home Screen*. Android: in Chrome ⋮ → *Install app* (or the button under *Me → Install app*). Helfi.Space then starts full screen with its own icon; a small service worker keeps only the program files ready and shows a notice page without a connection. New versions arrive automatically ("New version – Reload").
- **Switching:** in the phone browser, *Me → Desktop view* switches to the familiar view for good, *Phone view* in the user menu switches back. Pages that only exist on the PC (administration, reports, board …) open in the desktop view there.
- **Installed as an app**, Helfi.Space always stays in the phone view – without an address bar there would be no way back. There is no *Desktop view* switch, the original email and images (attachments, pictures in replies and knowledge articles) open in a window inside the app, and every desktop address (old link, SSO sign-in, a desktop view chosen earlier) leads back into the app; pages that only exist on the PC lead to the start page.
- **Privacy:** photos are uploaded without location data: camera photos (JPEG) are always re-encoded on the phone, which drops metadata such as the location (EXIF/GPS); large pictures (over 2560 px) are also downscaled. Pictures the browser cannot read (e.g. HEIC) are uploaded unchanged. Ticket data, attachments and server responses are **not** cached on the device (`Cache-Control: no-store`, knowledge-base images included) – only the program files. Unsent drafts belong to the account and are deleted on sign-out, when the session expires and when another account signs in; the server deletes unsent uploads after a day. Nothing is loaded from the internet.

The desktop view stays usable on narrow screens too (menu as a drawer, lists as cards, full-screen dialogs).

## Emojis

In comments, descriptions and reply templates:

- **🙂 button** in the toolbar of the comment field (in other text fields at the bottom right): picker with search (English and German, e.g. "thumbs" or "printer"), groups and "Recently used".
- **While typing:** `:thu` suggests 👍 (arrow keys, Enter or Tab to accept, Esc to close). A complete short name such as `:tada:` turns into 🎉 right away. Times like `12:30` and addresses are left alone.
- **Classic smileys** are converted while typing as soon as a space follows (or when sending): `:)` → 🙂, `;)` → 😉, `:D` → 😄, `:(` → 🙁, `:P` → 😛, `:O` → 😮, `<3` → ❤️, `(y)` → 👍. Only when they stand alone, so `C:)` stays as it is. **Ctrl+Z** undoes the conversion right away.
- Emojis are shown with the operating system's emoji font; nothing is loaded from the internet. They arrive in emails as usual.

## Reply templates

For replies that are always the same (e.g. "Please restart your computer"):

- **Insert:** click **Template** in the comment box, type to search, press Enter or click to insert. The text goes to the cursor position and can still be edited before saving. Works for replies and internal notes. Only agents see templates.
- **Placeholders:** `{customer}`, `{ticket}`, `{title}`, `{agent}` (German `{kunde}`, `{titel}`, `{bearbeiter}`) are replaced when inserting. Older templates with `{reporter}` or `{melder}` keep working.
- **Create:**
  - Write a text in the comment box and choose **Save as template**.
  - Admins manage templates for everyone under *Administration → Reply templates*. Optionally such a template belongs to a **project**: then only its agents see it, and only in its tickets. Without a project it is for everyone.
  - **Project lead and deputy** maintain the shared templates of **their** project themselves – in the *profile* under *Reply templates of my projects* or right in the ticket with *Save as template* → *Shared for the project*. Templates for all projects stay with the admins; component leads and the other agents only use them. Whoever hands over the lead or whose project is archived loses the right at once.
  - Every agent manages personal templates in their *profile*; only they can see them.
- **Take over examples:** under *Administration → Reply templates*, *Examples* creates ten frequent replies for everyone (confirm receipt, more details needed, please restart, password reset, arrange remote session, waiting for vendor, hardware ordered, known outage, solved – please confirm, closing without reply) with placeholders, in German (formal) or English. Existing ones with the same title are skipped.

## Reports

*Reports* (visible to all agents) shows who worked on and resolved how many tickets:

- **Period:** last 7, 30 or 90 days, this year or a custom range; optionally one project.
- **Key figures:** created, resolved, currently open.
- **Charts:**
  - "Resolved per agent"
  - "Created and resolved" per day, per week from 93 days; hover to see the values
- **Table per agent**, sortable by every column and downloadable as CSV (text starting with `=`, `+`, `-` or `@` gets a leading `'` so Excel does not run it as a formula):
  - **Resolved:** set to "Resolved" by that person (according to history)
  - **Open assigned:** current state
  - **Worked on:** tickets with an own change or comment
  - **Replies and internal notes**
  - **Avg. resolution time:** from "created" to "resolved"
- **By component** (once components are used): tickets created in the period, how many are open, and average resolution time; a click opens the filtered list
- **ITIL key figures** for the same period:
  - **Service quality:** resolved requests and incidents, resolved at first contact (at most one reply from IT, the customer did not have to write again afterwards, never reopened), reopen rate, major incidents. IT's own tickets are not counted.
  - **SLA compliance** for response and resolution, overall and per priority (when SLAs are switched on)
  - **Changes per month:** kinds, rejected, outcomes, success rate and share of emergency changes
  - **Problems:** new, resolved, open, known errors
  - **Satisfaction** (when the survey is switched on)

## Keyboard shortcuts

`?` shows all shortcuts in the UI. They never fire while typing in a field.

| Where | Key | Action |
|---|---|---|
| everywhere | `c` | create ticket |
| | `/` | search |
| | `g` then `b` / `i` / `m` | board / all tickets / my work |
| ticket | `i` | assign to me |
| | `a` | choose assignee |
| | `m` | comment |
| | `e` | edit title |
| | `l` | edit labels |
| | `.` | actions with search (status, priority, type, template …) |
| | `Ctrl` + `Enter` | save comment |
| lists | `j` / `k` | next / previous ticket |
| | `o` / `Enter` | open selected ticket |
| | `x` | select the highlighted ticket (multi-select) |

`Enter` on a focused link or button activates it. `Enter` only opens the row highlighted with `j`/`k` when the focus is not on a control.

## Import from another ticket system

*Administration → Import*

Helfi.Space takes over tickets with comments and attachments from

- **Zammad** (REST API, access token),
- **Znuny / OTRS** (web service via the Generic Interface),
- **GLPI** (REST API `apirest.php`, GLPI 9.5 to 11),
- **Zendesk** (email and API token),
- **Freshdesk** (API key),
- **Jira** (cloud via REST API v3, Server/Data Center via v2), service management projects included,
- a **CSV file** – an export from any other system (e.g. osTicket, ServiceNow, Excel lists).

Credentials are not stored; they are only used for the running import. A CSV file stays in memory for at most two hours.

1. **Choose the source and connect:**
   - **Zammad:** address and access token (in Zammad under *Profile → Token Access*, permission `ticket.agent`), alternatively user name and password. The account needs read access to the groups.
   - **Znuny / OTRS:** once in Znuny, import the bundled example `GenericTicketConnectorREST` under *Admin → Web Services → Add web service*. In Helfi.Space enter the full web service URL, e.g. `https://tickets.example.local/otrs/nph-genericinterface.pl/Webservice/GenericTicketConnectorREST` (Znuny 7: `/znuny/` instead of `/otrs/`), plus login and password of an agent with read access to the queues. Newer (`POST /Ticket/Search`) and older web services (`GET /Ticket`) both work.
   - **GLPI:** enable the REST API in GLPI under *Setup → General → API*. Address up to and including `apirest.php` (e.g. `https://glpi.example.local/apirest.php`) and the account's personal token (*Settings → remote access key*), alternatively user name and password; an application token only if an API client with one is set up in GLPI. Entities become projects; followups and tasks become comments (private ones stay internal), solutions public comments, the category a label. Deleted tickets (trash) are left out.
   - **Zendesk:** address (`https://example.zendesk.com`), email and API token (*Admin Center → Apps and integrations → APIs → Zendesk API*). With an administrator account the incremental export also brings archived tickets, otherwise only the normal ticket list. Groups become projects, tags labels; private comments stay internal.
   - **Freshdesk:** address (`https://example.freshdesk.com`) and API key from the profile. Groups become projects, private notes stay internal. Freshdesk's list returns at most 30,000 tickets; for more, add a CSV export. Custom statuses (number 6 and up) appear as "Status 6" … and are mapped by hand.
   - **Jira:** cloud with address, email and API token; Server/Data Center with address and personal access token, alternatively user name and password.
   - **CSV file:** upload it (separator `;`, `,` or tab, UTF-8 or Excel encoding, at most 50 MB) and map the columns. Recognised columns (e.g. "Subject", "Status", "Email", "Created") are prefilled; only the title is required. A *project / queue* column spreads the tickets over several projects. Dates like `02.01.2026 09:05` or `2026-01-02 09:05` are recognised.
   - With an internal certificate, enter your own certification authority (PEM).
2. **Select projects** (groups in Zammad, Zendesk and Freshdesk, queues in Znuny, entities in GLPI, projects or values of the project column) and choose which Helfi.Space project they go into. If the project does not exist, it is created.
3. **Map:** distribute the source system's statuses and types over the four statuses and types of Helfi.Space. Suggestions are prefilled, e.g. "pending reminder" / "Waiting for customer" → Waiting, "closed successful" → Done, "Incident" / "Bug" → Incident.
4. **Import:** progress is shown. The import can be cancelled.

What is taken over:

- Title, description (as text, HTML mails are converted), type, status, priority, labels (Zammad tags), due date, created and resolved date
- **Comments:** in Zammad, Znuny and Zendesk the first article or comment visible to the customer is the description, all further ones become comments. Internal notes (Zammad "internal", Znuny "not visible for customer", internal comments from service desk projects and comments with restricted visibility) stay internal. From CSV: a *comments* column becomes one internal note.
- **Attachments** up to the chosen size. Files of an internal note are attached to that note and stay internal. In Jira, files belong to the issue, not to a comment: a file only becomes public when the description or a public comment shows it or the customer uploaded it; if only an internal comment shows it, or it is unclear (and there are internal comments), it stays internal. Small embedded images (logos in signatures) and the HTML part of mails are skipped.

How numbers and people are handled:

- **Numbers:** `SUP-123` stays `SUP-123`, Zammad `#31011` becomes e.g. `SD-31011`. Very long numbers (date based, e.g. `2025030110000071` from Znuny) and numbers already taken get the next free one; so do numbers that belonged to a ticket moved elsewhere since. The old number appears in the history ("imported"). New tickets continue after the highest number.
- **People** are matched by email address. Customers without an account become email contacts, and if the person later signs in via AD or SSO, the tickets belong to them. Assignees are only assigned if they work on the target project in Helfi.Space (admins or the project's people; by email, login or a unique name), otherwise their name appears in the history – so add agents to the project before importing. Cloud systems may withhold email addresses depending on privacy settings; then only the name is taken over.

Also:

- **No emails** are sent.
- **Protection against misuse (SSRF):** the import never connects to local addresses (`127.x`, `::1`), link-local addresses (`169.254.x.x`, e.g. metadata services of cloud servers) or multicast – not even via a name or a redirect pointing there. Systems in your own network (`10.x`, `172.16–31.x`, `192.168.x`) are reachable. If the source system really runs on the same machine and is only reachable via `127.0.0.1`, `HELFI_IMPORT_ALLOW_LOCAL=1` in the `.env` lifts the block.
- Before every import starts, Helfi.Space creates a backup (`helfi-vor-import-….sqlite`).
- **Repeatable:** a second run updates tickets that have changed in the source system since (the state from there wins; the changed fields appear in the history). Unchanged ones stay as they were edited in Helfi.Space. New comments and attachments are added, nothing is duplicated. So you can do a trial import before the switch and import once more on the cut-over day. For CSV files use the same *name of the source*; without a number column a row is recognised by title, creation date and customer.

### Importing knowledge articles

At the top of the import page set *What to import?* to **Knowledge articles**. The sources are then:

- **Confluence** – Cloud (address like `https://example.atlassian.net/wiki`, email and API token) or Data Center/Server (personal access token, alternatively user and password). A space is one choice; the **page tree** is kept. All pages come in as **internal**, because Confluence permissions cannot be mapped to "everyone signed in".
- **Confluence export file** – for installations that are already switched off or not reachable from here: in Confluence *Space tools → Content tools → Export → HTML* and upload the ZIP file (variant *Export file (ZIP)*, up to 2 GB, changeable with `HELFI_IMPORT_MAX_ZIP_MB` in `.env`). Several spaces in one file work too. Page tree, pictures, attachments, links and rendered macros (info panels, code, expand sections, tasks) are taken over. The file is deleted after the import, after two hours at the latest. A newer export of the same space updates changed pages.
- **Zammad** – knowledge base with the same credentials as for the ticket import. Published answers become public, internal ones stay internal; with several languages you pick one.
- **Zendesk** – Help Center. Articles for everyone or signed-in users become public, those for agents only internal; with several languages you pick one.
- **Freshdesk** – solutions. Folders for all or signed-in users become public, all others internal.
- **GLPI** – knowledge base; FAQ entries become public, all others internal.
- **Znuny / OTRS** – FAQ module through its own web service `GenericFAQConnectorREST` (import the included example once in Znuny under *Admin → Web services*). Through this interface Znuny only hands out **public** FAQ entries.

How it works:

1. **Connect** – credentials are not stored.
2. **Choose spaces:** spaces (Confluence) or top-level categories (all others) with the number of articles; for each the **target project** of the knowledge base. Subcategories become the *category* of the article (e.g. "Hardware / Monitors").
3. **Options:** take over drafts (as internal articles; archived ones always stay out), take over attachments, maximum file size.
4. **Import** – with progress, can be cancelled; afterwards *Go to the knowledge base* opens the project.

What is taken over:

- **Text** with headings, lists, checklists, tables, code, links and info panels – converted like pasting into the editor, stored as plain text (no HTML). Scripts and foreign formatting are dropped.
- **Pictures in the text** are downloaded and stored, but only from the source system itself (for Freshdesk also from its file servers), never from other addresses.
- **Attachments** (PDFs, documents …) become attachments of the article, up to 20 per article; what could not be taken over is noted below the article.
- **Links** between imported articles point to the new articles afterwards; links to pages not imported point to the old address or become text.
- **Confluence macros:** info, note, tip and warning panels become info panels, code macros code blocks, expand sections are shown expanded, task lists become checklists. Table of contents, page tree and attachment macros are dropped (those exist here anyway); all others appear as a visible note "Confluence macro … not imported" in the text.
- **Origin:** creation and change dates from the source; the first version carries the note "Imported from … (author)".
- Comments and ratings from the source system do not come along. No emails are sent, a backup is created before the start.
- **Repeatable:** a second run creates nothing twice. Articles changed in the source system get a new version (the history stays); unchanged ones stay as they were edited here. Nothing is deleted.

---

## Updates

### With a container manager (recommended)

**Dockhand**, **Watchtower** or **Tugtainer** detect new images of `ghcr.io/soleil0815/helfi.space.ticket:latest` and update the container. Recommendation: schedule updates **at night**. Helfi.Space backs up the database itself when a new version starts (`data/backups/helfi-vor-<version>-….sqlite`) and migrates it afterwards.

### Manually

```sh
./update.sh            # latest version
./update.sh 1.2.0      # specific version (recorded in .env)
./update.sh -y         # no prompts
./update.sh --cleanup  # list leftovers from earlier updates and delete them after confirmation
```

`update.sh` remembers the running version and pulls the new one. If the bundled `docker-compose.yml` is newer, it replaces the old one and keeps it as `docker-compose.yml.alt-<date>-<time>`. Then it starts the container and waits for the health check. If the new version does not start, it asks and restarts the previous version with the matching database backup (automatically with `-y`). It does not unpack or build anything. It runs with `/bin/sh`, on a Synology too. Messages are in German if the locale is German (e.g. `LANG=de_DE.UTF-8`), otherwise in English.

- **`docker compose up` fails** (e.g. invalid `docker-compose.yml`): `update.sh` reports an error, restores `.env` and `docker-compose.yml` and exits with code 1. If there is a previous version, it first asks whether to start it again (automatically with `-y`).
- **Still starting:** if the new version is still "starting" after `HELFI_UPDATE_WAIT` (e.g. database migration on large databases), `update.sh` asks whether to wait once more (automatically once with `-y`).
- **Going back:** afterwards `.env` holds the previous version again. If `update.sh` does not restore the database, it says so explicitly, e.g. if the backups are not readable for this user (then `sudo ./update.sh -y`) or if there is no backup or only an incomplete one (then the database has not been migrated yet). Only real backup files are restored; `update.sh` never follows links (symlinks) in the data directory and always creates the restored database anew, readable by the owner only.
- **Text after a value in `.env`:** up to version 1.11, `env.example` had the explanation in the same line as the value (`# HELFI_SECURE_COOKIES=true cookies over HTTPS only …`). Removing only the `#` made the whole sentence the value. `update.sh` reports such lines by number and name (never the value) and changes nothing; Helfi.Space uses the default for them, logs a warning and shows it in the administration. Fix: leave only the value, e.g. `HELFI_SECURE_COOKIES=true`, and restart the container.

### Notice about new versions

If you do not update automatically, Helfi.Space itself tells you about a new version: once a day the server asks GitHub for the latest release – a plain request without any data about the installation. If there is a newer version, **admins** see *Version … is available* at the top of the administration with a link to what is new and the command to update (in the phone app under *Me*); in the sidebar a dot marks *Administration*. *Skip this version* hides the notice until the next version.

- If `.env` pins a version (`HELFI_VERSION=1.51.1`), the notice says so: `./update.sh` enters the new number itself; without `update.sh` change the line.
- Switch off (e.g. without internet): *Administration → System → New versions*. There also *Check now* and the state of the last check. If GitHub is not reachable, no notice appears at the top – only there and in the diagnosis package does it say that the last check failed.
- If the server needs a proxy for the internet: add `HTTPS_PROXY=http://proxy.firma.local:3128` and `NODE_USE_ENV_PROXY=1` to `.env`.

### Cleaning up

Over time, older backup copies of `docker-compose.yml` and loaded image files from the release pile up in the folder. `./update.sh --cleanup` lists these files and only deletes them after confirmation (no prompt with `-y`). The newest `docker-compose.yml.alt-…` is kept.

Only files on this fixed list are deleted:

- older `docker-compose.yml.alt-…`
- `helfi-<version>[-s<n>][-amd64|-arm64].tar[.gz]` (also image files of security updates such as `helfi-1.36.0-s1-amd64.tar.gz`)
- temporary files of aborted runs older than one hour
- a `docker-compose.yml.neu` that has already been taken over

Never touched: `data/`, backups, `.env`, `docker-compose.yml`, folders, links and files mounted into a container.

### Pinning a version and going back

1. Set `HELFI_VERSION=1.1.0` in `.env` (instead of `latest`).
2. If the newer version has already migrated the database, the older one will not start. It then tells you in the log which backup fits. In that case:
   ```sh
   docker compose down
   cp data/helfi.sqlite data/helfi.sqlite.neu
   cp data/backups/helfi-vor-1.2.0-<date>.sqlite data/helfi.sqlite
   rm -f data/helfi.sqlite-wal data/helfi.sqlite-shm
   docker compose up -d
   ```
   If the backup is already packed (`….sqlite.gz`, after a day), unpack instead of `cp`: `gunzip -c data/backups/helfi-vor-1.2.0-<date>.sqlite.gz > data/helfi.sqlite`

### Without internet

Every release contains the image file (`helfi-<version>-amd64.tar.gz` or `-arm64`). Copy it to the server and run:

```sh
./update.sh --offline helfi-1.2.0-amd64.tar.gz 1.2.0
```

A relative path to the image file is taken from the current folder. Without a version, `update.sh` takes the version from the image and records it in `.env`; if it cannot be determined, it aborts without changing anything.

### Verify the origin (optional)

Every release is signed with build provenance: the image and the image files provably come from the CI run of this repository. Check with the GitHub CLI:

```sh
gh attestation verify oci://ghcr.io/soleil0815/helfi.space.ticket:1.2.0 --owner soleil0815
gh attestation verify helfi-1.2.0-amd64.tar.gz --owner soleil0815
```

The image files can also be checked against the release checksums with `sha256sum -c SHA256SUMS`.

### Your own changes to docker-compose.yml

`update.sh` only replaces `docker-compose.yml` if it is unchanged. If you have customized it (e.g. a different data path), it stays as it is. The new version is then placed next to it as `docker-compose.yml.neu`. After a failed update, `update.sh` restores the previous version, its database backup and the old `docker-compose.yml`. It also records the old version in `.env`, so Watchtower or Dockhand do not immediately pull the broken one again.

More variables for `update.sh`: `HELFI_UPDATE_WAIT` (time to wait for startup, default 120 seconds) and `HELFI_IMAGE_REPO` (your own registry). They are set on the command line, not in `.env`, e.g. `HELFI_UPDATE_WAIT=300 ./update.sh`. For your own registry, `image:` in `docker-compose.yml` must be changed too; the file then counts as customized and is no longer replaced automatically.

### Notice "docker-compose.yml is outdated"

The file has a version number (`HELFI_COMPOSE_VERSION`). If a new program version needs a newer file, Helfi.Space shows admins a notice. `./update.sh` takes over the new file automatically, or you download it from the release.

---

## Backup

- Automatic: daily, before every version change, before deleting a project and before every import starts, in `data/backups/`. If deleting a project is refused (e.g. last project), no backup is created.
- **Packed:** backups are stored as `helfi-….sqlite.gz`, typically only a third to a tenth of the size. Each packed file is unpacked and compared with the original before it is renamed. Exception: the backup before a version change (`helfi-vor-<version>-….sqlite`) stays unpacked for a day, because `./update.sh` restores exactly this file if the new version does not start; afterwards the daily backup packs it. Unpacked backups from older versions are packed once in the background after startup, the original is removed only after the packed file has been checked.
- Restoring by hand: `gunzip -c data/backups/helfi-….sqlite.gz > data/helfi.sqlite` (with the container stopped, remove `helfi.sqlite-wal`/`-shm` first). `gzip` is available on every Linux.
- Each backup is first written as `….part` and only renamed once complete. A `.part` file left behind after a crash is never used and is removed by the next clean-up after one hour.
- Manual: *Administration → System → Back up now*. That page also lists all backups with kind, date, size and the total space used; single backups can be deleted.
- **Download:** every backup there can be downloaded as a ZIP file with ⤓, *Back up and download* does both in one step. The ZIP contains the database (`helfi.sqlite`, much smaller when packed) and an `INFO.txt` with restore instructions. Sign-in sessions are removed from it (otherwise the file would let anyone take over every signed-in session) – after restoring, everyone signs in again; during the download a cleaned copy briefly sits in the backup folder (if there is not enough free space for it, Helfi.Space refuses the download with a message instead of filling the disk). On the server, too, Helfi.Space stores sessions only as a hash, so backups contain no usable sign-ins. Backups over 4 GB are delivered as ZIP64. Attachments and `secret.key` are left out on purpose: the key would decrypt the stored passwords. On the same installation the ZIP is enough to restore; a new installation also needs `secret.key` from the Docker host. Admins only, every download is logged.
- **Back up as well:** the whole `data/` folder, including `secret.key`. Without this file, stored passwords (service account, mailbox, SSO) and 2FA keys can no longer be decrypted. Helfi.Space then does not start and says so in the log. Alternatively set `HELFI_SECRET` (at least 16 characters) in `.env`, but right at setup: switching between `secret.key` and `HELFI_SECRET` later makes stored data unreadable.
- The backups in `data/backups/` only contain the database. Attachments (`data/attachments/`) and `secret.key` live next to it. So always back up the whole `data/` folder to another drive.
- **Search index:** `data/search.sqlite` is not backed up – it is derived from the tickets. After restoring a backup (or if the file is missing) Helfi.Space notices this at startup and rebuilds it in the background ([How big can it get?](#how-big-can-it-get)).
- **Retention:** *Administration → System → Backups to keep* (default 10, 1–100). The number applies per kind: daily, manual, before version change, before project deletion and before import. Older ones are deleted, at least the newest of each kind always stays. For daily backups the number equals the days they reach back (10 = 10 days); in total the folder can hold up to five times as many files. Cleanup runs when saving, at startup and after every backup. `HELFI_BACKUP_KEEP_DAYS` is no longer used.

## Locked out? (emergency access)

Try the normal ways first, in this order:

| Situation | Way out |
|---|---|
| AD unreachable | Sign in with the **local emergency admin** from the initial setup. |
| SSO redirects right away and fails | `https://…/login?local=1` opens the normal sign-in page. |
| Phone with the authenticator lost | Sign in with a **recovery code**, or another admin resets 2FA under *Users*. |
| Password forgotten | *Forgot password* on the sign-in page – for admins only if *Sign-in & security → Registration* is set to "all local accounts" and mail goes out. |
| AD admin lost the admin group | The emergency admin or another admin gives the role back under *Users*. |
| Too many failed attempts | Wait 15 minutes or `docker compose restart helfi`. |

If none of that helps, there is the **emergency command** on the Docker host (in the folder with `docker-compose.yml`):

```sh
docker compose exec helfi helfi-admin list             # show local admin accounts
docker compose exec helfi helfi-admin reset admin      # new password, 2FA off, sessions ended
docker compose exec helfi helfi-admin create notfall   # create a new local admin
```

- `reset` asks for the new password twice without echo (at least 10 characters). With `--generate` it creates a random password and shows it once; without `--keep-2fa` the authenticator app and the passkeys of the account are removed, with `--keep-2fa` two-factor sign-in stays set up. A deactivated account becomes active again, pending "forgot password" links of the account expire. Then sign in at `/login?local=1` and set up 2FA again.
- `create` adds a local admin (`--name "First Last"`, `--email address`), e.g. if the emergency admin was deleted.
- Without a terminal (script, scheduler) pass the password on standard input: `printf '%s\n' "$PW" | docker compose exec -T helfi helfi-admin reset admin --password-stdin`.
- The command only works on **local** accounts. AD and SSO accounts are managed there.
- **Security:** it is only reachable with a shell on the Docker host – whoever has that can read the data folder anyway. It does not work over the network. It runs as `PUID`/`PGID`, never as root. Every use is listed under *Administration → System → Emergency access* (which also shows the commands for `reset` and `create`) and emailed to all admins with an email address.

## Diagnosis package

*Administration → System → Download diagnosis package* (or without the web interface: `docker compose exec helfi helfi-admin diagnose > diagnose.md`)

An anonymous text file about the state of the installation to pass on with questions or errors – to support or an AI assistant. *Preview* shows exactly what it contains.

- **Contents:** version and system, environment variables that are set (values only for harmless ones), database (size, schema, integrity check, counts), all settings, state of the services (mailbox, AI, import, backups, passkeys), admin warnings, error overview and log.
- **Log:** the last 1000 lines since the start and the saved warnings/errors from `data/logs/helfi.log` (at most 2 × 1 MB, survives restarts).
- **Anonymous:** names, user names, email and IP addresses, host names, domains and AD paths become placeholders (`<person-3>`, `<ip-5 private>`, `<host-1>` …), always the same within one package. Free-text settings only as "set"/"empty", passwords and keys only whether set. Ticket contents, subjects, comments and attachments are never included.
- **Stays current:** new settings appear automatically, new features register their state via `ctx.diagnostics.register()`. A test fills every free-text setting with a test value and checks that none of them appears in the package.

## Privacy: record of processing activities

*Administration → Privacy* creates the document required by Art. 30 GDPR for the ticket system – to print, sign and present in an audit.

- **Provided by Helfi.Space:** stored data with storage periods, connected systems (AD, SSO, email, AI, check for new versions) and protective measures – always matching the current settings. Weak points are stated too, e.g. missing HTTPS or an AI model on someone else's server.
- **Added by you:** controller, management, data protection officer, purposes, legal basis, erasure periods with reasons, service providers, your own measures. There are general suggestions for purposes, legal basis and erasure periods. They are not legal advice and should be checked.
- **Tickets are never deleted:** the document says so openly; the reason (evidence of the work done, traceability after incidents) is entered as a suggestion.
- **Keep version:** freezes the state with number, date, person and checksum. Kept versions cannot be changed or deleted. The signed copy (PDF, JPEG, PNG, at most 20 MB) is stored with it as a scan.
- **Notice about changes:** if an important setting or detail differs from the last version, the page says what has changed and that a new version is due.
- **Backup:** the versions are in the database, the scans in `data/privacy/` – so back up the whole `data/` folder as always.

## Security

- Two-factor sign-in per RFC 6238. Each code is valid only once; after 5 failed attempts sign-in starts over. The key is stored encrypted, recovery codes only as a scrypt hash with its own salt per code.
- Passwords of local accounts are stored with scrypt. Stored credentials (service account, mailbox, SSO) are encrypted with AES-256-GCM and never sent to the browser.
- First-time setup is only possible with the setup code from the container log.
- After several wrong passwords, sign-in is slowed down; for AD accounts an attempt already counts before the AD answers, so many simultaneous attempts cannot get around the limit. Session cookies are `HttpOnly` and `SameSite`, plus CSRF protection and a strict Content Security Policy. A Permissions-Policy switches off browser features Helfi.Space does not need (camera, microphone, location and others); only writing to the clipboard, sharing and full screen for its own page stay allowed.
- Empty passwords are never passed to the AD, because an anonymous bind would otherwise count as a sign-in. Input in LDAP filters is escaped.
- The container runs without root rights (`PUID`/`PGID`, 0 is not allowed), with a read-only program part, without extra Linux capabilities and with `no-new-privileges` (see `docker-compose.yml`). Files in `data/` are readable only by this user.
- Attachments are served as downloads (only images are shown directly), so uploaded files never run in the context of Helfi.Space.
- Stored passwords stay bound to their connection: anyone who changes server, port, encryption, service account or user, issuer or client ID for AD, IMAP, SMTP or SSO, weakens the certificate check (including “Fetched certificate” → “System certificate authorities”) or stores a different AD certificate, must enter the password or secret again in the same step, otherwise nothing is saved. This way a stored secret never goes to a different server. Connection tests with a changed server or a weakened check do not send the stored password either.
- Disabled accounts get the same message at sign-in as for a wrong password.
- The image contains only what runs: no Node package tools (npm, yarn, corepack), and only the database driver binary for its own platform. Every release is checked with Trivy before publishing; in addition, the CI checks the published image every day and opens an issue as soon as fixable vulnerabilities (high/critical) appear – the security update on patch day (below) brings the fix.
- **Security update on patch day:** once a month on the second Tuesday (like Microsoft's Patch Tuesday, the same day in all programs) GitHub rebuilds the last published version with the newest base image of the same Node line, updated Alpine packages and npm security fixes without version jumps, tests it on amd64 and arm64 and checks it with Trivy. Only if everything passes is it published as **`<version>-s<n>`** (e.g. `1.36.0-s1`: same program, only new packages) and as `latest`; if nothing changed, nothing happens. Container managers and `./update.sh` pick it up like any version. In addition the daily image scan starts it **right away** as soon as the published `latest` has a fixable HIGH/CRITICAL vulnerability – no waiting for patch day; if the fix is not available yet, nothing changes and the next daily scan tries again. By hand at any time: *Actions → Security update → Run workflow*.
- **Time-limited exception instead of a standstill:** if a fixable vulnerability (high/critical) has no usable update yet – e.g. the fixed Node version has no image yet – it does not stop releases right away. From the day it is first seen a time limit applies: **critical 7 days, high 14 days**. Until then it shows as a warning, afterwards it stops releases again. The limits are listed in the issue labelled `vuln-grace`, kept up to date by CI, the security update and the daily scan. Longer only with a reason: a line in `.github/vuln-exceptions.tsv` (at most 30 days ahead, via pull request). Secrets in the image (keys, passwords) are never excepted. The last release step creates the GitHub release as a draft first, uploads and checks the files and then publishes it – during GitHub disturbances it retries for about 15 minutes.
- **ZAP scan in the code audit:** once a month, one week before patch day, GitHub starts the program in a throwaway container with test data and lets [ZAP](https://www.zaproxy.org/) crawl and attack it without login (passive and active scan, never against real servers). The code audit the day after checks every finding against the code and fixes confirmed vulnerabilities before patch day. It does not run for normal pull requests.
- **Found a vulnerability?** Please do not open a public issue, report it confidentially – see [SECURITY.md](SECURITY.md).

## Development

```sh
npm install
npm run dev                  # http://localhost:8080, data in ./data
npm test                     # unit, API and update.sh tests
sudo scripts/test-samba-ad.sh && HELFI_TEST_LDAP_HOST=dc01.firma.local npm run test:integration
```

Rebuild the manual (after changes in `docs/manual/`): `npm install --no-save playwright && npx playwright install chromium && node scripts/build-manual.mjs`.

Regenerate the screenshots for README and manual (on every visible change, so the pictures match the version): `node scripts/screenshots.mjs` – starts a demo server with sample data and writes all pictures in both languages to `docs/images/` and `docs/manual/img/`; single pictures with `--only=board,ticket`, one language with `--lang=en`. Rebuild the manual afterwards. A test checks that every picture in the manual and README comes from the script.

Structure: `src/` server (Express, better-sqlite3), `public/` UI (plain JavaScript without a build step), `src/i18n.js` and `public/js/i18n.js` for the texts (de/en).

What's new: `src/news.json`, per version items for `all`, `agent` or `admin` (de/en). New items go into an entry with `"version": ""` (create it at the top if there is none) – a number is never filled in by hand: at release, `scripts/news-versions.mjs` assigns each item, based on the release tags, to the version it was first shipped with; new items get the version being built. So nothing needs to be done after a release. Users see the items once after the update, all versions are listed under *What's new*.

Releases: *Actions → CI → Run workflow*, branch `main`, choose `patch`, `minor` or `major` under "Release". The version counts up by itself (highest tag + 1), no need to edit `package.json`. CI tests, builds the images for amd64 and arm64 natively, scans for vulnerabilities and only then creates the tag, images and GitHub release. The tag is set before the image tags and so reserves the number: if a later step fails, *Re-run failed jobs* picks up the same number again (only as long as there is no GitHub release for it yet); a new release run counts on instead, and the reserved number stays skipped. A published image tag is never overwritten with another image. This is the only way to a release: a manually pushed tag starts nothing. Only one release runs at a time; exactly the scanned image (same digest) is published. The base image is pinned by digest; the security update on patch day builds with the newest digest of the same Node line.

Economical CI: pull requests always run the tests; the AD integration test only when sign-in/AD code, dependencies or the workflows changed, image build and vulnerability scan only when not only documentation changed (`.github/scripts/changes.sh`). A new push to the same PR cancels the older run. After a merge to `main` only the image is built (keeps the build cache warm) – a release runs all checks again anyway. Every job has a time limit.

## Support

Admins see a box “Enjoying Helfi.Space? A coffee makes my day.” with the button **Buy me a coffee** (opens Buy Me a Coffee in a new tab) at the bottom of the sidebar, at the top of *Administration → System* and in the phone app under *Me*. Users and agents do not see it.

## License

Copyright (C) 2026 soleil0815

Helfi.Space is licensed under the **GNU Affero General Public License v3.0 or later** (AGPL-3.0-or-later) – see [LICENSE](LICENSE).

In short (only the license text is binding):

- You may use Helfi.Space free of charge, also in a company, and adapt it.
- Whoever **modifies Helfi.Space and makes it available to others** – as a download or **even only as a service over the network** (e.g. hosted for customers) – must publish the complete source code of their version under the same license. A closed, paid variant may not be made from it.
- Every running instance therefore shows a **Source code** link (sidebar, sign-in page, on phones under *Me*). Whoever runs a modified version sets `HELFI_SOURCE_URL` in `.env` to their own source code.
- Notices of the author and the license must not be removed.

Versions up to and including 1.29.2 were released under the MIT license; it continues to apply to them.

Fonts: Inter and IBM Plex Mono (SIL Open Font License, `public/fonts/OFL.txt`) – shipped with the program, nothing is loaded from the internet. On Apple devices Helfi.Space shows the system font, elsewhere Inter.
