<p align="center"><img src="public/logo.svg" width="72" alt=""></p>

# Helfi.Space

[English](README.md) · **Deutsch** · [helfi.space](https://helfi.space)

Ein schlankes Ticketsystem für IT-Abteilungen und Institute, auf Deutsch und Englisch. Helfi.Space läuft als ein einzelner Docker-Container mit SQLite.

> **Für den eigenen Einsatz gebaut – Nutzung in eigener Verantwortung.** Ich habe Helfi.Space in erster Linie für mich selbst entwickelt, weil ich genau so ein Programm in meiner eigenen Umgebung einsetzen wollte. Ich nutze es selbst im Betrieb; Fehler fallen mir dadurch meist schnell auf und werden zügig behoben. Wenn du Helfi.Space ebenfalls einsetzen möchtest: gern – aber in eigener Verantwortung. Es gibt keine Gewährleistung und keine Haftung (Abschnitte 15 und 16 der [Lizenz](LICENSE)). Probier es zuerst in einer Testumgebung aus und leg Sicherungen an. Fehlerberichte und Verbesserungsvorschläge sind willkommen – am besten als [Issue](https://github.com/soleil0815/helfi.space.ticket/issues); Sicherheitslücken bitte nicht öffentlich, sondern wie in [SECURITY.md](SECURITY.md) beschrieben melden. Support oder feste Antwortzeiten kann ich nicht zusagen.

![Board mit Tickets in vier Spalten](docs/images/board-de.png)

- **Active Directory** (Windows Server oder Samba AD): Anmeldung mit Windows-Konten, Rollen über AD-Gruppen (auch verschachtelt), **LDAPS-Zertifikat per Knopfdruck abrufen**
- **Single Sign-on** über OpenID Connect: Microsoft Entra ID, ADFS, Keycloak, Authentik …
- **E-Mail → Ticket:** Ein Postfach wird per IMAP abgerufen, neue Mails werden zu Tickets und Antworten landen im passenden Ticket. Kunden bekommen Antworten per E-Mail.
- **Übersichtlich:** Seitenleiste mit Warteschlangen (offen, mir zugewiesen, wartet auf mich, nicht zugewiesen, wartet auf Kunden, kürzlich erledigt, alle) samt Live-Zahlen, Zusammenfassung je Projekt, Board mit Drag & Drop, Ticketliste mit Filtern und Seiten (50/100/250/500 pro Seite; bei einer Suche die besten 5000 Treffer), Ticketansicht mit Details, Kommentaren, internen Notizen, Anhängen und Verlauf
- **Umzug leicht gemacht:** Import aus **Zammad**, **Znuny/OTRS**, **GLPI**, **Zendesk**, **Freshdesk**, **Jira** (Cloud, Server/Data Center) oder einer **CSV-Datei** – mit Kommentaren, internen Notizen und Anhängen; Ticketnummern bleiben erhalten, ein zweiter Lauf ergänzt nur Neues.
- **Formatierte Antworten:** eine Werkzeugleiste über dem Kommentarfeld (Ticket, Wissensartikel, Handy) mit KI, fett/kursiv, Listen, Zitat, Code, Link, Bild, Emoji, @-Erwähnung und vorformulierten Antworten – formatiert beim Schreiben, formatiert in der Mail
- **Screenshots einfügen:** Bilder aus der Zwischenablage mit Strg+V direkt in Kommentar, Beschreibung oder „Ticket erstellen“. In internen Notizen bleiben sie intern.
- **IT-Service-Management nach ITIL** (alles optional): Verknüpfungen und Unteraufgaben, Auswirkung/Dringlichkeit und Major Incidents, Service Level, Probleme und bekannte Fehler, Change-Management mit Genehmigung und Kalender, Wissensdatenbank, Servicekatalog mit Formularen und Genehmigung, Geräte & Dienste, Zufriedenheitsumfrage und Kennzahlen
- **Suche mit Treffern beim Tippen** – mit Fundstelle, Tastatursteuerung und den zuletzt geöffneten Tickets, am PC und auf dem Handy
- **Gespeicherte Filter und eigene Warteschlangen:** Filter der Ticketliste unter einem Namen speichern – persönlich oder vom Admin für alle Bearbeiter freigegeben, in der Seitenleiste mit Anzahl, auf dem Handy als Chip
- **Komponenten mit Zuständigkeit:** Projekte in Bereiche wie „VPN & Fernzugriff“ oder „Drucker & Scanner“ aufteilen, je mit verantwortlicher Person und Vertretung (zur Info). Neue Tickets und Mails werden über Schlagwörter oder den Absender der richtigen Komponente und dem richtigen Projekt zugeordnet; zugewiesen wird nie automatisch – mit fertigen Beispielen für IT, Haustechnik und Verwaltung
- **Zusammenarbeit im Team:** **@-Erwähnungen** in Antworten und internen Notizen (mit Mail und Ansicht „Erwähnt mich“), Anfrage-Teilnehmer, Antwortvorlagen, **Mehrfachauswahl** (Status, Zuweisung, Kommentar oder Verknüpfung für viele Tickets auf einmal), **Verknüpfen mit Suche und Vorschlägen** (mögliche Ursachen, ähnliche Tickets)
- **KI-Unterstützung (optional, jede Funktion einzeln schaltbar):** Zusammenfassung, Antwortvorschlag, Umformulieren, Hilfe beim Schreiben von Wissensartikeln, Erkennen der Komponente und von Duplikaten (mit Trefferquote) mit einem eigenen Modell (Ollama, LM Studio, vLLM …) oder einem beliebigen OpenAI-kompatiblen Dienst – nur Vorschläge, nichts wird automatisch verschickt
- **Handy-App:** eigene, app-artige Oberfläche unter `/m`, als App installierbar, mit Fotos, Vorlagen, Erwähnungen und 2FA-Einrichtung
- **Selbstregistrierung und „Kennwort vergessen“** für lokale Konten (Selbstregistrierung standardmäßig aus, „Kennwort vergessen“ standardmäßig für Benutzer-Konten), optional nur für bestimmte Domänen und mit Freigabe
- **Automatische Abmeldung bei Inaktivität,** für Admins und Zugriffe von außen strenger einstellbar, mit „Noch da?“-Hinweis
- **Wissensartikel mit 👍/👎-Bewertung** und Rückmeldungen, was gefehlt hat – Artikel, die eine Überarbeitung brauchen, auf einen Blick
- **Rollen:** Administrator (darf alles und richtet alles ein) und Benutzer (sieht nur seine eigenen Anfragen). **Wer Tickets bearbeitet, steht im Projekt:** Leitung, Vertretung, Bearbeiter-Gruppe aus AD/SSO und einzelne Personen – wer nur für die Haustechnik zuständig ist, sieht keine IT-Tickets ([Projektrechte](#projektrechte)).
- **Zwei-Faktor-Anmeldung (TOTP):** Im internen Netz reicht das Kennwort, von außen ist der Code aus einer Authenticator-App Pflicht – einstellbar je Rolle.
- **Passkeys:** Anmelden per Face ID, Touch ID, Windows Hello oder Geräte-PIN statt Kennwort und Code – für lokale und Active-Directory-Konten, am Desktop und in der Handy-App.
- **Lokaler Notfall-Admin:** Er wird bei der Ersteinrichtung angelegt und funktioniert auch, wenn das AD nicht erreichbar ist.
- **Dunkelmodus:** Unten in der Seitenleiste unter *Design* zwischen *System* (Standard, folgt dem Gerät), *Hell* und *Dunkel* wählen – am Handy unter *Ich → Design*. Die Wahl gilt für das Konto auf allen Geräten, auch mit eigener Firmenfarbe.
- **Neuigkeiten:** Nach einem Update zeigt Helfi.Space jedem einmal, was sich für ihn geändert hat; alle Versionen stehen im Benutzermenü unter *Neuigkeiten*.
- Automatische Sicherungen täglich und vor jedem Update

![Ticketansicht mit Kommentaren, interner Notiz und Details](docs/images/ticket-de.png)

**Handbuch (PDF):** [Deutsch](docs/Handbuch.pdf) · [English](docs/Manual.en.pdf) – für Benutzer, Bearbeiter und Administratoren.

## Wie groß darf es werden?

Helfi.Space ist nicht nur etwas für ein kleines Team. Alle Daten liegen in einer SQLite-Datei – kein eigener Datenbankserver, den man einrichten, pflegen und aktualisieren muss – und eine Sicherung ist eine Kopie dieser Datei. Ein Ticketsystem liest viel mehr, als es schreibt, und genau das kann SQLite sehr gut.

Gemessen mit dem Lasttest in diesem Repository: 100.000 Tickets mit 300.000 Antworten in fünf Projekten, auf einem kleinen Rechner mit **2 CPU-Kernen und 8 GB RAM**:

| Ein Klick, sonst arbeitet niemand | Median | langsamste 5 % |
|---|---|---|
| Ticket öffnen, Antwort schreiben | 4 ms | 7 ms |
| Warteschlange eines Projekts, meine offenen Tickets, Zähler in der Seitenleiste | 4–7 ms | 23 ms |
| Volltextsuche | 0,1–0,15 s | 0,17 s |

| Bearbeiter gleichzeitig (jeder klickt im Schnitt alle 10 s) | Median | langsamste 5 % |
|---|---|---|
| 50 | 7 ms | 0,17 s |
| 100 | 6 ms | 0,18 s |
| 200 | 4 ms | 0,13 s |
| 400 | 5 ms | 0,37 s |

Bei 400 Bearbeitern stauen sich die Suchen (die langsamsten 5 % der Suchen brauchen 1,6 s); alles andere bleibt unter 0,04 s. Klicken alle Bearbeiter ohne jede Pause, beantwortet dieser Rechner rund 80 Anfragen pro Sekunde.

- **Suche in eigenen Threads:** Der Volltextindex liegt in einer eigenen Datei `search.sqlite` neben `helfi.sqlite`. Ein Hilfsthread hält ihn aktuell, ein zweiter beantwortet die Suchen – so hält keins von beiden die übrigen Anfragen auf. Der Index wird aus den Tickets abgeleitet: Er gehört nicht in die Sicherungen und wird bei Bedarf von selbst im Hintergrund neu aufgebaut (fehlt er oder wurde eine Sicherung zurückgespielt) – 100.000 Tickets in unter einer Minute. Bis er fertig ist, findet eine Suche weniger.
- **Grenzen:** Helfi.Space läuft auf einem Server, nicht als Cluster. Fällt der Server aus, steht Helfi.Space, bis er wieder läuft oder die Sicherung zurückgespielt ist – also den Ordner `data/` oder die ganze VM sichern (z. B. mit Proxmox). Der Ordner `data/` muss auf einer lokalen Platte liegen, nicht auf einer Netzwerkfreigabe (NFS/SMB): SQLite braucht zuverlässiges Sperren von Dateien.
- **Hardware:** Ein schnellerer Prozessor hilft mehr als mehr Kerne. Es sollte genug RAM da sein, dass Datenbank und Index im Cache bleiben (bei 100.000 Tickets zusammen etwa 1,1 GB).
- **Selbst messen:** `npm ci && node scripts/loadtest.mjs --tickets=20000` in einer Kopie des Repositorys – am besten auf einem Testrechner, der Test nutzt den ganzen Prozessor. Er baut in einem temporären Ordner eine Wegwerf-Instanz mit erzeugten Tickets auf und fasst nie eine echte Installation an; die Optionen (Zahl der Tickets, Bearbeiter, Pause zwischen den Klicks) stehen oben im Skript.

---

## Installation

Voraussetzung: Docker mit Compose (Linux-Server, Synology, …).

```sh
mkdir helfi && cd helfi
# docker-compose.yml, env.example und update.sh aus dem neuesten Release herunterladen
cp env.example .env
nano .env            # mindestens HELFI_BASE_URL anpassen
docker compose up -d
docker compose logs helfi   # zeigt den Einrichtungscode
```

Dann `HELFI_BASE_URL` im Browser öffnen. Der Einrichtungsassistent fragt nach dem **Einrichtungscode** aus dem Protokoll und legt den **lokalen Administrator** und das erste Projekt an. Danach geht es direkt zur AD-Einrichtung.

Auf dem Host liegen nur vier Dinge:

| | |
|---|---|
| `docker-compose.yml` | bleibt bei Updates in der Regel gleich |
| `update.sh` | Update von Hand (optional, bei Container-Verwaltung nicht nötig) |
| `.env` | deine Einstellungen (Adresse, Port, Version, PUID/PGID) |
| `data/` | Datenbank, Anhänge, Sicherungen, Schlüsseldatei |

**Synology:** In der `.env` `PUID`/`PGID` auf deinen Benutzer setzen (z. B. `1026`/`100`, siehe `id` per SSH), damit die Dateien in `data/` dir gehören.

### HTTPS (empfohlen)

Helfi.Space selbst spricht HTTP auf Port 8080. Für den Betrieb gehört ein Reverse-Proxy mit HTTPS davor (Synology-Reverse-Proxy, Nginx Proxy Manager, Caddy, Traefik …). Danach `HELFI_BASE_URL=https://helfi.firma.local` setzen. Cookies werden dann automatisch als `Secure` markiert.

Damit die Bremse gegen Kennwort-Raten die echte Client-Adresse sieht, trägst du in der `.env` die Adresse des Proxys ein, z. B. `HELFI_TRUST_PROXY=10.0.10.5`. Mehrere Angaben trennst du mit Komma, z. B. `loopback, 10.0.10.5`. Ohne diesen Eintrag glaubt Helfi.Space `X-Forwarded-For` nur vom eigenen Rechner (`loopback`), weil sich die Angabe sonst fälschen ließe. Werte wie `true` oder eine Zahl (Anzahl der Proxys) werden mit einer Warnung im Protokoll ignoriert; dann gilt ebenfalls `loopback`. Schickt ein einzeln eingetragener Proxy (Adresse, kein Bereich) eine Anfrage ohne `X-Forwarded-For`, ist das Gerät dahinter unbekannt – sie zählt dann als von außen (2FA nach der Regel für außen).

Beispiel Caddy:

```
helfi.firma.local {
    reverse_proxy 10.0.10.20:8080
}
```

**Von `http://` auf `https://` umleiten:** Viele Proxys (z. B. der Synology-Reverse-Proxy) können für eigene Adressen nicht selbst umleiten. Das übernimmt Helfi.Space: Sobald die `https://`-Adresse aus `HELFI_BASE_URL` einmal per HTTPS über den eingetragenen Proxy (`HELFI_TRUST_PROXY`) aufgerufen wurde – unter genau diesem Namen und mit nur einem Wert in `X-Forwarded-Proto`; der Proxy muss dafür den öffentlichen Namen im `Host`-Header oder in `X-Forwarded-Host` weitergeben –, antwortet Helfi.Space auf Anfragen, die der Proxy per HTTP weiterreicht (`X-Forwarded-Proto: http`, ersatzweise `X-Forwarded-Port: 80`), mit einer dauerhaften Umleitung dorthin (301, bei Formularen 308). Das merkt es sich im Datenordner (`https-hosts.txt`); ein Proxy ganz ohne HTTPS wird so nie ins Leere umgeleitet. `HELFI_FORCE_HTTPS=1` leitet sofort um, `0` nie. Steht in `HELFI_BASE_URL` kein `https://`, eine IP-Adresse oder `localhost`, leitet Helfi.Space nie um und sendet kein HSTS. Catalytix und AssetLotse verhalten sich genauso. Das Ziel kommt nie aus der Anfrage, eine Umleitung auf fremde Seiten ist also nicht möglich. Ohne diesen Header (direkter Zugriff auf Port 8080, Docker-Healthcheck) ändert sich nichts. Dafür im Proxy eine zweite Regel für **HTTP, Port 80** auf denselben Container anlegen. Bei der Synology:

1. *Systemsteuerung → Anmeldeportal → Erweitert → Reverse-Proxy → Erstellen.*
2. Quelle: Protokoll **HTTP**, Hostname wie bei der HTTPS-Regel, Port **80**.
3. Ziel: genau wie bei der HTTPS-Regel (Protokoll HTTP, Rechner, Port 8080). `X-Forwarded-Proto` setzt die Synology selbst.
4. **Let's Encrypt prüfen:** Port 80 bleibt am Router offen. Danach unter *Systemsteuerung → Sicherheit → Zertifikat* das Zertifikat einmal erneuern. Klappt das nicht, die HTTP-Regel wieder löschen – das bestehende Zertifikat bleibt gültig.

**HSTS** (`max-age` ein Jahr, nur diese Adresse – ohne Subdomains) sendet Helfi.Space nur, wenn es selbst von HTTP auf HTTPS umleiten musste, also hinter einem Proxy, der das nicht kann (z. B. Synology). Ein Proxy, der selbst umleitet (Nginx Proxy Manager mit „Force SSL“), behält seinen eigenen HSTS-Header – es entsteht nie ein zweiter, den Prüfer wie das Mozilla HTTP Observatory oder hstspreload.org als Fehler werten. `HELFI_FORCE_HTTPS=1` sendet HSTS immer, `HELFI_HSTS=off` nie. `HELFI_HSTS=preload` sendet HSTS immer (nicht erst nach einer Umleitung) und mit `includeSubDomains; preload` für die Preload-Liste der Browser – nur setzen, wenn wirklich alle Subdomains dauerhaft HTTPS sprechen. „Immer“ heißt in beiden Fällen: auf jede Anfrage, die der eingetragene Proxy als HTTPS meldet, und nur, solange die Umleitung nicht abgeschaltet ist (`HELFI_FORCE_HTTPS` nicht `0`) und `HELFI_BASE_URL` mit `https://` und einem Namen eingetragen ist (keine IP-Adresse, nicht `localhost`).

---

## Aufbau der Administration

*Administration* ist nach Themen gegliedert (am Handy als Auswahlliste mit denselben Gruppen):

| Gruppe | Bereiche |
|---|---|
| **Organisation** | Projekte (mit Standardprojekt), Komponenten, Benutzer |
| **Tickets** | Allgemein (Benutzer dürfen Tickets anlegen, Startseite für Benutzer, Erinnerung an Projektverantwortliche, Zufriedenheitsumfrage), Service Level, Change, Servicekatalog, Antwortvorlagen |
| **E-Mail** | Posteingang (Abruf, Eingangsprojekt, Absender-Regeln, Schutz vor Mail-Schleifen), Postausgang (Versand, Benachrichtigungen) |
| **Anmeldung & Sicherheit** | Active Directory, Single Sign-on, Zwei-Faktor & Sitzungen, Registrierung |
| **Erscheinungsbild** | Name, Sprache & Design (inkl. Anmeldeseite) |
| **System** | KI, Import, Datenschutz (Verzeichnis von Verarbeitungstätigkeiten), System (Info, Sicherungen, Notfallzugang) |

Alte Adressen aus Lesezeichen (`/admin/general`, `/admin/security`, `/admin/mail`) führen an die neue Stelle.

## Erscheinungsbild (Corporate Design)

*Administration → Erscheinungsbild → Name, Sprache & Design*:

- **Logo** als PNG oder SVG (höchstens 512 KB). Es ersetzt das Logo in der Kopfzeile, auf der Anmeldeseite und im Browser-Tab. SVGs mit Skripten oder Verweisen auf fremde Inhalte werden abgelehnt. Das Logo liegt im Datenordner unter `brand/` und wird mitgesichert.
- **Titel neben dem Logo** lässt sich ausblenden, wenn das Logo den Namen schon enthält.
- **Hauptfarbe** für Knöpfe, Links und Markierungen. Die Seite zeigt den Kontrast zu Weiß an und warnt unter 4,5:1, weil Schrift auf Knöpfen dann schlecht lesbar ist.
- **Kopfzeile** hell oder in der Hauptfarbe. Bei sehr hellen Farben wird die Schrift dort automatisch dunkel.
- Eine Vorschau zeigt die Wirkung vor dem Speichern; *Auf Standard zurücksetzen* stellt alles wieder her.

## Anmeldeseite anpassen

*Administration → Erscheinungsbild → Name, Sprache & Design → Anmeldeseite*: eigene Überschrift (z. B. „Hilfecenter“), Begrüßungstext auf Deutsch und optional Englisch, z. B. wie man Hilfe bekommt, und eine eigene Bezeichnung für das Anmeldefeld („Windows-Anmeldename“). Nur Text: `**fett**`, Links und Mailadressen werden automatisch anklickbar, HTML wird nie ausgeführt. Eine Vorschau zeigt das Ergebnis sofort.

## KI-Unterstützung (optional)

*Administration → KI* (standardmäßig aus)

Bearbeiter lassen sich Tickets zusammenfassen und Antworten vorschlagen, glätten, kürzen oder übersetzen. Alles ist nur ein **Vorschlag**: Nichts wird automatisch gesendet oder gespeichert, Anfragende sehen davon nichts. Einzige Ausnahme, wenn ausdrücklich so eingestellt: *Komponente erkennen* im Modus *Automatisch zuordnen*.

- **Jede OpenAI-kompatible Schnittstelle:** Ollama, LM Studio, vLLM, aber auch Cloud-Anbieter. Eingetragen werden Adresse (Ollama: `http://<host>:11434/v1`) und optional ein API-Schlüssel (verschlüsselt gespeichert, nur an diese Adresse geschickt). **Die installierten Modelle werden automatisch abgerufen** und stehen in einer Auswahlliste – bei Ollama mit Parameterzahl, Quantisierung und Größe, Cloud-Modelle in einer eigenen Gruppe; Embedding-Modelle (können nicht antworten) sind ausgeblendet. Liefert ein Server keine Liste, lässt sich der Name über *Anderes Modell eingeben …* frei eintragen. *Testen* prüft die Verbindung.
- **Empfehlung für den Echtbetrieb: selbst hosten.** Mit einem Modell im eigenen Netz verlassen Ticketinhalte das Haus nicht. Für brauchbares Deutsch eignen sich Modelle ab etwa 8–14 Mrd. Parametern (z. B. Qwen3, Mistral, gpt-oss:20b); mit Grafikkarte kommen Antworten in Sekunden. Cloud-Modelle (auch Ollamas `…-cloud`-Modelle) schicken Namen, Beschreibungen und Antworten zum Anbieter – die Einstellungsseite weist darauf hin; ob das zulässig ist, ist eine Datenschutzfrage.
- **Was die KI bekommt:** Titel, Beschreibung und öffentliche Kommentare (neueste zuerst, gekürzt auf eine einstellbare Länge). Interne Notizen nur, wenn eingeschaltet; Anhänge nie. Das Protokoll enthält nur Ticketnummer, Aufgabe, Modell und Dauer – keine Inhalte.
- **Reasoning-Modelle** (z. B. gpt-oss): Das „Nachdenken“ ist auf *niedrig* gestellt (schneller) und wird aus der Antwort entfernt.
- Nur der Server spricht das Modell an; der Browser lädt weiterhin nichts von außen. Pro Bearbeiter sind die Aufrufe begrenzt.
- **Wissensartikel** (Funktion standardmäßig an): Im Artikel-Editor ist *KI* der erste Knopf. Er wirkt auf die Markierung oder den ganzen Artikel und lässt die Formatierung stehen – glätten, kürzen, Schritt-für-Schritt-Anleitung aus Stichpunkten, übersetzen, Titel und Kategorie vorschlagen. Bei einem Artikel aus einem Ticket schreibt die KI auf Wunsch einen Entwurf (Problem – Ursache – Lösung) ohne persönliche Angaben. *Rückgängig* holt den vorherigen Text zurück.
- **Funktionen einzeln schalten:** *Zusammenfassung*, *Antwortvorschlag* und *Umformulieren* und *Wissensartikel* (standardmäßig an) sowie *Komponente erkennen* und *Duplikate erkennen* (standardmäßig aus). Ausgeschaltete Funktionen erscheinen nirgends.
- **Komponente erkennen:** Für neue Tickets, bei denen keine [Komponenten](#komponenten)-Regel passt, wählt die KI im Hintergrund aus der Liste der Komponenten (mit Beschreibung und Schlagwörtern) – oder meldet „passt nicht“. Zwei Arten:
  - *Vorschlagen* (Standard): Im Ticket steht „KI schlägt vor: VPN & Fernzugriff – Übernehmen / Verwerfen“ (Handy: unter *Alle Details*). Übernehmen setzt die Komponente und gibt das Ticket wie die Regeln an die verantwortliche Person.
  - *Automatisch zuordnen*: Die Komponente wird direkt gesetzt; im Verlauf steht „von KI“ mit dem Modell.
  - Die **Trefferquote** steht auf der KI-Seite, z. B. „87 % (52 von 60 übernommen)“: übernommene und automatisch gesetzte, die niemand geändert hat, gegen korrigierte und verworfene.
  - Mit einem Cloud-Modell gehen dafür Titel und Beschreibung jedes neuen Tickets ohne Regel-Treffer an den Anbieter – die Seite weist darauf hin.
- **Duplikate erkennen** (standardmäßig aus): Für ein neues Ticket sucht Helfi.Space zuerst ohne KI per Volltext ähnliche **offene** Tickets desselben Projekts aus den letzten 30 Tagen (höchstens 8). Nur wenn es welche gibt, prüft die KI, ob das neue Ticket dasselbe Problem meldet. Bearbeiter sehen dann im Ticket „Mögliches Duplikat von IT-12 – Begründung“ mit **Als Duplikat schließen** (öffnet den Dialog mit eingetragenem Original) und **Kein Duplikat** – auch auf dem Handy. Geschlossen wird nie automatisch; Kunden sehen den Hinweis nicht, und er nennt nur Tickets, die der Betrachter selbst öffnen darf. Die Trefferquote steht auf der KI-Seite. Mit einem Cloud-Modell gehen dafür Titel und Beschreibung des neuen Tickets und der bis zu 8 möglichen Originale (je die ersten 1500 Zeichen) an den Anbieter.

## Selbstregistrierung und Kennwort vergessen

*Administration → Anmeldung & Sicherheit → Registrierung* (Registrierung standardmäßig aus)

Ohne AD oder SSO schreiben Externe einfach eine Mail und werden als E-Mail-Kontakt geführt; anmelden können sie sich damit nicht. Mit **Selbstregistrierung** legen sie sich über „Konto erstellen“ auf der Anmeldeseite selbst ein lokales Konto an (Rolle „Benutzer“) und sehen ihre Anfragen dann auch im Browser.

- **Bestätigung per Link:** Name, E-Mail-Adresse und Kennwort eingeben, dann kommt ein Link (24 Stunden gültig). Erst danach entsteht das Konto. Gibt es zur Adresse schon einen E-Mail-Kontakt, wird er zum Konto, mit allen bisherigen Anfragen. Unbestätigte Registrierungen verfallen von selbst.
- **Anmeldung** mit der E-Mail-Adresse als Benutzername. Die Adresse lässt sich danach nur von einem Admin ändern.
- **Erlaubte Mail-Domains** (optional, Subdomains eingeschlossen) und **Freigabe durch einen Admin** (optional: Admins bekommen eine Mail und geben das Konto unter *Benutzer* frei; die Person wird benachrichtigt).
- **Kennwort vergessen:** Link per Mail, 60 Minuten gültig und nur einmal nutzbar; danach sind alle Sitzungen beendet. Standardmäßig für lokale Konten mit der Rolle „Benutzer“, die in keinem Projekt mitarbeiten (Leitung, Vertretung und Bearbeiter eines Projekts bekommen dann keinen Link), wahlweise für alle lokalen Konten oder aus. Der Link erscheint nur, wenn es solche Konten gibt. Konten aus AD oder SSO ändern ihr Kennwort dort; die Zwei-Faktor-Anmeldung bleibt bestehen.
- **Neue E-Mail-Adresse im Profil** (andere lokale Konten): mit dem aktuellen Kennwort eintragen, dann kommt ein Link an die neue Adresse (24 Stunden gültig, nur einmal nutzbar). Erst wenn er geöffnet wird, gilt sie – vorher bleibt die alte, und Mails von der neuen Adresse werden niemandem zugeordnet; die alte Adresse erfährt per Mail davon. Ist die neue Adresse schon als E-Mail-Kontakt bekannt, gehen dessen Tickets dann ans Konto über. Ohne Mailversand ändert ein Admin die Adresse.
- **Voraussetzung** ist der E-Mail-Versand. Die Seite sagt nie, ob eine Adresse schon bekannt ist (die Person erfährt es per Mail). Anfragen pro IP und Adresse sind begrenzt, ein unsichtbares Feld hält einfache Bots ab; ein Captcha gibt es nicht, weil dafür etwas aus dem Internet geladen werden müsste.
- **Zwei-Faktor:** Ist 2FA von außen für alle Pflicht, die Ersteinrichtung aber nur im Firmennetz erlaubt, könnten sich Externe nie anmelden. Die Einstellungsseite weist darauf hin.

## Active Directory einrichten

*Administration → Active Directory*

1. **Domänencontroller** eintragen, und zwar mit dem Namen, der im Zertifikat steht (z. B. `dc01.firma.local`). Verschlüsselung: **LDAPS (636)** oder **StartTLS (389)**.
2. **Zertifikat abrufen** holt das Zertifikat direkt vom DC und zeigt den SHA-256-Fingerabdruck. Vergleiche ihn mit dem am Server und klicke dann **Zertifikat übernehmen**.
   - Windows: `certlm.msc` → Eigene Zertifikate → Zertifikat des DCs → Details → Fingerabdruck (SHA-256 über PowerShell: `Get-ChildItem Cert:\LocalMachine\My | Format-List Subject, @{n='SHA256';e={$_.GetCertHashString('SHA256')}}`)
   - Samba: `openssl x509 -in /var/lib/samba/private/tls/cert.pem -noout -fingerprint -sha256`
3. **Dienstkonto** eintragen, z. B. `svc-helfi@firma.local` (normales Domänenkonto, keine besonderen Rechte nötig). Ohne Dienstkonto sucht Helfi.Space mit dem Konto, das sich gerade anmeldet, und prüft das Kennwort danach noch einmal am gefundenen Konto (so führt der UPN eines anderen Kontos nie zur falschen Anmeldung).
4. **Admin-Gruppe** eintragen, z. B. `Helfi-Admins` (Prä-Windows-2000-Name (sAMAccountName) einer **Sicherheitsgruppe** oder vollständiger DN – Anzeigename, cn und Verteilergruppen zählen nicht; ein Name wird in der ganzen Domäne gesucht, die Gruppe darf also in einer anderen OU liegen als die Benutzer). Verschachtelte Gruppen werden berücksichtigt. Optional lässt sich über eine Gruppe „Zugelassene Benutzer“ einschränken, wer sich überhaupt anmelden darf (Admins und Mitglieder einer Projektgruppe dürfen immer). Wer welche Tickets bearbeitet, legst du im jeweiligen Projekt fest ([Projektrechte](#projektrechte)). Ist ein Gruppenname mehrdeutig, wird keine Rolle vergeben und das Protokoll meldet es – dann den vollständigen DN eintragen. Das gilt genauso für die Gruppe „Zugelassene Benutzer“ und die Bearbeiter-Gruppen der Projekte.
5. **Verbindung testen**, am besten mit einer Testanmeldung. Ist der Base-DN leer, wird er dabei aus dem AD übernommen. Gibt es eine Microsoft-Zertifizierungsstelle (AD CS), findet der Test sie und bietet an, sie mit zu übernehmen. Dann bleiben auch erneuerte DC-Zertifikate automatisch gültig.
6. **AD-Anmeldung aktivieren** und speichern.

Angemeldet wird mit `m.muster`, `FIRMA\m.muster` oder `m.muster@firma.local`. Benutzer werden bei der ersten Anmeldung angelegt. Ihre Rolle ergibt sich bei jeder Anmeldung aus den Gruppen, außer ein Admin hat sie unter *Benutzer* mit „Rolle fest“ gesperrt. Ändert ein Admin die Rolle von Hand, wird sie automatisch gesperrt. Zusätzlich kann jedes Projekt eine eigene **Bearbeiter-Gruppe** haben (siehe [Projektrechte](#projektrechte)); *Verbindung testen* zeigt auch diese Gruppen und bei der Testanmeldung die Projekte der Person.

**Gut zu wissen**

- Ein Windows-DC bietet LDAPS nur an, wenn er ein Zertifikat hat (AD CS oder manuell installiert, siehe [Domäne ohne LDAPS](#domäne-ohne-ldaps)). Samba AD erzeugt beim Einrichten selbst eines.
- Täglich prüft Helfi.Space, ob das hinterlegte Zertifikat noch passt und ob es bald abläuft. Probleme erscheinen als Hinweis für Admins. Nach einer Erneuerung am DC genügt erneut **Zertifikat abrufen**.
- **Teilnehmer aus dem AD vorschlagen** (Standard: an, braucht das Dienstkonto): siehe [Anfrage-Teilnehmer](#anfrage-teilnehmer).
- Lokale Konten haben Vorrang: Gibt es ein lokales Konto mit demselben Namen wie ein AD-Konto, gilt das lokale.
- Ist das AD nicht erreichbar, können sich lokale Konten (der Notfall-Admin) weiterhin anmelden.

### Domäne ohne LDAPS

Helfi.Space meldet per **LDAP-Bind** an (Benutzername und Kennwort gehen an den DC, der sie prüft) – kein NTLM, kein Kerberos, kein Computerkonto in der Domäne. Das geht mit jedem Active Directory (Windows Server 2003 bis 2025) und mit Samba AD. Unterschiedlich ist nur, ob der DC unverschlüsselte Anmeldungen zulässt:

| | ältere Windows-DCs | Windows Server 2025, gehärtete Domänen | Samba AD |
|---|---|---|---|
| **LDAPS / StartTLS** | geht | geht | geht |
| **Keine** (Port 389) | geht meist | oft abgelehnt („LDAP-Signatur erforderlich“) | abgelehnt (Standard) |

„Kein LDAPS“ heißt fast immer: Der DC hat kein Zertifikat. Eine eigene Zertifizierungsstelle ist nicht nötig – ein selbst ausgestelltes Zertifikat reicht, Helfi.Space vertraut mit *Abgerufenes Zertifikat* genau diesem einen. Auf dem Windows-DC in einer PowerShell als Administrator:

```powershell
New-SelfSignedCertificate -DnsName "dc01.firma.local" `
  -CertStoreLocation "Cert:\LocalMachine\My" `
  -TextExtension @("2.5.29.37={text}1.3.6.1.5.5.7.3.1") `
  -NotAfter (Get-Date).AddYears(5)
```

Danach in Helfi.Space **LDAPS** oder **StartTLS** wählen, *Zertifikat abrufen*, Fingerabdruck vergleichen, übernehmen und testen. Wird das Zertifikat erneuert, meldet das die tägliche Prüfung – dann einmal neu abrufen.

**Ganz ohne Verschlüsselung** (Einstellung *Keine*) geht es auch, solange der DC es zulässt (Windows: Richtlinie *Domänencontroller: Signaturanforderungen für LDAP-Server* auf „Keine“; Samba: `ldap server require strong auth = no`). Dann gehen aber alle Kennwörter im Klartext durchs Netz – nur zum Testen oder in einem abgeschotteten Netz.

## Zwei-Faktor-Anmeldung (2FA)

*Administration → Anmeldung & Sicherheit → Zwei-Faktor & Sitzungen*

Standard: **Im internen Netz reicht das Kennwort, von außen ist ein zweiter Faktor Pflicht.** Das ist ein 6-stelliger Code aus einer Authenticator-App wie Microsoft Authenticator, Google Authenticator, Aegis oder 2FAS. Die Pflicht lässt sich getrennt nach Rolle einstellen:

| Einstellung | Auswahl |
|---|---|
| Pflicht bei Anmeldung von außen | alle Benutzer (Standard) · Bearbeiter und Administratoren · nur Administratoren · niemand |
| Im internen Netz | keine Zwei-Faktor-Abfrage (Standard) · nur Administratoren · Bearbeiter und Administratoren · alle Benutzer |

Beispiel: Kunden ohne Code, Bearbeiter von außen mit Code, Administratoren immer mit Code. Wer vorher „immer“ oder „nie“ eingestellt hatte, behält das Verhalten.

- **Zugriffe vom Server selbst** (127.0.0.1) gelten nicht automatisch als intern. Ein Reverse-Proxy auf demselben Rechner muss X-Forwarded-For setzen, sonst sähe jeder Zugriff wie vom Server selbst aus. Zum Testen lässt sich `127.0.0.1` in die Liste eintragen.
- **Interne Netze** stehen in den Einstellungen, eine Angabe pro Zeile (Standard: `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `fc00::/7`). Die Vorgabe deckt alle privaten Bereiche ab, auch Docker-Netze und ein Gäste-WLAN. Am besten auf die echten Firmennetze eingrenzen, z. B. `10.0.10.0/24`. Die Seite zeigt an, wie deine aktuelle Adresse erkannt wird.
- **Eigener Internetanschluss:** Ruft ein Rechner im Firmennetz Helfi.Space über die öffentliche Adresse auf, kommt er oft mit der öffentlichen IP des eigenen Anschlusses an (Hairpin-NAT). Diese IP oder einen DynDNS-Namen (z. B. `203.0.113.10` oder `helfi.dyndns.example`) dort eintragen, dann gelten solche Zugriffe als intern. Namen werden alle 5 Minuten neu aufgelöst; ist DNS kurz nicht erreichbar, gilt die zuletzt bekannte Adresse weiter. Achtung: Hängt ein Gäste-WLAN am selben Anschluss, gelten auch Gäste als intern.
- **Hinter einem Reverse-Proxy** muss dessen Adresse in `HELFI_TRUST_PROXY` stehen. Sonst sieht Helfi.Space nur den Proxy und behandelt jeden Zugriff sicherheitshalber als extern. Admins bekommen dann einen Hinweis.
- **Einrichten:** Jeder richtet 2FA unter *Profil → Zwei-Faktor-Anmeldung* ein: QR-Code scannen, Code eingeben, 10 Wiederherstellungscodes sichern. Aus Sicherheitsgründen geht die Ersteinrichtung nur im internen Netz, und zwar in jedem Modus. Ausnahme: nach einer SSO-Anmeldung, deren zweiten Faktor der Identitätsanbieter geprüft hat („SSO-Anmeldungen gelten als zweiter Faktor“). Ist 2FA schon eingerichtet, lässt sie sich nur mit gültigem Code abschalten und dann neu einrichten (z. B. neues Handy). So kann niemand mit einem erbeuteten Kennwort von außen seinen eigenen zweiten Faktor hinterlegen. Wer nur von außen arbeitet, für den lässt sich unter *Zwei-Faktor & Sitzungen* die „Ersteinrichtung auch von außen“ erlauben.
- **Sitzungen:** Wer sich im Büro ohne Code angemeldet hat und denselben Browser später von zu Hause nutzt, muss sich dort neu mit Code anmelden. Spätestens 30 Tage nach der Anmeldung endet jede Sitzung, auch bei ständiger Nutzung.
- **Automatische Abmeldung** (*Administration → Anmeldung & Sicherheit → Zwei-Faktor & Sitzungen*): Wer eine Weile nichts tut (keine Klicks, keine Eingaben), wird abgemeldet – für alle nach `HELFI_SESSION_HOURS` (Standard 12 Stunden) oder dem dort eingestellten Wert, für Admins standardmäßig nach 60 Minuten, optional kürzer für Zugriffe von außerhalb des Firmennetzes; es gilt die kürzeste passende Frist. Zwei Minuten vorher fragt Helfi „Noch da?“. Solange jemand arbeitet, auch beim Tippen einer langen Antwort, läuft die Sitzung weiter. Optional endet die Anmeldung mit dem Schließen des Browsers.
- **Handy verloren:** Mit einem Wiederherstellungscode anmelden. Alternativ setzt ein Admin unter *Benutzer → 2FA zurücksetzen* die 2FA zurück, und die Person richtet sie im Büro neu ein.
- **Gilt für** lokale Konten und Active-Directory-Anmeldungen. Bei **SSO** regelt *Zwei-Faktor & Sitzungen → SSO-Anmeldung als zweiter Faktor*, ob die Anmeldung beim Identitätsanbieter reicht:
  - **Nur wenn der Anbieter eine MFA meldet** (Standard): Das Token muss eine Mehrfaktor-Anmeldung belegen, also `amr` mit z. B. `mfa`, `otp` oder `hwk` (Entra ID: `mfa`), oder einen der unter *Single Sign-on → acr-Werte für MFA* eingetragenen `acr`-Werte (z. B. Keycloak-Stufe `2`). Sonst fragt Helfi.Space seinen eigenen Code ab.
  - **Immer** oder **Nie** (dann immer zusätzlich der eigene Code).
  - Installationen mit aktivem SSO behalten beim Update ihr bisheriges Verhalten („Immer“); unter *Zwei-Faktor & Sitzungen* steht dann ein Hinweis mit der Empfehlung.
- Docker-Hinweis: Bei manchen Docker-Setups kommen alle Zugriffe scheinbar vom Docker-Gateway, z. B. bei rootless Docker oder IPv6. Diese Adresse gilt deshalb nur als intern, wenn sie einzeln eingetragen ist.

![Einstellungen zur Zwei-Faktor-Anmeldung](docs/images/2fa-de.png)

## Passkeys

*Administration → Anmeldung & Sicherheit → Zwei-Faktor & Sitzungen → Passkeys* (standardmäßig an)

Mit einem Passkey meldet man sich per Face ID, Touch ID, Windows Hello oder Geräte-PIN an – ohne Kennwort und ohne Code. Ein Passkey zählt als Zwei-Faktor-Anmeldung (Gerät plus Gesicht, Finger oder PIN), auch von außen. Gespeichert wird nur der öffentliche Schlüssel; auf iPhone/Mac liegt der Passkey im iCloud-Schlüsselbund, auf Android im Google-Passwortmanager.

- **Einrichten:** Jeder unter *Profil → Passkeys* bzw. in der Handy-App unter *Ich → Passkeys*. Den ersten Passkey nur dort, wo auch 2FA eingerichtet werden darf (Firmennetz, „Ersteinrichtung auch von außen“ oder nach einer Anmeldung mit zweitem Faktor) – sonst könnte jemand mit erbeutetem Kennwort von außen seinen eigenen Passkey hinterlegen. Hat das Konto schon einen zweiten Faktor (Authenticator-App oder Passkey), kommt ein weiterer Passkey – oder die App – nur mit diesem Faktor dazu, auch im Firmennetz: Konten mit App bestätigen sich im Profil einmal mit dem aktuellen Code, Konten mit Passkey melden sich mit dem Passkey an. Wer nur das Kennwort kennt, kann so keinen eigenen Faktor danebenlegen.
- **Anmelden:** Knopf *Mit Passkey anmelden* auf der Anmeldeseite, oder der Browser schlägt den Passkey direkt im Feld „Benutzername“ vor.
- **Bestätigen statt Code:** Wurde statt des Passkeys das gespeicherte Kennwort eingesetzt (Handy und Browser bieten oft beides an), steht bei der Code-Abfrage *Mit Passkey bestätigen* – nur mit einem Passkey desselben Kontos; das gilt auch, wenn die Authenticator-App noch nicht eingerichtet ist.
- **Hinweis auf der Startseite:** Wer noch keinen Passkey hat, sieht nach der Anmeldung oben auf der Startseite (und im ersten Reiter der Handy-App) *Schneller anmelden – mit Passkey* mit *Passkey einrichten*, *Später* (14 Tage) und *Nicht mehr fragen* – nur wo das Anlegen direkt geht. Abschaltbar über *Auf Passkeys hinweisen*.
- **Adresse:** Passkeys gehören zum Namen aus `HELFI_BASE_URL` und brauchen HTTPS mit einem Namen (keine IP-Adresse). Intern und extern denselben Namen nutzen (z. B. Split-DNS). Ändert sich der Name, müssen alle ihre Passkeys neu anlegen.
- **Active Directory:** braucht ein **Dienstkonto** (Leserechte genügen). Ohne Kennwort prüft Helfi.Space bei jeder Passkey-Anmeldung mit dem Dienstkonto, ob das Konto noch existiert, aktiv ist und in der erlaubten Gruppe steckt, und übernimmt Rolle und Projektgruppen wie bei der Anmeldung mit Kennwort.
- **SSO-Konten** melden sich beim Identitätsanbieter an und haben hier keine Passkeys.
- **Gerät verloren:** Passkey im Profil entfernen – das meldet auch alle anderen Sitzungen des Kontos ab. Umbenennen und Entfernen gehen nur nach einer Bestätigung mit dem zweiten Faktor (Code aus der App oder Anmeldung mit einem anderen Passkey), sonst könnte das Kennwort allein einen Passkey entfernen und einen eigenen anlegen. Ohne anderen Faktor wählt ein Admin *Benutzer → Passkeys entfernen* (meldet die Person auch ab).

![Passkeys im Profil](docs/manual/img/de/profile-passkeys.jpg)

## Single Sign-on (OpenID Connect)

*Administration → Single Sign-on*

1. Beim Anbieter eine App bzw. einen Client anlegen und als Umleitungs-URI die angezeigte Adresse eintragen: `https://helfi.firma.local/auth/oidc/callback`.
2. Issuer-URL, Client-ID und Client-Geheimnis eintragen und **Testen**.
   - **Microsoft Entra ID:** `https://login.microsoftonline.com/<Mandanten-ID>/v2.0`. Unter *Tokenkonfiguration* den Gruppenanspruch hinzufügen. Im Token stehen dann Gruppen-IDs, und diese IDs trägst du bei der Admin-Gruppe bzw. der Bearbeiter-Gruppe des Projekts ein.
   - **ADFS (Windows Server):** `https://adfs.firma.local/adfs`, Anwendungsgruppe „Serveranwendung, die auf eine Web-API zugreift“. Den Anspruch `groups` per Anspruchsregel ausgeben.
   - **Keycloak:** `https://keycloak.firma.local/realms/<Realm>`, Mapper „Group Membership“ mit Claim `groups`.
3. Optional „direkt zu SSO weiterleiten“ einschalten. Die normale Anmeldeseite bleibt dann über `/login?local=1` erreichbar, etwa für den Notfall-Admin.

**SSO und AD zusammen:** Trägst du bei „Mit AD-Konten zusammenführen für Domäne“ deine Domäne ein (z. B. `firma.local`), ist `m.muster@firma.local` aus dem SSO dasselbe Konto wie der AD-Benutzer `m.muster`. Trag die Domäne nur ein, wenn der Anbieter sie wirklich kontrolliert, also keine Gastkonten aus anderen Organisationen zulässt. Ohne Eintrag bleiben SSO-Konten getrennt, und ein Gast `m.muster@fremd.example` kann nie das Konto `m.muster` übernehmen. Steht im Token kein Anmeldename (`preferred_username`/UPN), sondern nur die E-Mail-Adresse, wird nur zusammengeführt, wenn der Anbieter sie als bestätigt meldet (`email_verified`). E-Mail-Adressen aus dem SSO werden nur übernommen und mit E-Mail-Kontakten zusammengeführt, wenn der Anbieter sie als bestätigt meldet oder wenn sie gleich dem Anmeldenamen der freigegebenen Domäne sind (z. B. Entra ID: UPN = Mailadresse).

**Stabile Zusammenführung über die AD-Kennung (empfohlen):** Bei manchen Anbietern (z. B. Keycloak, Authentik) ist der Anmeldename frei wählbar. Trag deshalb unter *Claim mit AD-Kennung* den Claim ein, der die `objectSid` oder `objectGUID` des AD-Kontos enthält: bei Entra ID den optionalen Claim `onprem_sid`, bei Keycloak oder Authentik ein eigenes Mapping auf `objectGUID` (als Text mit Bindestrichen, Hex oder Base64). Dann wird **nur** darüber zusammengeführt, nicht mehr über Namen und Domäne. Mit Dienstkonto prüft Helfi.Space bei jeder SSO-Anmeldung das AD-Konto wie bei einer Kennwort-Anmeldung: deaktiviert oder nicht mehr in der Gruppe „Zugelassene Benutzer“ heißt kein Zugang, die Rolle folgt den AD-Gruppen, und ein noch unbekanntes AD-Konto wird angelegt (außer „Nur vorhandene Konten“ ist eingestellt). Ist das AD gerade nicht erreichbar, wird die SSO-Anmeldung abgebrochen, statt ein getrenntes Konto anzulegen. Ohne Dienstkonto wird das bekannte AD-Konto angemeldet, Rolle und Projekte kommen dann wie bei jeder SSO-Anmeldung aus den Gruppen im Token (fehlt der Gruppen-Claim im Token ganz, wird die Anmeldung abgelehnt – ohne Gruppen gibt es keinen Nachweis für Rechte; die Administration weist unter *SSO* darauf hin, der Log nennt den Grund, bei Entra ID auch „zu viele Gruppen“. Abhilfe: Gruppen-Claim beim Anbieter einrichten, bei Entra ID z. B. nur die der Anwendung zugewiesenen Gruppen ausgeben, oder ein AD-Dienstkonto eintragen) (eine gesperrte Rolle bleibt, der letzte Admin wird nie herabgestuft) – wer aus der Admin-Gruppe entfernt wurde, ist es also auch hier nicht mehr. Ist für SSO keine Admin-Gruppe eingetragen, im AD aber schon, kann sich ein Admin, dessen Rolle aus dieser AD-Gruppe stammt, nicht per SSO anmelden (das Token kann die Mitgliedschaft nicht belegen); er meldet sich mit Kennwort an, oder du trägst die Admin-Gruppe für SSO ein. Ein früher getrenntes SSO-Konto derselben Person bleibt liegen, angemeldet wird ab dann das AD-Konto. Fehlt der Claim im Token oder gibt es die Person im AD nicht, bleibt das SSO-Konto getrennt.

## E-Mail

*Administration → E-Mail → Posteingang* (Abruf, Eingangsprojekt, Absender-Regeln, Schutz vor Mail-Schleifen) und *Postausgang* (Versand, Benachrichtigungen)

- **Postfach abrufen (IMAP):** Server, Benutzer und Kennwort des Helpdesk-Postfachs eintragen. Neue Mails werden zu Tickets (inklusive Anhängen bis 20 MB je Anhang und bis zu 30 Anhängen; was nicht übernommen wird, steht als Hinweis im Ticket; Mails über 80 MB werden übersprungen und im Postfach markiert). Antworten auf Mails von Helfi.Space und Antworten des Kunden oder eines Anfrage-Teilnehmers mit `[IT-123]` im Betreff werden zu Kommentaren, zitierter Verlauf wird abgeschnitten. Wer nur früher einmal im Ticket geschrieben hat, aber weder Kunde noch Teilnehmer ist, bekommt mit `[IT-123]` im Betreff ein neues Ticket. Antwortet der Kunde auf ein wartendes oder erledigtes Ticket, wird es wieder geöffnet – außer es wurde abgelehnt oder als Duplikat geschlossen: Dann wird die Antwort eine interne Notiz und das Ticket bleibt zu (bei Bedarf öffnet es ein Bearbeiter). Abwesenheitsnotizen und automatische Mails werden ignoriert. Verarbeitete Mails werden gelesen markiert oder in einen Ordner verschoben. Übersprungene Mails (automatisch erzeugt, Stundengrenze, Konto deaktiviert, ohne gültigen Absender, eigene Adresse, Regel „Ignorieren“) und Unzustellbarkeitsberichte bleiben gelesen im Posteingang; sie kommen nicht in den Ordner für verarbeitete Mails und werden deshalb auch nicht automatisch gelöscht.
- **Welches Projekt? – über die Komponenten:** Eine neue Mail an das zentrale Postfach wird mit den Komponenten **aller Projekte** verglichen (Absender, Schlagwörter in Betreff und Text). Das Projekt der passenden Komponente bekommt das Ticket – mit dieser Komponente, ohne Zuweisung. „Heizung in Raum 12 kalt“ landet so in der Haustechnik mit der Komponente „Heizung & Klima“. Ein eigenes Postfach je Projekt braucht es nicht. Eine Absender-Regel mit Projekt hat Vorrang.
- **Passt keine Komponente:** Das Ticket landet im **Eingangsprojekt** (*Administration → E-Mail → Posteingang → Eingangsprojekt*, sonst das Standardprojekt; in *Projekte* mit „Eingang“ markiert). Dessen Leitung und Vertretung verteilen es per *Verschieben* und bekommen die Erinnerungsmail, falls es liegen bleibt. Ist die KI-Funktion *Komponente erkennen* an, wählt die KI für solche Mails aus den Komponenten aller Projekte – als Vorschlag („Haustechnik / Heizung & Klima – übernehmen?“) oder direkt; übernommen wird das Ticket dabei verschoben. Eine Absender-Regel mit einem archivierten Projekt zählt wie eine ohne Projekt; ist das Eingangsprojekt archiviert, landet die Mail im Standardprojekt.
- **Falsch gelandet?** Bearbeiter verschieben ein Ticket in **jedes** Projekt (Details → Projekt oder Mehrfachauswahl), auch in eines, das sie selbst nicht bearbeiten; danach sehen sie es dort nicht mehr. Die KI-Funktion *Komponente erkennen* schiebt ein von Hand verschobenes Ticket nicht zurück; offene KI-Vorschläge aus dem alten Projekt sind damit erledigt.
- **Versand (SMTP):** Als Absender am besten dieselbe Adresse wie das Postfach verwenden, dann landen Antworten wieder im Ticket.
- **Interne Notizen** gehen nie an Kunden oder Teilnehmer, auch nicht ihre Bilder. Nur wer in einer internen Notiz mit **@** erwähnt wird – das können nur Bearbeiter des Projekts sein –, bekommt die Notiz samt Bildern per Mail.
- **Antwort setzt auf „Wartet“:** Antwortet ein Bearbeiter dem Kunden auf ein offenes Ticket oder eines in Arbeit, steht es danach auf *Wartet* (Verlauf, SLA pausiert, zählt unter *Wartet auf Kunden*). Unter dem Antwortfeld lässt sich *Danach auf Kunden warten* abwählen, etwa für einen Zwischenstand. Interne Notizen, eigene Tickets, Großstörungs-Nachrichten und Genehmigungen ändern den Status nicht. Beim Update werden offene Tickets, deren letzte Antwort von einem Bearbeiter stammt, einmalig umgestellt (mit Verlaufseintrag, ohne Mails).
- **Wartet auf mich:** Warteschlange (Seitenleiste, auf dem Handy als Chip) mit den Tickets, die dir zugewiesen sind, *Offen* oder *In Arbeit* stehen und bei denen der Kunde zuletzt öffentlich geantwortet hat – im Web oder per Mail. Deine öffentliche Antwort nimmt das Ticket heraus (auch ein Zwischenstand), interne Notizen nicht; neue Tickets ohne Antwort stehen unter *Mir zugewiesen*. Auch als Filter `waitingFor=me` in gespeicherten Filtern. Beim Update wird der Stand bestehender Tickets einmalig aus ihrer letzten öffentlichen Antwort übernommen.
- **Versandfehler:** Schlägt die Mail an einen Empfänger fehl, bekommen die übrigen ihre trotzdem. Lehnt der Mailserver eine Mail mit Bildern ab (z. B. weil sie zu groß ist), geht sie einmal als reiner Text mit „[Bild: Name]“ erneut raus.
- Per Ticketnummer im Betreff dürfen nur Beteiligte antworten: der Kunde, Anfrage-Teilnehmer und alle, die schon im Ticket geschrieben haben. Der zugewiesene Bearbeiter zählt nicht automatisch dazu. Wer die Nummer nur errät, bekommt ein eigenes neues Ticket. Antworten auf Mails von Helfi.Space werden über die Message-ID immer richtig zugeordnet.
- Wird eine Antwort nur über die Nummer im Betreff zugeordnet, werden ihre An/CC-Empfänger nicht Teilnehmer. Das geschieht nur bei neuen Tickets und bei Antworten auf Mails von Helfi.Space (Bezug über die Message-ID).
- Absenderadressen lassen sich fälschen. Deshalb gilt eine Mail nie als Bearbeiter-Antwort, auch wenn sie von der Adresse eines Bearbeiters kommt: Sie erscheint mit der Absenderadresse, nicht unter dem Konto, und wird nicht an den Kunden weitergeleitet. Bearbeiter antworten über die Weboberfläche.
- Antworten per Mail auf Zuweisungs-, SLA- oder Genehmigungsmails an Bearbeiter werden interne Notizen und öffnen das Ticket nicht wieder.
- Antworten auf eine Mail des Ticketsystems von jemandem, der nicht mehr Kunde oder Teilnehmer ist (z. B. nach einem Kundenwechsel oder als Genehmigender ohne Teilnahme), werden ebenfalls nur interne Notizen: keine neuen Teilnehmer aus CC, kein Wiedereröffnen.
- Mails von der Adresse eines Bearbeiters, die nur über `[IT-123]` im Betreff zugeordnet werden, werden interne Notizen und öffnen nichts wieder; ebenso Mails von einer Bearbeiter-Adresse, die auf eine Mail an jemand anderen antworten (z. B. die Benachrichtigung des Kunden) – der Absender einer Mail lässt sich fälschen, die Ticketnummer erraten. Antworten an den Kunden deshalb im Ticket schreiben.
- Helfi.Space merkt sich verarbeitete Mails mit einem eigenen IMAP-Kennzeichen (`$HelfiDone`). Liest jemand das Postfach parallel in Outlook oder auf dem Handy, werden die Mails trotzdem verarbeitet. Kann der Mailserver keine eigenen Kennzeichen speichern, holt Helfi.Space wie früher nur ungelesene Mails – dann das Postfach nicht parallel lesen. Empfohlen ist ein Ordner für verarbeitete Mails.
- Eingangsbestätigungen gehen höchstens 60-mal pro Stunde raus (Schutz vor Missbrauch mit gefälschten Absendern).
- Schleifenschutz: Mehr als 20 neue Tickets pro Stunde vom selben Absender werden ignoriert.
- **Schutz vor Mail-Schleifen** (z. B. mit Monitoren, Druckern, Backup-Software):
  - Unzustellbarkeitsberichte (Exchange, Postfix, …) und Lesebestätigungen werden nie zu Tickets oder Kommentaren und nie beantwortet.
  - Gehört ein Bericht zu einer Mail von Helfi.Space, erscheint im Ticket eine interne Notiz „Zustellung fehlgeschlagen“.
  - Die betroffene Adresse bekommt 7 Tage lang keine Mails mehr. Gesperrt werden nur Adressen aus echten Kopfzeilen des Berichts (`X-Failed-Recipients`) bzw. aus seinem Teil `message/delivery-status`, nie Adressen aus dem Mailtext – und nur, wenn der Bericht sich auf eine Mail bezieht, die Helfi.Space an genau diese Adresse geschickt hat (ein gefälschter Bericht sperrt sonst nichts). Die Liste steht unter *Administration → E-Mail → Posteingang → Gesperrte Empfänger*, dort lässt sich eine Adresse auch vorzeitig freigeben.
  - **Absender-Regeln** (Adresse oder Muster wie `*@zabbix.firma.local`): „Ticket anlegen, nie antworten“, wahlweise in ein eigenes Projekt, oder „Ignorieren“. Automatisch erzeugte Mails (Kopfzeile `Auto-Submitted`, `Precedence: bulk`, Absender `noreply@…`), wie sie Proxmox, NAS-Systeme oder Monitoring verschicken, werden nur mit der Regel „Ticket anlegen, nie antworten“ angenommen. Ohne Regel werden sie übersprungen. Unter *Administration → E-Mail → Posteingang* steht bei den zuletzt übersprungenen Mails jeweils Absender und Grund.
- Absender ohne Konto werden als *E-Mail-Kontakt* geführt. Melden sie sich später per AD oder SSO mit derselben Adresse an, werden ihre Tickets übernommen.
- **Absender im AD nachschlagen** (Standard: an, braucht AD-Anmeldung mit Dienstkonto): Unbekannte Absender sucht Helfi.Space im AD. Gesucht wird in `mail`, `userPrincipalName` und den Zweitadressen in `proxyAddresses`, deaktivierte Konten nicht. Bei genau einem Treffer wird die Person gleich als AD-Benutzer angelegt, mit der Rolle aus ihren Gruppen, als hätte sie sich angemeldet. Ein vorhandener E-Mail-Kontakt wird dabei übernommen. Nicht gefunden, mehrdeutig oder AD nicht erreichbar: Sie wird wie bisher E-Mail-Kontakt. Unbekannte Adressen werden eine Stunde lang nicht erneut gesucht. Eine Mail gibt auch dann nie Bearbeiter-Rechte.
- **Aufbewahrung:** „Verarbeitete Mails löschen nach … Tagen“ (Standard 0 = nie, sonst mindestens 7). Einmal täglich werden im Ordner für verarbeitete Mails die älteren Mails endgültig gelöscht, höchstens 500 pro Lauf. Im Posteingang wird nie gelöscht. Ist kein eigener Ordner eingetragen, löscht Helfi.Space gar nichts. Die Inhalte bleiben in den Tickets.

### HTML-Mails

Mails im HTML-Format zeigt Helfi.Space bei Beschreibung und Antworten **formatiert** an, mit Tabellen, Fettdruck, Farben, Signatur und eingebetteten Bildern. Ein Umschalter **„Formatiert | Text“** wechselt zur Textfassung; die Wahl merkt sich der Browser. Bearbeitet wird immer die Textfassung. Nach dem Bearbeiten einer Beschreibung gilt nur noch der Text.

- **Sicherheit:** Das HTML wird beim Empfang bereinigt. Skripte, Formulare, eingebettete Seiten, Ereignis-Attribute und `javascript:`-Links werden entfernt. Angezeigt wird es zusätzlich in einem abgeschotteten Rahmen mit eigener Sicherheitsrichtlinie, in dem kein Skript laufen kann.
- **Bilder:** Eingebettete Bilder wie Logos, Signaturen oder eingefügte Screenshots werden angezeigt. Kleine Logos tauchen nicht in der Anhangsliste auf. **Bilder aus dem Internet** (oft Zählpixel) werden nie geladen; ein Hinweis nennt ihre Anzahl.
- **Antworten:** Der zitierte Verlauf (Outlook, Gmail, Apple Mail, Thunderbird) ist eingeklappt: „Zitierten Text anzeigen“.
- Gilt für Mails, die nach dem Update eingehen.

## Suche

Das Suchfeld oben durchsucht alle Tickets im Volltext: Titel, Beschreibung, Antworten, Stichwörter und Namen der Anhänge. Bearbeiter finden zusätzlich interne Notizen und die beteiligten Personen (Kunde, Bearbeiter, Antwortende, auch über Mailadresse und Anmeldenamen). Benutzer ohne Bearbeiter-Rolle finden Tickets über Titel, Beschreibung, öffentliche Antworten, Namen der Anhänge, Stichwörter und die Namen, die sie im Ticket auch sehen (Kunde, Bearbeiter, Antwortende) – nie über interne Notizen, Mailadressen oder Anmeldenamen.

- **Treffer schon beim Tippen:** Ab zwei Zeichen zeigt eine Liste unter dem Suchfeld bis zu acht Tickets mit Nummer, Titel, Status und Fundstelle (z. B. „Antwort von Eva Berger: …“). ↑/↓ wählt, Enter oder Klick öffnet das Ticket, Enter ohne Auswahl bzw. *Alle Treffer anzeigen* führt wie bisher zur Ticketliste mit allen Ergebnissen und Filtern; Esc schließt. Eine Ticketnummer steht als „IT-42 öffnen“ ganz oben. Im leeren Feld erscheinen die zuletzt geöffneten Tickets (nur im Browser gespeichert, beim Abmelden gelöscht). Auf dem Handy genauso im Tab *Tickets*.
- **Wortteile** werden gefunden: `drucker` findet auch „Netzwerkdrucker“. Groß- und Kleinschreibung spielt keine Rolle.
- **Mehrere Wörter** in beliebiger Reihenfolge müssen alle vorkommen, `"genaue Folge"` in Anführungszeichen, `-wort` schließt aus.
- **Beste Treffer zuerst:** Titeltreffer zählen am meisten. Ein Klick auf eine Spalte sortiert wie gewohnt, „Beste Treffer zuerst“ stellt zurück.
- **Fundstelle:** unter jedem Treffer steht ein Ausschnitt mit markierten Wörtern und woher er stammt (Beschreibung, Antwort von …, Anhang).
- Eine Ticketnummer wie `HELP-123` springt direkt zum Ticket. Der Suchindex wird beim ersten Start nach dem Update einmal aufgebaut (bei 7000 Tickets unter einer Sekunde) und danach laufend nachgeführt.

## Anfrage-Teilnehmer

Neben dem Kunden können weitere Personen an einem Ticket beteiligt sein, z. B. Kollegen mit demselben Problem oder die Vorgesetzte.

- **Hinzufügen:** in der Ticketansicht unter *Anfrage-Teilnehmer → Hinzufügen*.
  - Bearbeiter suchen nach Name oder tragen eine beliebige E-Mail-Adresse ein. Die Vorschläge erscheinen beim Tippen, der Cursor bleibt im Feld; auswählen mit Klick oder ↑/↓ und Enter, Esc bricht ab.
  - **Aus dem AD:** Bearbeiter sehen ab 3 Zeichen auch Personen aus dem AD (markiert mit „AD“), gesucht in Name, Anmeldename und Mailadressen samt Zweitadressen. Wer gewählt wird, wird als AD-Benutzer angelegt bzw. aktualisiert, mit Mailadresse und Rolle aus dem AD; ein vorhandener E-Mail-Kontakt wird übernommen. Auch eine eingetippte Mailadresse wird im AD nachgeschlagen. Personen, die laut Gruppen Helfi.Space nicht nutzen dürfen, kommen als E-Mail-Kontakt dazu. Ist das AD nicht erreichbar, erscheinen nur die vorhandenen Personen. Abschaltbar unter *Administration → Active Directory → Teilnehmer aus dem AD vorschlagen*, braucht das Dienstkonto.
  - Kunden und Teilnehmer können Kollegen mit eigenem Konto hinzufügen, aber keine freien Adressen.
  - Höchstens 20 je Ticket.
- **Gleich beim Erstellen:** Der Dialog *Ticket erstellen* (und *Problem melden* auf dem Handy) hat ein Feld *Anfrage-Teilnehmer* mit derselben Suche und denselben Regeln. Sie werden zusammen mit dem Ticket gespeichert – ist einer davon ungültig, entsteht kein Ticket und der Dialog sagt, warum. Jeder bekommt die übliche Mail „hinzugefügt“; wer als Kunde eingetragen ist, kommt nicht doppelt dazu.
- **Per E-Mail:** Wer bei einer neuen Mail oder einer Antwort auf eine Mail von Helfi.Space in *An* oder *CC* steht, wird automatisch Teilnehmer (nicht, wenn eine Antwort nur über die Nummer im Betreff zugeordnet wird). Das gilt für höchstens 10 Adressen je Mail; die eigene Helpdesk-Adresse und Bearbeiter zählen nicht mit. Abschaltbar unter *Administration → E-Mail → Posteingang*.
- **Was Teilnehmer dürfen:**
  - das Ticket sehen, auch unter *Meine Anfragen* mit dem Filter „Ich bin Teilnehmer“
  - im Web oder per Antwort-Mail kommentieren und Dateien anhängen
- **Was Teilnehmer nicht dürfen:** interne Notizen sehen, Status, Zuweisung oder Titel ändern. Vom Kunden und von anderen Antwortenden sehen sie nur den Namen, nicht Mailadresse und Anmeldenamen (das gilt auch für Genehmigende ohne Bearbeiter-Rolle und in der Personensuche).
- **Absender ist immer das Ticketsystem** (keine Adressen oder Signaturen von Bearbeitern). Antwort- und Erledigt-Mails enden mit „Viele Grüße“, dem Namen des Bearbeiters und dem Namen des Systems; ist das Ticket jemand anderem zugewiesen, steht „Ihr Ansprechpartner: …“ dabei.
- **Erinnerung an Projektverantwortliche** (*Administration → Tickets → Allgemein*, Standard aus): Einmal am Tag zur eingestellten Uhrzeit bekommen Leitung und Vertretung jedes Projekts eine Sammelmail mit den offenen Tickets ohne Bearbeiter, die vor mindestens X Tagen angelegt wurden – mit Links zu den Tickets und zur gefilterten Liste. Gibt es weder Leitung noch Vertretung mit Mailadresse und aktivem Konto, geht sie an die Admins; ohne liegengebliebene Tickets kommt keine Mail. Standardmäßig nur Montag bis Freitag (abschaltbar); *Jetzt prüfen und senden* zum Ausprobieren.
- **Benachrichtigungen:** Teilnehmer bekommen dieselben Mails wie der Kunde (Antworten, Erledigt), jeder einzeln in seiner Sprache, ohne die Adressen der anderen. Wer im Web hinzugefügt wird, bekommt eine kurze Mail.
- **Entfernen:** Bearbeiter, der Kunde oder die Person selbst.

## Erledigen mit Abschlusskommentar

*Erledigt* im Status-Menü öffnet ein Fenster für einen optionalen Abschlusskommentar: **Antwort an Kunden** (voreingestellt, dann keine zusätzliche „Erledigt“-Mail) oder **interne Notiz**, mit Antwortvorlagen und Platzhaltern. Kommentieren und Schließen in einem Schritt; ohne Text wird einfach erledigt, <kbd>Strg</kbd>+<kbd>Enter</kbd> erledigt sofort. Genauso in der Mehrfachauswahl und auf dem Handy (*Status → Erledigt*).

## Projektrechte

Wer die Tickets eines Projekts bearbeitet, legst du **im Projekt** fest (*Administration → Projekte → Bearbeiten*, auch beim Anlegen) – nicht in der Benutzerverwaltung:

- **Leitung** und optional **Vertretung:** je eine Person (Suche nach Name, dann aus der Liste wählen – nur getippter Text wird nicht gespeichert; mit AD auch Personen, die sich noch nie angemeldet haben). Beide bearbeiten die Tickets und bekommen die Erinnerungsmail.
- **Bearbeiter-Gruppe (AD/SSO):** z. B. `Helpdesk` (bei AD der Prä-Windows-2000-Name einer Sicherheitsgruppe oder der vollständige DN, bei SSO wie im Token). Alle Mitglieder bearbeiten die Tickets dieses Projekts. Die Mitgliedschaft wird bei jeder Anmeldung abgeglichen; wird die Gruppe geändert, gelten die alten Mitgliedschaften sofort nicht mehr.
- **Weitere Bearbeiter:** einzelne Personen zusätzlich, z. B. ohne AD-Konto.

Es gibt nur zwei Rollen: **Administrator** (sieht und darf alles und legt fest, wer was bearbeitet) und **Benutzer** (eigene Anfragen – plus die Projekte, in denen man Leitung, Vertretung, Gruppenmitglied oder weiterer Bearbeiter ist). In *Benutzer* steht unter der Rolle zur Info, was jemand bearbeitet, z. B. „Bearbeitet: IT (Leitung)“. Eine allgemeine Bearbeiter-Gruppe für alle Projekte gibt es nicht mehr; nach dem Update auf diese Version trägst du bei jedem Projekt seine Gruppe ein.

Für alle anderen Projekte ist man ein normaler Benutzer: nur die eigenen Anfragen (oder solche, an denen man beteiligt ist), ohne interne Notizen, Verlauf und Bearbeiter-Werkzeuge. Eingeschränkt wird überall: Ticketlisten, Suche (interne Notizen fremder Projekte finden nichts), Board, Warteschlangen und Zähler, Zusammenfassung, Berichte, SLA, Probleme, Changes, Major Incidents, Verknüpfungen, Geräte-Verlauf, KI-Funktionen, @-Erwähnungen in internen Notizen und Zuweisen (nur an Personen, die das Projekt bearbeiten). Verschieben geht in jedes Projekt (danach sieht man das Ticket dort nicht mehr). Wer ein Projekt nicht mehr bearbeiten darf (aus dem Projekt entfernt, Leitung gewechselt, AD-Gruppe verloren, Konto deaktiviert) oder dessen Ticket in ein Projekt wandert, das er nicht bearbeitet, wird bei den offenen Tickets als Bearbeiter entfernt – mit Eintrag im Verlauf; die Tickets stehen dann wieder unter *Nicht zugewiesen*. Bestehende Fälle räumt das Update einmalig auf. Wissensdatenbank und Antwortvorlagen sind ebenfalls nach Projekten getrennt (siehe dort); gemeinsam bleiben Geräte & Dienste und die Personensuche.

Beispiel: Projekt IT anlegen, Bearbeiter-Gruppe `Helpdesk`, dich als Leitung und eine Kollegin als Vertretung – fertig.

## Ablehnen und Duplikate

Ein erledigtes Ticket hat eine **Lösung**: *Erledigt*, *Abgelehnt* oder *Duplikat*. Intern bleibt der Status „Erledigt“ – Service Level, Board, Berichte, automatisches Schließen und Wiederöffnen funktionieren deshalb wie gewohnt.

- **Ablehnen:** im Status-Menü des Tickets *Ablehnen …* (Handy: Status → *Ablehnen …*). Die **Begründung ist Pflicht** und geht als Antwort an Kunden und Teilnehmer – statt der „Erledigt“-Mail. Antwortvorlagen und Platzhalter funktionieren; eine Zufriedenheitsumfrage gibt es nicht.
- **Als Duplikat schließen:** Original-Ticket wählen (Nummer oder Suche). Das Ticket wird mit dem Original verknüpft; der Kunde bekommt einen Standardhinweis mit der Nummer des Originals (oder deinen eigenen Text). Optional werden Kunden und Teilnehmer **zum Original hinzugefügt** und dort auf dem Laufenden gehalten – nur anhaken, wenn das Original nichts Vertrauliches enthält. Als Original lassen sich nur Tickets wählen, die man selbst bearbeitet; ist das Original seinerseits ein Duplikat, gilt das auch für die Tickets, auf die es verweist.
- **Mehrere auf einmal:** in der Ticketliste über die Mehrfachauswahl → *Status* → *Ablehnen …* bzw. *Als Duplikat schließen …*; Platzhalter werden je Ticket ersetzt.
- **Anzeige:** Lozenge *Abgelehnt* bzw. *Duplikat* statt *Erledigt* (Listen, Ticket, *Meine Anfragen*, Handy), „Duplikat von IT-12“ mit Link, Eintrag im Verlauf. Filter *Lösung* in der Ticketliste, sobald der Status *Erledigt* gewählt ist.
- **Wiederöffnen:** Eine Antwort-Mail auf ein abgelehntes oder als Duplikat geschlossenes Ticket öffnet es nicht wieder, sondern wird eine interne Notiz (ein „Danke“ oder eine gefälschte Mail soll die Entscheidung nicht aufheben). Schreibt der Kunde in der Weboberfläche, öffnet sich das Ticket wie gewohnt wieder; beim Wiederöffnen wird die Lösung zurückgesetzt. Ein schon erledigtes Ticket lässt sich nachträglich ablehnen oder als Duplikat markieren.
- **Berichte:** Abgelehnte und Duplikate stehen im Bericht je Komponente in einer eigenen Spalte und zählen nicht zur Ø Lösungszeit (auch nicht je Bearbeiter).
- **Servicekatalog:** Eine abgelehnte Genehmigung schließt die Anfrage als *Abgelehnt*.
- **Import:** Lösungen oder Statusnamen aus dem Quellsystem wie „Won't Do“, „Declined“, „Rejected/Abgelehnt“ oder „Cancelled/Storniert“ werden zu *Abgelehnt*, „Duplicate/doppelt“ zu *Duplikat*.

## Tickets für andere erfassen

Kommt ein Anliegen per Telefon, im Flur oder an ein anderes Postfach, erfassen Bearbeiter das Ticket gleich im Namen der Person. So landet es bei ihr unter *Meine Anfragen*, und sie gewöhnt sich ans Ticketsystem.

- **Beim Erstellen:** Im Dialog *Ticket erstellen* steht oben der **Kunde**, voreingestellt „Ich“. *Für jemand anderen erfassen* öffnet die Suche:
  - vorhandene Konten nach Name, Anmeldename oder Mailadresse
  - ab 3 Zeichen auch Personen aus dem AD (wie bei den Teilnehmern; sie werden beim Speichern als AD-Benutzer angelegt)
  - oder eine beliebige Mailadresse; ohne Konto entsteht ein E-Mail-Kontakt wie bei Tickets per Mail
- **Benachrichtigen** (standardmäßig an): Die Person bekommt eine Mail mit Ticketnummer und Link. Personen mit Konto erhalten dazu den Hinweis, dass sie neue Anliegen künftig selbst in Helfi.Space melden können. Ist der Mailabruf eingerichtet, können sie auf die Mail antworten.
- **Nachvollziehbar:** Der Verlauf zeigt, welcher Bearbeiter das Ticket für wen angelegt hat.
- **Nachträglich ändern:** in den Details *Kunde → Kunden ändern* (Handy: *Alle Details → Kunde*). Der bisherige Kunde behält als Anfrage-Teilnehmer Zugriff; Bearbeiter und reine E-Mail-Kontakte nicht. Die Änderung steht im Verlauf.
- **Nur Bearbeiter:** Benutzer können keinen anderen Kunden eintragen (der Server lehnt das ab). Deaktivierte Konten lassen sich nicht wählen.
- **Auf dem Handy:** *+ → Problem melden* zeigt Bearbeitern oben das Feld *Kunde*.

## Reihenfolge der Aktivität

Am Computer zeigt die Aktivität im Ticket (*Kommentare*, *Verlauf*, *Alle*) standardmäßig **das Neueste oben**. Der Knopf rechts neben den Reitern dreht die Reihenfolge um: **Älteste oben**, wie in einem Chat. Das **Antwortfeld steht immer oben**, darunter die Einträge in der gewählten Reihenfolge. Eine angefangene Antwort bleibt beim Umschalten erhalten.

- Die Wahl gilt **pro Person** für alle Tickets an jedem Computer (gespeichert im Konto); einstellbar auch im *Profil* unter *Sprache und Darstellung*.
- Bei *Älteste oben* scrollt das Ticket nach dem Senden zur neuen Antwort.
- In der Handy-App bleibt die Aktivität immer ein Chat (älteste oben, Antwortleiste unten); die Einstellung gilt dort nicht.

## Kommentare löschen

Ein Kommentar lässt sich löschen, z. B. wenn ein Kennwort versehentlich im Ticket gelandet ist. Am Computer erscheint der **Papierkorb** rechts am Kommentar, wenn die Maus darüber steht; auf dem Handy steht er immer in der Kopfzeile der Nachricht. Nach einer Rückfrage ist der Kommentar weg.

- **Wer darf:** jeder seine **eigenen** Kommentare; **Bearbeiter des Projekts** und **Admins** auch die von anderen, interne Notizen eingeschlossen. Hinweise von Helfi.Space selbst (z. B. „Zustellung fehlgeschlagen“) bleiben.
- **Was passiert:** Text, angehängte Dateien (auch eingefügte Bilder) und die gespeicherte Original-Mail werden **endgültig** gelöscht – auch aus der Suche und einer gespeicherten KI-Zusammenfassung. An der Stelle steht danach *Kommentar gelöscht von … am …*, der Verlauf vermerkt es.
- **Was bleibt:** Schon verschickte Benachrichtigungen per Mail lassen sich nicht zurückholen, ältere Sicherungen enthalten den Kommentar weiterhin. Die Entscheidung einer Genehmigung bleibt, nur ihr Kommentar verschwindet. Das Ticket selbst wird nie gelöscht.

## Kommentare bearbeiten

**Eigene** Kommentare lassen sich bearbeiten – z. B. um einen Tippfehler zu beheben oder ein Detail zu ergänzen. Am Computer erscheint der **Stift** neben dem Papierkorb, wenn die Maus über deinem Kommentar steht; der Text wird an Ort und Stelle zum formatierten Feld, *Speichern* übernimmt ihn, *Abbrechen* oder <kbd>Esc</kbd> lässt alles, wie es war. Auf dem Handy steht der Stift in der Kopfzeile der Nachricht und öffnet ein Blatt. Auch ältere Kommentare lassen sich bearbeiten.

- **Wer darf:** nur der **Verfasser** – auch Bearbeiter und Admins nur ihre eigenen. E-Mails, Automatisierungsregeln und Hinweise von Helfi.Space selbst bleiben, wie sie angekommen sind.
- **Was passiert:** Der Kommentar zeigt *bearbeitet* (Zeitpunkt im Tooltip), der Verlauf vermerkt es. Der alte Text wird nicht aufbewahrt. @-Erwähnungen folgen dem neuen Text: Neu erwähnte Kollegen werden benachrichtigt, entfernte verlieren den Eintrag unter *Erwähnt mich*. Aus dem Text entfernte Bilder werden samt Datei gelöscht. Suche und eine gespeicherte KI-Zusammenfassung richten sich nach dem neuen Text.
- **Keine neue E-Mail:** Wer den Kommentar schon per E-Mail bekommen hat, behält den alten Text – das steht auch im Editor. Ist die Änderung für den Kunden wichtig, eine neue Antwort schreiben.

## Antworten formatieren

Über dem Kommentarfeld liegt eine Werkzeugleiste – im Ticket, bei Kommentaren zu Wissensartikeln und auf dem Handy (dort erscheint sie beim Schreiben und lässt sich seitlich wischen):

- **KI** (wenn eingerichtet): Antwort vorschlagen, glätten, kürzen, übersetzen.
- **Formatieren:** fett (Strg+B), kursiv (Strg+I), unterstrichen, durchgestrichen, Code; Aufzählung, nummerierte Liste, Zitat, Codeblock. Codeblöcke stehen in einem eigenen Kasten mit **Kopieren-Knopf** oben rechts – im Ticket und in Wissensartikeln, auch bei älteren. Die Formatierung ist beim Schreiben sichtbar; „- “, „1. “ oder „> “ am Zeilenanfang gehen auch.
- **Link** (Strg+K, auch Ticketnummern wie IT-42), **Bild** (oder Strg+V), **Emoji** (auch „:)“) und **@** zum Erwähnen.
- **Vorformulierte Antworten** rechts in der Leiste, im selben Menü *Als Vorlage speichern*. Strg+Enter speichert.

Gespeichert wird Text im Format der Wissensartikel. Kunden und Teilnehmer bekommen die Antwort formatiert per Mail (HTML) mit einem lesbaren Textteil ohne Sternchen. **Bilder in der Mail:** Bilder aus der Antwort kommen direkt in der Mail mit und stehen an ihrer Stelle im Text – der Empfänger muss sich dafür nicht anmelden und nichts freischalten. Bis zu 5 Bilder je Mail (nur echte PNG-, JPEG-, GIF- und WebP-Dateien, je bis 2 MB, zusammen höchstens etwa 5 MB; ein mehrfach eingefügtes Bild kommt nur einmal mit); was darüber hinausgeht, steht als Hinweis „[Bild: Name]“ in der Mail und ist im Ticket zu sehen. Bilder aus internen Notizen gehen nie an Kunden oder Teilnehmer. Ältere Kommentare und Mails werden unverändert angezeigt. **Grenzen:** Infokästen, Zitate und Listen werden bis zu 8 Ebenen tief verschachtelt dargestellt, Tabellen mit höchstens 50 Spalten und 5000 Zellen; was darüber hinausgeht, erscheint als normaler Text. So kann kein Kommentar den Browser oder den Server lahmlegen.

## @-Erwähnungen

Bearbeiter holen Kollegen gezielt in ein Ticket: Im Antwortfeld (Desktop und Handy) **@** und ein paar Buchstaben tippen, Person auswählen (Klick/Tippen oder ↑/↓ und Enter bzw. Tab; Esc schließt die Liste). Im Kommentar erscheint der Name hervorgehoben, die eigene Erwähnung farbig.

- **Wer erwähnt werden kann:** in einer **internen Notiz** nur Bearbeiter; in einer **Antwort** außerdem Kunden, Teilnehmer und Genehmigende des Tickets. Wer das Ticket nicht sehen darf, wird nicht angeboten – und auch ein von Hand getippter Verweis wird beim Speichern zu reinem Text. Kunden erwähnen niemanden; Kommentare aus E-Mails auch nicht (Absender lassen sich fälschen).
- **Benachrichtigung:** Wer erwähnt wird, bekommt eine Mail vom Ticketsystem („[IT-12] Anna hat Sie erwähnt: …“) mit dem Kommentar und dem Link. Kunden und Teilnehmer, die die Antwort ohnehin per Mail bekommen, erhalten keine zweite. Wer sich selbst erwähnt, bekommt nichts. Bilder aus dem Kommentar kommen wie bei Antworten direkt in der Mail mit; erwähnte Bearbeiter des Projekts bekommen so auch Text und Bilder einer internen Notiz. Antworten auf die Mail eines Bearbeiters werden wie gewohnt zu internen Notizen. Abschaltbar unter *Kanäle: E-Mail → Benachrichtigungen*.
- **Wiederfinden:** *Erwähnt mich* in der Seitenleiste (Handy: Chip *Erwähnt* unter *Tickets*) listet alle Tickets mit einer Erwähnung; die Zahl daneben zählt die noch nicht geöffneten. Neue Erwähnungen sind in den Listen mit **@** markiert, der betreffende Kommentar im Ticket ebenfalls. Mit dem Öffnen des Tickets gilt die Erwähnung als gesehen.
- Erwähnungen werden nicht automatisch zu Teilnehmern oder Beobachtern – dafür gibt es *Anfrage-Teilnehmer*.

## Gespeicherte Filter und Warteschlangen

In der Ticketliste Filter, Suche und Sortierung einstellen und **Filter speichern** wählen. Der Filter erscheint links unter *Gespeicherte Filter* mit der aktuellen Anzahl (Handy: als Chip unter *Tickets*); die Liste trägt dann seinen Namen.

- **Persönlich:** Jeder Bearbeiter hat eigene Filter (bis zu 50). Andere sehen sie nicht.
- **Für ein Projekt:** Leitung und Vertretung eines Projekts (und Admins) wählen beim Speichern unter *Wer sieht ihn?* „Alle Bearbeiter von …“. Der Filter erscheint bei allen Bearbeitern des Projekts in der Seitenleiste, wenn das Projekt gewählt ist (Handy: als Chip), und zeigt immer nur Tickets dieses Projekts. Ändern können ihn Leitung, Vertretung und Admins; eine neue Leitung übernimmt ihn, bei archivierten Projekten ist er ausgeblendet. Bis zu 50 je Projekt.
- **Für alle Bearbeiter:** Admins wählen beim Speichern „Alle Bearbeiter“. Der Filter erscheint bei allen Bearbeitern als Warteschlange (mit Personen-Symbol). „Mir zugewiesen“ bezieht sich dabei auf die jeweilige Person.
- **Verwalten:** Das Symbol neben *Gespeicherte Filter* öffnet die Liste zum Umbenennen, Sortieren (↑/↓) und Löschen, getrennt nach *Für alle Bearbeiter*, Projekten und *Meine Filter*. Warteschlangen für alle ändern nur Admins, Projektfilter Leitung, Vertretung und Admins.
- Gespeichert werden nur Filter der Ticketliste (Projekt, Status, Typ, Priorität, Bearbeiter, Komponente, Stichwort, Suche, Sortierung …).

## Komponenten

*Administration → Komponenten* (oder *Projekte → Komponenten*)

Komponenten teilen ein Projekt in Zuständigkeiten auf. Jede hat einen Namen, eine kurze Beschreibung, eine **verantwortliche Person**, optional eine **Vertretung**, **Schlagwörter** und optional **Absender-Muster**.

- **Zuordnen:** Neue Mails werden mit den Komponenten **aller Projekte** verglichen und landen im Projekt der passenden Komponente (siehe [E-Mail](#e-mail)). Beim Anlegen eines Tickets in einem Projekt (Web, Handy, Servicekatalog) entscheidet zuerst ein passender Absender (z. B. `*@zabbix.firma.local`), sonst die Schlagwörter: Ein Treffer im Titel zählt 3, in der Beschreibung 1. Bei Gleichstand gewinnt die Komponente, die weiter oben steht. Ab 4 Buchstaben zählt ein Schlagwort auch als Teil eines Worts („drucker“ findet „Netzwerkdrucker“), kürzere nur als ganzes Wort („pc“ findet nicht „PCIe“).
- **Keine automatische Zuweisung:** Verantwortliche Person und Vertretung stehen nur zur Info bei der Komponente. Neue Tickets bleiben „Nicht zugewiesen“, bis sich ein Bearbeiter des Projekts das Ticket nimmt oder jemand es von Hand zuweist – so bleibt nichts bei jemandem liegen, der gerade nicht da ist. Bleibt ein Ticket ohne Zuweisung, erinnert die Mail an Leitung und Vertretung des Projekts.
- **Nachvollziehbar:** Der Verlauf zeigt „Komponente VPN & Fernzugriff (Schlagwörter: vpn, forticlient)“ (ältere Tickets können noch „zugewiesen an … (verantwortlich für …)“ zeigen – das gab es bis Version 1.41.0). Auch jede Änderung von Hand steht im Verlauf.
- **Mehrere Komponenten:** Ein Ticket kann bis zu 20 Komponenten haben, alle gleichwertig (z. B. „Drucker“ und „Netzwerk“). Bearbeiter ergänzen und entfernen sie im Ticket, beim Anlegen oder für mehrere Tickets auf einmal (Handy: unter *Alle Details*). Regeln und KI setzen immer nur eine, die passendste.
- **Testen:** Unter der Liste probierst du mit Titel, Beschreibung und Absender aus, welche Komponente ein Ticket bekäme und warum.
- **Beispiele übernehmen:** fertige Komponenten mit Beschreibung und deutschen wie englischen Schlagwörtern für IT-Support (Arbeitsplatz & PC, Drucker & Scanner, E-Mail & Kalender, Netzwerk & WLAN, VPN & Fernzugriff, Benutzerkonto & Kennwort, Telefonie & Mobilgeräte, Software & Lizenzen, Server & Speicher, Webseite & Intranet), Haustechnik (Heizung & Klima, Elektrik & Licht, Schließanlage & Schlüssel, Räume & Möbel, Sanitär & Wasser, Reinigung & Abfall, Gebäude & Außenanlagen, Sicherheit & Brandschutz) und Verwaltung/Service (Zugänge & Berechtigungen, Beschaffung, Personal, Finanzen & Reisekosten, Veranstaltungen & Medientechnik) – je mit vielen Schlagwörtern, damit möglichst viele Mails ohne eigene Arbeit richtig landen.
- **Liste und Berichte:** Filter und Spalte *Komponente* in der Ticketliste (bei gewähltem Projekt); unter *Berichte* Tickets, offene und Ø Lösungszeit je Komponente. Ein Ticket mit mehreren Komponenten erscheint und zählt bei jeder davon – die Summe im Bericht kann daher höher sein als die Zahl der Tickets.
- Komponenten sind nur für Bearbeiter sichtbar. Löschen nimmt den Tickets nur diese Komponente (die Tickets und ihre anderen Komponenten bleiben), archivierte Komponenten bleiben an alten Tickets sichtbar, werden aber nicht mehr zugeordnet. Beim Verschieben in ein anderes Projekt fallen die Komponenten weg.
- Liefert das Quellsystem beim **Import** Komponenten mit, kommen alle mit und werden im Zielprojekt angelegt, falls es sie noch nicht gibt. Bis Version 1.63 kam nur die erste mit: Ein erneuter Import ergänzt die übrigen, außer bei Tickets, deren Komponenten hier geändert wurden.
- **Bestehende Tickets einordnen:** Unten auf der Seite ordnest du Tickets ohne Komponente nachträglich zu – etwa nach dem Import oder wenn Komponenten neu dazukommen. *Vorschau* zeigt, wie viele es sind und wie viele eine Regel trifft; *Einordnen starten* wendet zuerst die Regeln an und schickt den Rest – wenn die KI-Funktion *Komponente erkennen* an ist – nacheinander an die KI (im Hintergrund, mit Fortschritt, jederzeit abbrechbar).
  - Standardmäßig nur offene Tickets; erledigte nur mit Haken bei *Auch erledigte Tickets*. Je Lauf gehen höchstens 1000 Tickets an die KI (für den Rest einfach erneut starten); vor dem Start steht, wie viel Text an die KI geht – bei einer KI im Internet mit Hinweis auf mögliche Kosten. Tickets, die die KI schon geprüft hat, überspringt der Lauf (außer mit Haken bei *Bereits von der KI geprüfte Tickets erneut prüfen*).
  - Die KI macht standardmäßig nur **Vorschläge**: Unter *KI-Vorschläge prüfen* übernimmst oder verwirfst du sie einzeln oder mehrere auf einmal. Wahlweise setzt sie die Komponente direkt („von KI“ im Verlauf).
  - Nachträglich gehen **keine Mails** raus, niemand bekommt Tickets **zugewiesen**, und die Zeit „Aktualisiert“ bleibt, damit Listen ihre Reihenfolge behalten. Der Verlauf zeigt, woher die Komponente kommt.

**Tipp – Komponenten sinnvoll schneiden:** nach Zuständigkeit, nicht nach Technik; lieber 6–12 Komponenten als 40; jede braucht eine verantwortliche Person; Schlagwörter aus echten Tickettiteln nehmen und mit dem Testfeld prüfen.

## Automatisierungsregeln

*Administration → Automatisierung* (Admins: jedes Projekt und *Alle Projekte*) bzw. *Automatisierung* in der Seitenleiste (Leitung und Vertretung: ihre Projekte)

Regeln nach dem Muster **„Wenn … dann …“**, ohne Programmieren:

- **Wenn:** Ticket erstellt · Status ändert sich (von/nach) · Kunde antwortet · Bearbeiter antwortet dem Kunden · Priorität oder Komponente ändert sich · **Frist läuft ab** (seit X Stunden/Tagen im Status, seit Erstellung oder letzter Änderung; geprüft alle 5 Minuten) · SLA-Warnung oder SLA verletzt.
- **Nur bei** (optional): Typ, Priorität, Status, Eingang (Mail/Web), zugewiesen ja/nein, Komponente (auch „ohne“), Wörter in Titel/Beschreibung, Absender-Muster.
- **Dann:** Antwort an den Kunden (Platzhalter wie `{kunde}`) · interne Notiz · Mail an Projektleitung, Vertretung, Bearbeiter, Komponenten-Verantwortliche oder ausgewählte Bearbeiter · Status oder Priorität setzen · Komponente hinzufügen oder setzen (ersetzt die vorhandenen) · zuweisen an eine **fest gewählte** Person.
- **Probelauf** vor dem Einschalten zeigt, welche Tickets die Regel treffen würde – ohne etwas zu ändern. Neue Regeln sind zunächst aus.
- **Beispielregeln** zum Übernehmen: Kunde meldet sich nicht (nach 7 Tagen erinnern, nach 14 Tagen schließen), Dringend ohne Bearbeiter, Konto gesperrt → Priorität hoch, Ohne Komponente → Hinweis an die Leitung.
- **Zusammenspiel:** Die Komponenten-Zuordnung (Schlagwörter, Absender, KI) läuft vorher, die eingebauten Abläufe bleiben (Antwort → „Wartet“, Kunde antwortet → „Offen“, SLA-Mails, Erinnerung an nicht zugewiesene Tickets). Zugewiesen wird nur über eine ausdrückliche Regel-Aktion – sonst nie.
- **Sicherheit:** Jede Aktion steht im Verlauf als „Automatisierung: <Regel>“, je Regel gibt es ein Protokoll. Regeln reagieren nie auf eigene Änderungen, Ketten brechen nach drei Regeln ab, zeitgesteuerte Regeln greifen je Phase einmal. Mehr als 200 Auslösungen pro Stunde schalten eine Regel ab (Mail an die Admins). Keine Lösch-Aktion, interne Notizen gehen nie hinaus, Mails nur an Benutzer und Rollen.

## Mehrere Tickets auf einmal bearbeiten

In *Alle Tickets* (Bearbeiter):
- **Auswählen:** Kästchen vor jeder Zeile, „alle“ im Kopf, Umschalt+Klick für einen Bereich, `x` für das mit `j`/`k` markierte Ticket.
- **Aktionsleiste:**
  - **Erledigen** und **Status:** jeweils mit optionalem Kommentar – wahlweise als Antwort an Kunden und Teilnehmer oder als interne Notiz, mit Vorlagen und Platzhaltern je Ticket. Mit Antwort gibt es keine zusätzliche „Erledigt“-Mail.
  - **Kommentieren:** Antwort oder interne Notiz für alle ausgewählten Tickets, ohne den Status zu ändern. Eine interne Notiz wird nie zur öffentlichen Antwort: Tickets eines Projekts, das man nicht bearbeitet, werden mit Fehler übersprungen.
  - **Verknüpfen …:** alle ausgewählten Tickets mit einem Ticket verknüpfen, z. B. „wird verursacht durch IT-42“; optional gleich mit Status und Kommentar. Bestehende Verknüpfungen bleiben, wie sie sind.
  - **Zuweisen**, **Priorität**
  - **Komponenten:** eine hinzufügen (die vorhandenen bleiben) oder entfernen, wenn alle ausgewählten Tickets aus einem Projekt stammen – wie eine Änderung im Ticket: Eintrag im Verlauf, keine Mail, niemand wird automatisch zugewiesen.
  - **In ein anderes Projekt verschieben**
- Jede Änderung landet im Verlauf des Tickets. Klappt ein Ticket nicht, laufen die anderen trotzdem durch, und die Meldung nennt es.

**Tickets werden nie gelöscht**, auch nicht von Admins, damit der Verlauf nachweisbar bleibt. Was erledigt ist, wird auf „Erledigt“ gesetzt. Gegen Spam hilft eine Absender-Regel „Ignorieren“. Ein Projekt lässt sich nur löschen, wenn seine Tickets dabei in ein anderes Projekt verschoben werden; Antwortvorlagen, Wissensartikel und Katalog-Angebote des Projekts ziehen mit um. Wird ein Projekt ohne Tickets ohne Ziel gelöscht, werden seine geteilten Antwortvorlagen persönliche Vorlagen des löschenden Admins und seine Angebote abgeschaltet. Soll es samt Tickets erhalten bleiben, archiviert man es stattdessen.

## Verknüpfungen und Unteraufgaben

In der Ticketansicht (Bearbeiter) unter *Verknüpfungen* – oder schneller über **Verknüpfen** oben neben dem Status; auf dem Handy unter *Details*. Viele Tickets auf einmal verknüpft die Mehrfachauswahl. Im Feld für das Ticket sucht man nach Nummer oder Stichwort (Titel, Beschreibung, Kommentare); solange es leer ist, gibt es Vorschläge: **mögliche Ursache** (offene Probleme und Major Incidents) und **ähnliche Tickets** (dieselben auffälligen Wörter in Titel und Beschreibung, ohne schon verknüpfte).

- **Verknüpfen:** „bezieht sich auf“, „ist Duplikat von“, „blockiert“ / „wird blockiert von“, „verursacht“ / „wird verursacht durch“, „ist Unteraufgabe von“ / „hat Unteraufgabe“. Die Gegenseite sieht die Verknüpfung automatisch, beide Tickets bekommen einen Verlaufseintrag. Bei „ist Duplikat von“ lässt sich das Ticket gleich auf „Erledigt“ setzen.
- **Unteraufgaben:** direkt anlegen (Aufgabe im selben Projekt) oder bestehende Tickets unterordnen. Ein Fortschrittsbalken zeigt „x von y erledigt“. Ein Ticket hat höchstens ein übergeordnetes Ticket, Kreise werden abgelehnt.
- Verknüpfungen sehen nur Bearbeiter; höchstens 50 je Ticket.

## Auswirkung, Dringlichkeit und Major Incident

- **Priorität nach ITIL:** In den Details setzen Bearbeiter *Auswirkung* und *Dringlichkeit* (hoch/mittel/niedrig). Sind beide gesetzt, ergibt sich die Priorität aus der Matrix (z. B. hoch × hoch = Sehr hoch, mittel × mittel = Mittel). Von Hand lässt sie sich weiterhin ändern.
- **Major Incident:** Eine Störung mit vielen Betroffenen über den Knopf *Major Incident* kennzeichnen. Alle Bearbeiter sehen sie oben als roten Hinweis. Betroffene Tickets hängst du über *Verknüpfen → verursacht* an. **Info an alle Betroffenen** schreibt dieselbe Antwort in den Major Incident und alle offenen betroffenen Tickets, sodass jeder Kunde und Teilnehmer sie per Mail bekommt. Optional werden danach alle auf „Erledigt“ gesetzt.

## Service Level (SLA)

*Administration → Service Level* (standardmäßig aus):

- **Ziele je Priorität** für die **erste Reaktion** (erste öffentliche Antwort eines Bearbeiters) und die **Lösung**, in Geschäftsstunden. Vorgabe: Sehr hoch 0,5 / 4 Std, Hoch 2 / 16, Mittel 8 / 40, Niedrig 16 / 80.
- **Geschäftszeiten** (Wochentage, Beginn, Ende) und **Feiertage** (eine Zeile je Tag, `2026-12-24 Heiligabend`). Außerhalb läuft keine SLA-Zeit; maßgeblich ist die Zeitzone `TZ` des Containers.
- **„Wartet“ hält die Lösungszeit an** (abschaltbar).
- Gilt für Störungen, Anfragen und Fragen von Benutzern, nicht für Aufgaben und eigene Tickets der Bearbeiter und nicht für importierte Tickets.
- **Anzeige:** In der Ticketansicht stehen beide Uhren mit Restzeit, grün, gelb ab 80 % (einstellbar) und rot bei Überschreitung. In der Ticketliste gibt es eine SLA-Spalte, in der Seitenleiste die Ansicht **SLA gefährdet** mit Zähler.
- **Warnung:** Bei Erreichen der Warnschwelle und bei Überschreitung bekommt der Bearbeiter eine Mail (ohne Bearbeiter die Projektleitung), jeweils einmal. Der Verlauf hält es fest.

## Problem-Management

- **Problem anlegen:** In einer Störung über *Problem anlegen*. Das Problem wird gleich mit der Störung verknüpft. Probleme legen nur Bearbeiter an; die Seitenleiste zeigt offene **Probleme** mit Zähler.
- **Felder:** *Ursache*, *Workaround* und **Bekannter Fehler** (Ursache und Workaround sind bekannt, die endgültige Lösung steht noch aus).
- **Betroffene Störungen** hängen über *Verknüpfen → verursacht* am Problem. Dort sehen Bearbeiter oben „Ursache bekannt“ mit dem Workaround und übernehmen ihn mit einem Klick in die Antwort.
- **Störungen informieren:** schreibt dieselbe Antwort in alle offenen betroffenen Störungen, z. B. wenn die Lösung eingespielt ist.

## Change-Management

Tickettyp **Change** (nur Bearbeiter), mit eigenem Abschnitt im Ticket:

- **Arten:**
  - **Normal:** braucht eine Genehmigung.
  - **Standard:** vorab genehmigte Routine nach einer Vorlage, ohne Genehmigung.
  - **Notfall:** sofort umsetzen, Genehmigung nachträglich.
- **Felder:** Grund, Risiko, betroffene Dienste und Geräte, geplanter Beginn und geplantes Ende, Umsetzungs-, Rückfall- und Testplan.
- **Ablauf:** Entwurf → Zur Genehmigung → Genehmigt/Abgelehnt → Geplant → In Umsetzung → Überprüfung → Abgeschlossen. Der Ticketstatus folgt automatisch. Fehlende Pflichtangaben nennt Helfi.Space beim jeweiligen Schritt.
- **Genehmigung (CAB):** Genehmiger und Regel („eine Zustimmung genügt“ oder „alle müssen zustimmen“) unter *Administration → Change*. Genehmiger bekommen eine Mail und entscheiden im Ticket (mit Kommentar) oder über die Ansicht **Meine Genehmigungen**. Jede Entscheidung steht im Verlauf. Nach einer Ablehnung lässt sich der Change überarbeiten und neu vorlegen. Genehmiger müssen weder Admin noch Bearbeiter des Projekts sein: Sie sehen im Ticket den Genehmigungsbereich und entscheiden dort; die Phase wechselt danach von selbst. Dazu sehen sie den Plan des Changes nur lesend (Art, Risiko, Zeitfenster, betroffene Dienste und Geräte, Grund, Umsetzungs-, Rückfall- und Testplan) – auch nach ihrer Entscheidung, aber keine internen Notizen und nichts zum Bearbeiten.
- **Vorlagen für Standard-Changes** (z. B. Firmware-Update) unter *Administration → Change*, im Change mit einem Klick übernommen.
- **Abschluss:** Ergebnis „Erfolgreich“, „Mit Problemen“ oder „Zurückgerollt“. Bei den beiden letzten ist eine Nachbetrachtung Pflicht.
- **Change-Kalender** in der Seitenleiste: Monatsansicht aller geplanten Changes, zeitliche Überschneidungen sind rot markiert.

## Wissensdatenbank

*Wissensdatenbank* in der Seitenleiste; für Benutzer heißt sie *Hilfe & Wissen*. Auf dem Handy steht in der Leiste unten kurz *Wissen*.

- **Artikel** mit Titel, Kategorie und formatiertem Inhalt. Sichtbarkeit **intern** (nur die Personen des Projekts) oder **öffentlich** (alle Angemeldeten).
- **Je Projekt:** Jeder Artikel gehört zu einem Projekt (z. B. IT oder Haustechnik).
  - **Öffentliche** Artikel lesen und kommentieren alle Angemeldeten, **interne** nur die Personen des Projekts und Admins – auch nicht in Suche, Seitenbaum, Kategorien oder Bildern.
  - **Anlegen, bearbeiten, verschieben, löschen**, Versionen, Rückmeldungen und Kommentare als erledigt markieren: nur die Personen des Projekts (und Admins) – auch bei öffentlichen Artikeln. Die IT ändert also keine Artikel der Haustechnik und umgekehrt.
  - **Unterseiten erben das Projekt** ihrer übergeordneten Seite. Verschiebt man eine Seite unter eine Seite eines anderen Projekts, wandert sie samt Unterseiten mit (dafür muss man in beiden Projekten arbeiten). Das Projekt einer Seite der obersten Ebene stellst du im Editor um, die Unterseiten folgen.
  - Wer in mehreren Projekten arbeitet, wählt beim neuen Artikel das Projekt; in der Liste filtern Chips nach Projekt.
  - Artikel von vor dem Update gehören zum **Standardprojekt** (*Administration → Projekte*).
- **Suche** über Titel und Inhalt, Titeltreffer zuerst; Filter nach Kategorie. Lesehäufigkeit je Artikel für Bearbeiter.
- **Editor:** Bearbeiten im fertigen Aussehen mit Werkzeugleiste: Überschriften, Fett/Kursiv/Unterstrichen/Durchgestrichen, Aufzählung, nummerierte Liste, Checkliste, Zitat, Codeblock, Infobox (Hinweis, Tipp, Warnung), Tabelle, Trennlinie, Link (auch auf Tickets wie `IT-42` oder Artikel `KB-3`), Emoji und Bilder (andere Dateien unter *Anhänge*, siehe unten). Bilder kommen per Strg+V, Drag & Drop oder Knopf hinein, mit Größe und Bildunterschrift. Markdown-Kürzel beim Tippen (`# `, `- `, `1. `, `[] `, `> `, ```` ``` ````, `---`), Tastenkürzel (Strg+B/I/U/K/E/S). Einfügen aus Word oder Webseiten übernimmt Überschriften, Listen, Tabellen und Links; Bilder von fremden Adressen werden nicht übernommen. Ungespeicherte Änderungen sichert der Browser als Entwurf. Gespeichert wird schlichter Text im Markdown-Stil, kein HTML.
- **Inhaltsverzeichnis** in der Artikelansicht ab drei Überschriften.
- **Anhänge:** PDFs, Word-, Excel- und andere Dateien hängst du im Editor unter *Anhänge* an (Knopf *Datei anhängen* oder hineinziehen), bis zu 20 je Artikel. Sie stehen unter dem Artikel zum Herunterladen, am PC, auf dem Handy und im Druck (als Liste). Wer den Artikel lesen darf, darf auch die Anhänge laden; Dateien werden immer heruntergeladen, nie im Browser geöffnet. Die Suche findet auch Dateinamen, die Artikelliste zeigt eine Büroklammer mit der Anzahl. Anhänge gehören zum Artikel, nicht zu einer Version: Wiederherstellen einer alten Version lässt sie unverändert. Hochgeladene, aber nicht gespeicherte Dateien verfallen nach zwei Tagen (bei *Abbrechen* sofort).
- **Versionen:** Jedes Speichern ist eine Version (mit optionaler Änderungsnotiz). *Version n · Verlauf* am Artikel zeigt alle Versionen; zwei davon lassen sich wortgenau vergleichen (entfernt rot, neu grün), ältere ansehen und wiederherstellen – das legt eine neue Version an, der Verlauf bleibt vollständig.
- **Vorlagen:** „Neuer Artikel“ beginnt mit der Wahl: leere Seite, Anleitung, Störung beheben (FAQ), Checkliste, Bekannter Fehler oder eine eigene Vorlage. Eigene Vorlagen entstehen im Editor über *Als Vorlage speichern* und werden unter *Wissen → Vorlagen* gepflegt.
- **Seitenbaum:** Artikel können unter anderen stehen (*Liegt unter* im Editor, *Unterseite* am Artikel, am PC per Ziehen im Seitenbaum; *Neuer Ordner* legt eine Sammelseite ohne eigenen Text an), beliebig tief. Die Startseite zeigt den Baum und die zuletzt geänderten Artikel, jeder Artikel den Pfad, den Baum links (auf dem Handy hinter *Seiten*) und seine Unterseiten. Benutzer sehen nur öffentliche Seiten; eine öffentliche Seite unter einer internen rückt für sie eine Ebene hoch. Beim Löschen rücken Unterseiten eine Ebene hoch. Verschieben legt keine neue Version an.
- **Drucken / PDF:** eigenes Drucklayout (nur Titel, Pfad, Stand und Inhalt; keine Umbrüche mitten in Bildern, Tabellen oder Infoboxen). Mit Unterseiten entsteht ein Dokument mit Inhaltsverzeichnis, jede Seite beginnt auf einem neuen Blatt. Im Druckdialog „Als PDF speichern“ wählen.
- **„War dieser Artikel hilfreich?“** 👍/👎 unter jedem Artikel, am PC und auf dem Handy: eine Stimme pro Konto, erneuter Klick nimmt sie zurück. Nach 👎 kann man kurz schreiben, was gefehlt hat – das sehen nur Bearbeiter (*Rückmeldungen* am Artikel). Bearbeiter sehen die Bewertung in der Artikelliste, der Filter *Braucht Überarbeitung* zeigt Artikel mit 👎-Stimmen, die meisten zuerst. Nach einer Überarbeitung setzt *Bewertung zurücksetzen* die Stimmen auf null; die Notizen bleiben als frühere Rückmeldungen erhalten.
- **Kommentare:** Wer einen Artikel sehen darf, kann ihn kommentieren (auch Benutzer bei öffentlichen Artikeln). Autor und letzter Bearbeiter bekommen eine Mail, die Personen des Projekts markieren Kommentare als erledigt, eigene lassen sich löschen. Die Artikelliste zeigt offene Kommentare.
- **Vorschläge beim Melden:** Tippt ein Benutzer im Dialog „Ticket erstellen“ die Zusammenfassung, erscheinen passende öffentliche Artikel („Vielleicht hilft das schon“). Sie öffnen sich, ohne dass die Meldung verloren geht.
- **Aus einem Ticket:** *Wissensartikel* im Ticket legt einen Entwurf an, mit Beschreibung, letzter Antwort und bei Problemen mit Ursache und Workaround. Vor dem Veröffentlichen persönliche Angaben entfernen. Der Verlauf des Tickets verweist auf den Artikel.
- **Bekannte Fehler:** Reiter mit allen Problemen, die als bekannter Fehler markiert sind, samt Workaround.
- **Import** <sup>Admin</sup> aus Confluence oder der Wissensdatenbank von Zammad, Zendesk, Freshdesk, GLPI und Znuny/OTRS: siehe [Wissensartikel importieren](#wissensartikel-importieren).
- **Beispiel-Artikel:** *Beispiele* (Bearbeiter) übernimmt fertige Musterartikel – „So meldest du ein Problem richtig“, „VPN einrichten“, „Drucker hinzufügen“, „Kennwort ändern oder vergessen“, „Abwesenheitsnotiz einrichten“ – auf Deutsch oder Englisch. Sie werden **intern** angelegt: Angaben in eckigen Klammern anpassen, dann öffentlich machen.

## Portal für Benutzer

Benutzer landen beim Aufruf der Startseite im **Portal** (`/portal`) – nur mit Anmeldung.

- **Oben:** Begrüßung und eine Suche über die Angebote des Servicekatalogs und die öffentlichen Anleitungen aller Abteilungen.
- **Meine Anfragen:** drei Zähler – *Aktiv*, *Wartet auf dich* (Status „Wartet“: die IT hat geantwortet oder nachgefragt) und *Erledigt* – und die letzten eigenen Anfragen. Ein Klick auf einen Zähler öffnet genau die gezählten eigenen Anfragen (am Computer und auf dem Handy); die Statusauswahl der Liste hat dafür die Option *Aktiv*.
- **Abteilungen:** jedes Projekt mit „Im Portal zeigen“ als Kachel mit Symbol, Farbe, Kurzbeschreibung und der Zahl der Angebote und Anleitungen.
- **Abteilungsseite** (`/portal/<projekt>`, z. B. `/portal/hm`): optionaler Hinweis oben (z. B. eine Notfallnummer), die Angebote der Abteilung, **Anderes Anliegen melden** (das Ticket landet fest in diesem Projekt) und rechts die zuletzt aktualisierten öffentlichen Artikel (häufige Fragen).
- **Einrichten** <sup>Admin</sup>: im Projekt-Dialog unter *Im Portal* – anzeigen ja/nein, Kurzbeschreibung, Hinweis, Symbol, Farbe und Reihenfolge. Nach dem Update sind alle Projekte sichtbar; Symbol und Kurzbeschreibung lohnt es sich nachzutragen.
- **Startseite für Benutzer** (*Administration → Tickets → Allgemein*): *Portal* (Standard) oder *Meine Anfragen* wie bisher. Gilt nur beim direkten Aufruf der Startseite – Links aus Mails führen immer direkt zum Ticket, zur Genehmigung oder zum Artikel. **Bearbeiter und Admins** landen immer bei den Tickets; das Portal erreichen sie über *Portal* in der Seitenleiste.
- **Handy:** In der App ist das Portal der erste Reiter, daneben *Anfragen* (ist als Startseite *Meine Anfragen* gewählt, umgekehrt); die Abteilungsseite führt mit *Anderes Anliegen melden* zum Melden-Formular mit vorgewähltem Projekt.

## Servicekatalog

Standardanfragen mit eigenem Formular, z. B. „Neuer Mitarbeiter“, „Software-Wunsch“ oder „Zugang zu einem Laufwerk“. Jedes Angebot gehört zu einem **Projekt**; Anfragen daraus landen dort.

- **Wer pflegt den Katalog:** Admins unter *Administration → Servicekatalog*, außerdem **Leitung und Vertretung** eines Projekts über *Servicekatalog → Katalog verwalten* – sie sehen und ändern nur die Angebote ihres eigenen Projekts. Andere Bearbeiter des Projekts dürfen den Katalog nicht ändern.
- **Nach Projekt gruppiert:** Die Übersicht zeigt die Angebote je Projekt (alphabetisch). Angebote aus der Zeit vor den Projekten stehen unter **Noch keinem Projekt zugeordnet** (Benutzer sehen dort „Weitere Angebote“). Sie werden weiter angeboten – Anfragen landen im Standardprojekt –, aber **nicht automatisch** verschoben: Der Admin öffnet sie und wählt das Projekt. Angebote eines archivierten Projekts erscheinen dort ebenfalls. Angebote eines früher gelöschten Projekts werden abgeschaltet und keinem Projekt zugeordnet; ein neues Projekt mit demselben Kürzel übernimmt sie nie.
- **Formular:** Felder vom Typ Text, mehrzeilig, Auswahl, Häkchen oder Datum, jeweils optional als Pflichtfeld. Die Antworten stehen übersichtlich in der Beschreibung des Tickets (Typ *Anfrage*).
- **Service anfordern** in der Seitenleiste zeigt Benutzern und Bearbeitern alle Angebote als Kacheln.
- **Genehmigung (optional):** Pro Angebot legst du fest, wer zustimmen muss und ob eine Zustimmung genügt oder alle zustimmen müssen. Genehmigende fügst du über die Personensuche hinzu; das dürfen auch Personen ohne Bearbeiter-Rolle sein, etwa Vorgesetzte; sie sehen dann nur die Anfragen, über die sie entscheiden. Sie bekommen eine Mail und finden offene Entscheidungen unter **Meine Genehmigungen**.
- **Ergebnis:** Die Entscheidung kommt als Antwort ins Ticket, der Kunde bekommt sie also auch per Mail. Eine Ablehnung schließt die Anfrage.
- **Text bleibt, wie genehmigt:** Solange die Genehmigung läuft und nachdem sie erteilt ist, kann der Kunde Titel und Beschreibung nicht mehr ändern – sonst wäre etwas anderes genehmigt, als umgesetzt wird. Ergänzungen schreibt er als Kommentar; Bearbeiter können den Text weiter korrigieren.
- **Beispiele übernehmen (Admins):** *Beispiele* legt typische Angebote mit fertigem Formular an – neue Mitarbeiterin/neuer Mitarbeiter, Ausscheiden, Software installieren, Zugriff auf Laufwerk oder Ordner, Hardware bestellen, WLAN für Gäste, Verteiler oder Gruppenpostfach – auf Deutsch oder Englisch. Sie sind zunächst **ausgeschaltet** und noch keinem Projekt zugeordnet: Projekt wählen, Felder und Genehmigende prüfen, dann einschalten.

## Geräte & Dienste

Ein schlankes Verzeichnis der IT-Ausstattung und Dienste (CI-Verzeichnis), nur für Bearbeiter: *Geräte & Dienste* in der Seitenleiste.

- **Einträge** mit Name (z. B. `PC-0001`), Art (Arbeitsplatz, Server, Netzwerk, Drucker, Telefon/Mobil, Dienst, Anwendung, Sonstiges), Status (in Betrieb, in Wartung, ausgemustert), Standort, Benutzer bzw. Verantwortlichem, IP-Adresse, Seriennummer, Hersteller, Modell und Beschreibung. Suche über alle Angaben; ausgemusterte Einträge sind standardmäßig ausgeblendet.
- **Im Ticket** verknüpfst du betroffene Geräte und Dienste im Abschnitt *Geräte & Dienste*. Das funktioniert für alle Tickettypen, auch für Changes (betroffene Dienste) und Probleme. Eine Zahl am Eintrag zeigt, dass noch weitere offene Tickets dazu existieren.
- **Verlauf je Eintrag:** Alle Tickets zu einem Gerät oder Dienst auf einen Blick, z. B. um wiederkehrende Störungen zu erkennen.
- **CSV-Import** (Administratoren) aus der Inventarisierung: erste Zeile = Spaltennamen (u. a. Name/Hostname, Typ, Standort, IP-Adresse, Seriennummer, Hersteller, Modell, Benutzer, Status). Trennzeichen `;`, `,` oder Tab. Vorhandene Einträge mit gleichem Namen werden aktualisiert.
- **Löschen** nur Administratoren, und nur, solange keine Tickets verknüpft sind. Danach setzt du den Eintrag auf „ausgemustert“; der Verlauf bleibt erhalten.

## Zufriedenheitsumfrage

Einschalten unter *Administration → Tickets → Allgemein → Zufriedenheitsumfrage* (Standard: aus).

- **In der „Erledigt“-Mail** bekommt der Kunde fünf Links von „sehr zufrieden“ bis „sehr unzufrieden“. Ein Klick genügt, eine Anmeldung ist nicht nötig. Auf der Seite kann er die Sterne noch ändern und freiwillig einen Kommentar schreiben. Anfrage-Teilnehmer bekommen keine Links.
- **Im Ticket** können angemeldete Kunden ebenfalls bewerten. Bearbeiter sehen die Bewertung samt Kommentar oben im Ticket; Änderungen der Sterne stehen im Verlauf.
- **Sicherheit:** Jeder Link enthält ein zufälliges Token, gespeichert wird nur dessen Hash. Der Link gilt eine einstellbare Zahl von Tagen (Standard 14) und zeigt nur Ticketnummer und Titel. Wird das Ticket wieder geöffnet und erneut erledigt, gibt es eine neue Umfrage; der alte Link verfällt.
- **Auswertung** unter *Berichte → Zufriedenheit*: Durchschnitt, Rücklaufquote, Verteilung der Sterne, Werte je Bearbeiter und die neuesten Kommentare. Probleme und Changes werden nicht abgefragt.

## Auf dem Smartphone

Auf dem Handy öffnet sich Helfi.Space automatisch in einer eigenen, app-artigen Oberfläche (unter `/m`). Tablets und Computer bekommen weiter die gewohnte Ansicht.

- **Unten eine Tab-Leiste:** *Meine Arbeit* (Bearbeiter) bzw. *Portal* und *Anfragen* (Benutzer, siehe [Portal](#portal-für-benutzer)), *Tickets* (Bearbeiter), der runde **＋**-Knopf, *Wissen* und *Ich*. Seiten schieben sich wie in einer App herein; Zurück per Knopf, Wisch vom linken Rand oder Zurück-Taste. Listen lassen sich nach unten ziehen zum Aktualisieren.
- **Melden (＋):** Problem melden mit Titel, Beschreibung, **Foto aufnehmen** oder **Datei**; Bearbeiter wählen zusätzlich Projekt, Typ und Priorität (wie am PC). Schon beim Tippen des Titels schlägt Helfi.Space passende Wissensartikel vor. Gibt es einen Servicekatalog, stehen seine Angebote als große Kacheln daneben – mit allen Feldarten, Pflichtfeldern und Genehmigung. Ein nicht abgeschickter Entwurf bleibt erhalten, bis der Tab geschlossen wird.
- **Ticket:** Kommentare wie ein Chat, Antwortleiste unten mit Fotos und Dateien; Bearbeiter blenden über *Alle* auch den Verlauf (Status, Zuweisungen …) ein – das Handy merkt sich die Wahl. Bearbeiter schreiben auch interne Notizen, nutzen Vorlagen, ändern Status, Bearbeiter, Priorität, Typ und Teilnehmer, verknüpfen Tickets und genehmigen Anfragen. Titel und Beschreibung ändern Bearbeiter und der Kunde selbst.
- **Wissen:** Suche, Kategorien, *Zuletzt angesehen*, *Meistgelesen* und der Seitenbaum zum Durchklicken. Artikel mit Inhaltsverzeichnis, seitlich scrollenden Tabellen und Kommentaren. Bearbeitet werden Artikel am PC (die App zeigt dafür den Hinweis *Bearbeiten geht am Computer.*). Benutzer sehen nur öffentliche Artikel.
- **Ich:** Name, E-Mail und Kennwort (lokale Konten), Sprache, **Passkeys** (Face ID, Fingerabdruck), **Zwei-Faktor-Anmeldung** direkt auf dem Handy (geheimer Schlüssel zum Kopieren und Knopf *In Authenticator-App öffnen* statt QR-Code, der QR-Code bleibt für ein zweites Gerät; danach die Wiederherstellungscodes zum Kopieren oder Teilen), Neuigkeiten und *Desktop-Ansicht*.
- **Als App installieren:** iPhone/iPad: in Safari *Teilen* → *Zum Home-Bildschirm*. Android: in Chrome ⋮ → *App installieren* (oder der Knopf unter *Ich → App installieren*). Helfi.Space startet dann im Vollbild mit eigenem Symbol; ein kleiner Service Worker hält nur die Programmdateien bereit und zeigt ohne Verbindung eine Hinweisseite. Neue Versionen kommen automatisch („Neue Version – Neu laden“).
- **Umschalten:** Im Handy-Browser wechselt *Ich → Desktop-Ansicht* dauerhaft zur gewohnten Ansicht, im Benutzermenü führt *Handy-Ansicht* zurück. Seiten, die es nur am PC gibt (Administration, Berichte, Board …), öffnen sich dort in der Desktop-Ansicht.
- **Als App installiert** bleibt Helfi.Space immer in der Handy-Ansicht – ohne Adressleiste gäbe es sonst keinen Weg zurück. Den Schalter *Desktop-Ansicht* gibt es dort nicht, die Original-Mail und Bilder (Anhänge, Bilder in Antworten und Wissensartikeln) öffnen sich in einem Fenster innerhalb der App, und jede Desktop-Adresse (alter Link, Anmeldung über SSO, früher gewählte Desktop-Ansicht) führt zurück in die App; Seiten, die es nur am PC gibt, zur Startseite.
- **Datenschutz:** Fotos werden ohne Standortdaten hochgeladen: Kamerafotos (JPEG) werden auf dem Handy immer neu gespeichert, dabei fallen Metadaten wie der Aufnahmeort (EXIF/GPS) weg; große Bilder (über 2560 px) werden zusätzlich verkleinert. Bilder, die der Browser nicht lesen kann (z. B. HEIC), gehen unverändert hoch. Ticketdaten, Anhänge und Antworten des Servers werden **nicht** auf dem Gerät zwischengespeichert (`Cache-Control: no-store`, auch Bilder in Wissensartikeln) – nur die Programmdateien. Nicht gesendete Entwürfe gehören zum Konto und werden beim Abmelden, bei abgelaufener Sitzung und bei einem Kontowechsel gelöscht; nicht gesendete Uploads löscht der Server nach einem Tag. Es wird nichts aus dem Internet geladen.

Die Desktop-Ansicht bleibt auch auf schmalen Bildschirmen benutzbar (Menü als Schublade, Listen als Karten, Dialoge im Vollbild).

## Emojis

In Kommentaren, Beschreibungen und Antwortvorlagen:

- **🙂-Knopf** in der Werkzeugleiste des Kommentarfelds (in anderen Textfeldern unten rechts): Auswahl mit Suche (deutsch und englisch, z. B. „daumen“ oder „drucker“), Gruppen und „Zuletzt verwendet“.
- **Beim Tippen:** `:dau` schlägt 👍 vor (Pfeiltasten, Enter oder Tab übernimmt, Esc schließt). Ein fertiger Kurzname wie `:tada:` wird sofort zu 🎉. Uhrzeiten wie `12:30` und Adressen bleiben unberührt.
- **Klassische Smileys** werden beim Tippen umgewandelt, sobald danach ein Leerzeichen kommt (oder beim Absenden): `:)` → 🙂, `;)` → 😉, `:D` → 😄, `:(` → 🙁, `:P` → 😛, `:O` → 😮, `<3` → ❤️, `(y)` → 👍. Nur wenn sie allein stehen, `C:)` bleibt also unverändert. **Strg+Z** macht die Umwandlung sofort rückgängig.
- Angezeigt wird mit der Emoji-Schrift des Betriebssystems; es wird nichts aus dem Internet geladen. In E-Mails kommen die Emojis ganz normal an.

## Antwortvorlagen

Für Antworten, die immer wieder gleich sind (z. B. „Bitte starten Sie den Rechner neu“):

- **Einfügen:** im Kommentarfeld auf **Vorlage** klicken, tippen zum Suchen, mit Enter oder Klick einfügen. Der Text landet an der Cursorposition und lässt sich vor dem Speichern noch anpassen. Funktioniert für Antworten und interne Notizen. Nur Bearbeiter sehen die Vorlagen.
- **Platzhalter:** `{kunde}`, `{ticket}`, `{titel}`, `{bearbeiter}` (englisch `{customer}`, `{title}`, `{agent}`) werden beim Einfügen ersetzt. Ältere Vorlagen mit `{melder}` bzw. `{reporter}` funktionieren weiter.
- **Anlegen:**
  - Text im Kommentarfeld schreiben und **Als Vorlage speichern** wählen.
  - Vorlagen für alle pflegen Admins unter *Administration → Antwortvorlagen*. Optional gehört eine solche Vorlage zu einem **Projekt**: Dann sehen sie nur dessen Bearbeiter, und nur in dessen Tickets. Ohne Projekt gilt sie für alle.
  - **Projektleitung und Vertretung** pflegen die gemeinsamen Vorlagen **ihres** Projekts selbst – im *Profil* unter *Antwortvorlagen meiner Projekte* oder direkt im Ticket mit *Als Vorlage speichern* → *Gemeinsam für das Projekt*. Vorlagen für alle Projekte bleiben bei den Admins; Komponenten-Verantwortliche und die übrigen Bearbeiter nutzen die Vorlagen nur. Wer die Leitung abgibt oder das Projekt archiviert, verliert das Recht sofort.
  - Persönliche Vorlagen pflegt jeder Bearbeiter in seinem *Profil*; sie sieht nur er selbst.
- **Beispiele übernehmen:** Unter *Administration → Antwortvorlagen* legt *Beispiele* zehn häufige Antworten für alle an (Eingang bestätigen, weitere Angaben nötig, bitte neu starten, Kennwort zurückgesetzt, Fernwartung vereinbaren, wartet auf Hersteller, Hardware bestellt, bekannte Störung, gelöst – bitte bestätigen, schließen ohne Rückmeldung), mit Platzhaltern, auf Deutsch (Sie-Form) oder Englisch. Vorhandene mit gleichem Titel werden übersprungen.

## Berichte

*Berichte* (für alle Bearbeiter sichtbar) zeigt, wer wie viele Tickets bearbeitet und erledigt hat:

- **Zeitraum:** letzte 7, 30 oder 90 Tage, dieses Jahr oder frei wählbar; optional ein Projekt.
- **Kennzahlen:** erstellt, erledigt, aktuell offen.
- **Diagramme:**
  - „Erledigt pro Bearbeiter“
  - „Erstellt und erledigt“ je Tag, ab 93 Tagen je Woche; beim Überfahren mit der Maus erscheinen die Werte
- **Tabelle je Bearbeiter**, nach jeder Spalte sortierbar und als CSV herunterladbar (Text, der mit `=`, `+`, `-` oder `@` beginnt, bekommt ein `'` davor, damit Excel ihn nicht als Formel ausführt):
  - **Erledigt:** von der Person auf „Erledigt“ gesetzt (laut Verlauf)
  - **Offen zugewiesen:** aktueller Stand
  - **Bearbeitet:** Tickets mit eigener Änderung oder eigenem Kommentar
  - **Antworten und interne Notizen**
  - **Ø Lösungsdauer:** von „erstellt“ bis „erledigt“
- **Nach Komponente** (sobald Komponenten genutzt werden): im Zeitraum erstellte Tickets, davon offen, und Ø Lösungsdauer; ein Klick öffnet die gefilterte Liste
- **ITIL-Kennzahlen** für denselben Zeitraum:
  - **Servicequalität:** erledigte Anfragen und Störungen, beim ersten Kontakt gelöst (höchstens eine Antwort der IT, der Kunde musste danach nicht noch einmal schreiben, nie wieder geöffnet), Quote der Wiedereröffnungen, Major Incidents. Eigene Tickets der IT zählen nicht.
  - **SLA-Einhaltung** für Reaktion und Lösung, gesamt und je Priorität (wenn SLAs eingeschaltet sind)
  - **Changes je Monat:** Arten, abgelehnte, Ergebnisse, Erfolgsquote und Anteil der Notfall-Changes
  - **Probleme:** neu, gelöst, offen, bekannte Fehler
  - **Zufriedenheit** (wenn die Umfrage eingeschaltet ist)

## Tastenkürzel

`?` zeigt alle Kürzel in der Oberfläche. Sie greifen nie, während man in ein Feld schreibt.

| Wo | Taste | Wirkung |
|---|---|---|
| überall | `c` | Ticket erstellen |
| | `/` | Suchen |
| | `g` dann `b` / `i` / `m` | Board / alle Tickets / Meine Arbeit |
| Ticket | `i` | mir zuweisen |
| | `a` | Bearbeiter wählen |
| | `m` | kommentieren |
| | `e` | Titel bearbeiten |
| | `l` | Stichwörter bearbeiten |
| | `.` | Aktionen mit Suche (Status, Priorität, Typ, Vorlage …) |
| | `Strg` + `Enter` | Kommentar speichern |
| Listen | `j` / `k` | nächstes / voriges Ticket |
| | `o` / `Enter` | markiertes Ticket öffnen |
| | `x` | markiertes Ticket auswählen (Mehrfachauswahl) |

`Enter` auf einem Link oder Knopf, der den Fokus hat, löst diesen aus. Die mit `j`/`k` markierte Zeile öffnet `Enter` nur, wenn der Fokus nicht auf einem Bedienelement liegt.

## Import aus einem anderen Ticketsystem

*Administration → Import*

Helfi.Space übernimmt Tickets mit Kommentaren und Anhängen aus

- **Zammad** (REST-API, Zugriffstoken),
- **Znuny / OTRS** (Webservice über das Generic Interface),
- **GLPI** (REST-API `apirest.php`, GLPI 9.5 bis 11),
- **Zendesk** (E-Mail und API-Token),
- **Freshdesk** (API-Schlüssel),
- **Jira** (Cloud über REST-API v3, Server/Data Center über v2), auch Service-Management-Projekte,
- einer **CSV-Datei** – Export aus jedem anderen System (z. B. osTicket, ServiceNow, Excel-Listen).

Die Zugangsdaten werden nicht gespeichert, sie gelten nur für den laufenden Import. Eine CSV-Datei bleibt höchstens zwei Stunden im Arbeitsspeicher.

1. **Quelle wählen und verbinden:**
   - **Zammad:** Adresse und Zugriffstoken (in Zammad unter *Profil → Token-Zugriff*, Berechtigung `ticket.agent`), alternativ Benutzer und Kennwort. Das Konto braucht Lesezugriff auf die Gruppen.
   - **Znuny / OTRS:** Einmalig in Znuny unter *Admin → Webservices → Webservice hinzufügen* das mitgelieferte Beispiel `GenericTicketConnectorREST` importieren. In Helfi.Space die volle Adresse des Webservice eintragen, z. B. `https://tickets.firma.local/otrs/nph-genericinterface.pl/Webservice/GenericTicketConnectorREST` (Znuny 7: `/znuny/` statt `/otrs/`), dazu Anmeldename und Kennwort eines Bearbeiters mit Leserechten auf die Queues. Neuere (`POST /Ticket/Search`) und ältere Webservices (`GET /Ticket`) gehen beide.
   - **GLPI:** In GLPI unter *Einrichtung → Allgemein → API* die REST-API aktivieren. Adresse bis einschließlich `apirest.php` (z. B. `https://glpi.firma.local/apirest.php`) und das persönliche Token des Kontos (*Einstellungen → Fernzugriffsschlüssel*), alternativ Benutzer und Kennwort; ein Anwendungs-Token nur, wenn in GLPI ein API-Client damit eingerichtet ist. Einheiten (Entities) werden zu Projekten; Folgeeinträge und Aufgaben werden Kommentare (private bleiben intern), Lösungen öffentliche Kommentare, die Kategorie ein Stichwort. Gelöschte Tickets (Papierkorb) bleiben weg.
   - **Zendesk:** Adresse (`https://example.zendesk.com`), E-Mail und API-Token (*Admin Center → Apps und Integrationen → APIs → Zendesk API*). Mit einem Administrator-Konto kommen über den inkrementellen Export auch archivierte Tickets mit, sonst nur die normale Ticketliste. Gruppen werden zu Projekten, Tags zu Stichwörtern; private Kommentare bleiben intern.
   - **Freshdesk:** Adresse (`https://example.freshdesk.com`) und API-Schlüssel aus dem Profil. Gruppen werden zu Projekten, private Notizen bleiben intern. Freshdesk liefert über seine Liste höchstens 30.000 Tickets; bei mehr bitte einen CSV-Export ergänzen. Eigene Status (ab Nummer 6) erscheinen als „Status 6“ … und werden in der Zuordnung von Hand verteilt.
   - **Jira:** Cloud mit Adresse, E-Mail und API-Token; Server/Data Center mit Adresse und Personal Access Token, alternativ Benutzername und Kennwort.
   - **CSV-Datei:** hochladen (Trennzeichen `;`, `,` oder Tab, UTF-8 oder Excel-Kodierung, höchstens 50 MB) und die Spalten zuordnen. Erkannte Spalten (z. B. „Betreff“, „Status“, „E-Mail“, „Erstellt am“) sind schon eingetragen, Pflicht ist nur der Titel. Eine Spalte *Projekt / Queue* verteilt die Tickets auf mehrere Projekte. Datumsangaben wie `02.01.2026 09:05` oder `2026-01-02 09:05` werden erkannt.
   - Bei einem internen Zertifikat die eigene Zertifizierungsstelle (PEM) eintragen.
2. **Projekte wählen** (Gruppen in Zammad, Zendesk und Freshdesk, Queues in Znuny, Einheiten in GLPI, Projekte bzw. Werte der Projektspalte) und festlegen, in welches Helfi.Space-Projekt sie kommen. Gibt es das Projekt nicht, wird es angelegt.
3. **Zuordnen:** Status und Typen des Quellsystems auf die vier Status und Typen von Helfi.Space verteilen. Vorschläge sind schon eingetragen, z. B. „pending reminder“ / „Waiting for customer“ → Wartet, „closed successful“ → Erledigt, „Incident“ / „Bug“ → Störung.
4. **Importieren:** Der Fortschritt wird angezeigt. Der Import lässt sich abbrechen.

Was übernommen wird:

- Titel, Beschreibung (als Text, HTML-Mails werden umgewandelt), Typ, Status, Priorität, Stichwörter (Zammad-Tags), Fälligkeit, Erstell- und Erledigt-Datum
- **Kommentare:** In Zammad, Znuny und Zendesk ist der erste für den Kunden sichtbare Artikel bzw. Kommentar die Beschreibung, alle weiteren werden Kommentare. Interne Notizen (Zammad „intern“, Znuny „nicht für den Kunden sichtbar“, interne Kommentare aus Service-Desk-Projekten und Kommentare mit eingeschränkter Sichtbarkeit) bleiben intern. Aus CSV: eine Spalte *Kommentare* wird eine interne Notiz.
- **Anhänge** bis zur gewählten Größe. Dateien einer internen Notiz hängen an dieser Notiz und bleiben intern. Bei Jira gehören Dateien zum Vorgang, nicht zu einem Kommentar: Öffentlich wird eine Datei nur, wenn die Beschreibung oder ein öffentlicher Kommentar sie zeigt oder der Kunde sie hochgeladen hat; zeigt sie nur ein interner Kommentar oder ist es unklar (und es gibt interne Kommentare), bleibt sie intern. Kleine eingebettete Bilder (Logos in Signaturen) und der HTML-Teil von Mails werden übersprungen.

So werden Nummern und Personen behandelt:

- **Nummern:** `SUP-123` bleibt `SUP-123`, Zammad `#31011` wird z. B. `SD-31011`. Sehr lange Nummern (datumsbasiert, z. B. `2025030110000071` aus Znuny) und schon vergebene Nummern bekommen die nächste freie; ebenso Nummern, die einem inzwischen verschobenen Ticket gehörten. Die alte Nummer steht im Verlauf („importiert“). Neue Tickets schließen an die höchste Nummer an.
- **Personen** werden über die E-Mail-Adresse zugeordnet. Kunden ohne Konto werden zu E-Mail-Kontakten, und meldet sich die Person später per AD oder SSO an, gehören ihr die Tickets. Bearbeiter werden nur zugewiesen, wenn sie in Helfi.Space das Zielprojekt bearbeiten (Admins oder Personen des Projekts; über E-Mail, Anmeldename oder eindeutigen Namen), sonst steht ihr Name im Verlauf – Bearbeiter also vor dem Import im Projekt eintragen. Cloud-Systeme geben E-Mail-Adressen je nach Datenschutzeinstellung nicht heraus, dann wird nur der Name übernommen.

Außerdem gilt:

- Es werden **keine E-Mails** verschickt.
- **Schutz vor Missbrauch (SSRF):** Der Import verbindet sich nie mit lokalen Adressen (`127.x`, `::1`), Link-Local-Adressen (`169.254.x.x`, z. B. Metadaten-Dienste von Cloud-Servern) oder Multicast – auch nicht über einen Namen oder eine Weiterleitung, die dorthin zeigt. Systeme im eigenen Netz (`10.x`, `172.16–31.x`, `192.168.x`) sind erreichbar. Läuft das Quellsystem wirklich auf demselben Rechner und ist nur über `127.0.0.1` erreichbar, hebt `HELFI_IMPORT_ALLOW_LOCAL=1` in der `.env` die Sperre auf.
- Vor jedem Start eines Imports legt Helfi.Space eine Sicherung an (`helfi-vor-import-….sqlite`).
- **Wiederholbar:** Ein zweiter Lauf aktualisiert Tickets, die sich im Quellsystem seitdem geändert haben (dann gilt der Stand von dort; die geänderten Felder stehen im Verlauf). Unveränderte bleiben, wie sie in Helfi.Space bearbeitet wurden. Neue Kommentare und Anhänge werden ergänzt, doppelt wird nichts angelegt. So lässt sich vor der Umstellung einmal probehalber und am Stichtag noch einmal importieren. Bei CSV-Dateien dafür denselben *Namen der Quelle* verwenden; ohne Nummern-Spalte wird eine Zeile an Titel, Erstelldatum und Kunde wiedererkannt.

### Wissensartikel importieren

Oben auf der Import-Seite *Was importieren?* auf **Wissensartikel** stellen. Dann gibt es als Quellen:

- **Confluence** – Cloud (Adresse wie `https://example.atlassian.net/wiki`, E-Mail und API-Token) oder Data Center/Server (Personal Access Token, alternativ Benutzer und Kennwort). Ein Bereich (Space) ist eine Auswahl; der **Seitenbaum** bleibt erhalten. Alle Seiten kommen **intern**, weil sich Confluence-Rechte nicht auf „alle Angemeldeten“ übertragen lassen.
- **Confluence-Exportdatei** – für Installationen, die schon abgeschaltet oder von hier nicht erreichbar sind: in Confluence *Bereichswerkzeuge → Inhaltswerkzeuge → Exportieren → HTML* und die ZIP-Datei hochladen (Variante *Exportdatei (ZIP)*, bis 2 GB, änderbar mit `HELFI_IMPORT_MAX_ZIP_MB` in der `.env`). Mehrere Bereiche in einer Datei gehen auch. Seitenbaum, Bilder, Anhänge, Links und gerenderte Makros (Infokästen, Code, Aufklappbereiche, Aufgaben) werden übernommen. Die Datei wird nach dem Import gelöscht, spätestens nach zwei Stunden. Ein neuerer Export desselben Bereichs aktualisiert geänderte Seiten.
- **Zammad** – Wissensdatenbank mit denselben Zugangsdaten wie beim Ticket-Import. Veröffentlichte Antworten werden öffentlich, interne bleiben intern; bei mehreren Sprachen wählst du eine.
- **Zendesk** – Help Center. Artikel für alle oder angemeldete Benutzer werden öffentlich, solche nur für Agents intern; bei mehreren Sprachen wählst du eine.
- **Freshdesk** – Lösungen. Ordner für alle oder angemeldete Benutzer werden öffentlich, alle anderen intern.
- **GLPI** – Wissensdatenbank; FAQ-Einträge werden öffentlich, alle anderen intern.
- **Znuny / OTRS** – FAQ-Modul über den eigenen Webservice `GenericFAQConnectorREST` (einmalig in Znuny unter *Admin → Webservices* das mitgelieferte Beispiel importieren). Über diese Schnittstelle gibt Znuny nur **öffentliche** FAQ-Einträge heraus.

So läuft es ab:

1. **Verbinden** – die Zugangsdaten werden nicht gespeichert.
2. **Bereiche wählen:** Bereiche (Confluence) bzw. Hauptkategorien (alle anderen) mit Zahl der Artikel; für jeden das **Ziel-Projekt** der Wissensdatenbank. Unterkategorien werden zur *Kategorie* des Artikels (z. B. „Hardware / Monitore“).
3. **Optionen:** Entwürfe übernehmen (als interne Artikel; archivierte bleiben immer draußen), Anhänge übernehmen, höchste Dateigröße.
4. **Importieren** – mit Fortschritt, abbrechbar; danach führt *Zur Wissensdatenbank* zum Projekt.

Was übernommen wird:

- **Text** mit Überschriften, Listen, Checklisten, Tabellen, Code, Links und Infoboxen – umgewandelt wie beim Einfügen in den Editor, gespeichert als schlichter Text (kein HTML). Skripte und fremde Formatierungen fallen weg.
- **Bilder im Text** werden heruntergeladen und gespeichert, aber nur vom Quellsystem selbst (bei Freshdesk auch von dessen Dateiservern), nie von anderen Adressen.
- **Anhänge** (PDFs, Dokumente …) werden Anhänge des Artikels, bis zu 20 je Artikel; was nicht übernommen werden konnte, steht als Hinweis unter dem Artikel.
- **Links** zwischen importierten Artikeln zeigen danach auf die neuen Artikel; Links zu nicht importierten Seiten zeigen auf die alte Adresse oder werden zu Text.
- **Confluence-Makros:** Info-, Hinweis-, Tipp- und Warnkästen werden Infoboxen, Code-Makros Codeblöcke, Aufklappbereiche ausgeklappt, Aufgabenlisten Checklisten. Inhaltsverzeichnis, Seitenbaum- und Anhang-Makros fallen weg (das gibt es hier schon); alle anderen stehen als sichtbarer Hinweis „Confluence-Makro … nicht übernommen“ im Text.
- **Herkunft:** Erstell- und Änderungsdatum aus der Quelle; die erste Version trägt die Notiz „Importiert aus … (Autor)“.
- Kommentare und Bewertungen aus dem Quellsystem kommen nicht mit. Es werden keine Mails verschickt, vor dem Start wird eine Sicherung angelegt.
- **Wiederholbar:** Ein zweiter Lauf legt nichts doppelt an. Artikel, die sich im Quellsystem geändert haben, bekommen eine neue Version (der Verlauf bleibt); unveränderte bleiben, wie sie hier bearbeitet wurden. Gelöscht wird nichts.

---

## Updates

### Mit Container-Verwaltung (empfohlen)

**Dockhand**, **Watchtower** oder **Tugtainer** erkennen neue Images von `ghcr.io/soleil0815/helfi.space.ticket:latest` und aktualisieren den Container. Empfehlung: Update-Zeit **nachts** einstellen. Helfi.Space sichert die Datenbank beim Start einer neuen Version selbst (`data/backups/helfi-vor-<Version>-….sqlite`) und stellt sie danach um.

### Von Hand

```sh
./update.sh            # neueste Version
./update.sh 1.2.0      # bestimmte Version (wird in .env festgehalten)
./update.sh -y         # ohne Rückfragen
./update.sh --cleanup  # Reste früherer Updates anzeigen und nach Rückfrage löschen
```

`update.sh` merkt sich die laufende Version und holt die neue. Ist die mitgelieferte `docker-compose.yml` neuer, ersetzt es die alte und behält sie als `docker-compose.yml.alt-<Datum>-<Uhrzeit>`. Danach startet es den Container und wartet auf den Gesundheitscheck. Startet die neue Version nicht, fragt es nach und startet die vorherige Version mit der passenden Datenbanksicherung wieder (mit `-y` automatisch). Es entpackt nichts und baut nichts. Es läuft mit `/bin/sh`, auch auf einer Synology. Die Meldungen erscheinen auf Deutsch, wenn die Spracheinstellung deutsch ist (z. B. `LANG=de_DE.UTF-8`), sonst auf Englisch.

- **`docker compose up` schlägt fehl** (z. B. ungültige `docker-compose.yml`): `update.sh` meldet einen Fehler, stellt `.env` und `docker-compose.yml` wieder her und endet mit Exit-Code 1. Gibt es eine vorherige Version, fragt es vorher, ob sie wieder gestartet werden soll (mit `-y` automatisch).
- **Startet noch:** Ist die neue Version nach `HELFI_UPDATE_WAIT` noch „starting“ (z. B. Datenbank-Umstellung bei großen Datenbanken), fragt `update.sh`, ob es noch einmal warten soll (mit `-y` automatisch einmal).
- **Rückweg:** Danach steht in der `.env` wieder die vorherige Version. Spielt `update.sh` die Datenbank nicht zurück, sagt es das ausdrücklich, z. B. wenn die Sicherungen für diesen Benutzer nicht lesbar sind (dann `sudo ./update.sh -y`) oder wenn es keine bzw. nur eine unvollständige Sicherung gibt (dann wurde die Datenbank noch nicht umgestellt). Zurückgespielt werden nur echte Sicherungsdateien; Verknüpfungen (Symlinks) im Datenordner folgt `update.sh` nie, und die wiederhergestellte Datenbank legt es immer neu an, nur für den Besitzer lesbar.
- **Text hinter einem Wert in der `.env`:** Bis Version 1.11 stand in der `env.example` die Erklärung in derselben Zeile wie der Wert (`# HELFI_SECURE_COOKIES=true cookies over HTTPS only …`). Wer nur das `#` entfernt hat, hat den ganzen Satz zum Wert gemacht. `update.sh` meldet solche Zeilen mit Nummer und Namen (nie den Wert) und ändert nichts; Helfi.Space nutzt für sie den Standardwert, schreibt eine Warnung ins Log und zeigt sie in der Administration. Abhilfe: nur den Wert stehen lassen, z. B. `HELFI_SECURE_COOKIES=true`, und den Container neu starten.

### Hinweis auf neue Versionen

Wer nicht automatisch aktualisiert, erfährt in Helfi.Space selbst von einer neuen Version: Einmal am Tag fragt der Server bei GitHub nach dem neuesten Release – eine einfache Abfrage ohne Daten über die Installation. Gibt es eine neuere Version, sehen **Admins** oben in der Administration *Version … ist verfügbar* mit Link zu den Neuerungen und dem Befehl zum Aktualisieren (in der Handy-App unter *Ich*), in der Seitenleiste markiert ein Punkt *Administration*. *Diese Version überspringen* blendet den Hinweis bis zur nächsten Version aus.

- Steht in der `.env` eine feste Version (`HELFI_VERSION=1.51.1`), sagt der Hinweis das dazu: `./update.sh` trägt die neue Nummer selbst ein, ohne `update.sh` die Zeile anpassen.
- Abschalten (z. B. ohne Internet): *Administration → System → Neue Versionen*. Dort auch *Jetzt prüfen* und der Stand der letzten Prüfung. Ist GitHub nicht erreichbar, erscheint oben kein Hinweis – nur dort und im Diagnosepaket steht, dass die letzte Prüfung fehlgeschlagen ist.
- Braucht der Server für das Internet einen Proxy: in der `.env` `HTTPS_PROXY=http://proxy.firma.local:3128` und `NODE_USE_ENV_PROXY=1` eintragen.

### Aufräumen

Mit der Zeit sammeln sich im Ordner ältere Sicherheitskopien der `docker-compose.yml` und geladene Image-Dateien aus dem Release. `./update.sh --cleanup` zeigt diese Dateien an und löscht sie erst nach Rückfrage (mit `-y` ohne). Die neueste `docker-compose.yml.alt-…` bleibt.

Gelöscht wird nur, was auf dieser festen Liste steht:

- ältere `docker-compose.yml.alt-…`
- `helfi-<Version>[-s<n>][-amd64|-arm64].tar[.gz]` (auch Image-Dateien von Sicherheitsupdates wie `helfi-1.36.0-s1-amd64.tar.gz`)
- Zwischendateien abgebrochener Läufe, die älter als eine Stunde sind
- eine `docker-compose.yml.neu`, die schon übernommen wurde

Nie angefasst werden `data/`, Sicherungen, `.env`, `docker-compose.yml`, Ordner, Links und Dateien, die ein Container eingebunden hat.

### Version festhalten und zurückgehen

1. In der `.env` `HELFI_VERSION=1.1.0` eintragen (statt `latest`).
2. Hat die neuere Version die Datenbank schon umgestellt, startet die ältere nicht. Sie meldet dann im Protokoll, welche Sicherung passt. In dem Fall:
   ```sh
   docker compose down
   cp data/helfi.sqlite data/helfi.sqlite.neu
   cp data/backups/helfi-vor-1.2.0-<Datum>.sqlite data/helfi.sqlite
   rm -f data/helfi.sqlite-wal data/helfi.sqlite-shm
   docker compose up -d
   ```
   Ist die Sicherung schon gepackt (`….sqlite.gz`, nach einem Tag), statt `cp` entpacken: `gunzip -c data/backups/helfi-vor-1.2.0-<Datum>.sqlite.gz > data/helfi.sqlite`

### Ohne Internet

Jedes Release enthält die Image-Datei (`helfi-<Version>-amd64.tar.gz` bzw. `-arm64`). Auf den Server kopieren und:

```sh
./update.sh --offline helfi-1.2.0-amd64.tar.gz 1.2.0
```

Ein relativer Pfad zur Image-Datei gilt ab dem aktuellen Ordner. Ohne Versionsangabe übernimmt `update.sh` die Version aus dem Image und hält sie in der `.env` fest; ist sie dort nicht erkennbar, bricht es ab, ohne etwas zu ändern.

### Herkunft prüfen (optional)

Jedes Release ist mit einem Herkunftsnachweis (Build-Provenance) signiert: Image und Image-Dateien stammen nachweislich aus dem CI-Lauf dieses Repositorys. Prüfen mit der GitHub-CLI:

```sh
gh attestation verify oci://ghcr.io/soleil0815/helfi.space.ticket:1.2.0 --owner soleil0815
gh attestation verify helfi-1.2.0-amd64.tar.gz --owner soleil0815
```

Die Image-Dateien lassen sich außerdem mit `sha256sum -c SHA256SUMS` gegen die Prüfsummen aus dem Release prüfen.

### Eigene Anpassungen an der docker-compose.yml

`update.sh` ersetzt die `docker-compose.yml` nur, wenn sie unverändert ist. Hast du sie angepasst (z. B. einen anderen Datenpfad), bleibt sie, wie sie ist. Die neue Fassung liegt dann als `docker-compose.yml.neu` daneben. Nach einem fehlgeschlagenen Update stellt `update.sh` die vorherige Version, deren Datenbanksicherung und die alte `docker-compose.yml` wieder her. Die alte Version hält es außerdem in der `.env` fest, damit Watchtower oder Dockhand die defekte nicht gleich wieder holen.

Weitere Variablen für `update.sh`: `HELFI_UPDATE_WAIT` (Wartezeit auf den Start, Standard 120 Sekunden) und `HELFI_IMAGE_REPO` (eigene Registry). Sie werden beim Aufruf gesetzt, nicht in der `.env`, z. B. `HELFI_UPDATE_WAIT=300 ./update.sh`. Für eine eigene Registry muss auch `image:` in der `docker-compose.yml` angepasst werden; die Datei gilt dann als angepasst und wird nicht mehr automatisch ersetzt.

### Hinweis „docker-compose.yml ist veraltet“

Die Datei hat eine Versionsnummer (`HELFI_COMPOSE_VERSION`). Braucht eine neue Programmversion eine neuere Datei, zeigt Helfi.Space Admins einen Hinweis. `./update.sh` übernimmt die neue Datei automatisch, alternativ lädst du sie aus dem Release.

---

## Sicherung

- Automatisch: täglich, vor jedem Versionswechsel, vor dem Löschen eines Projekts und vor jedem Import-Start, in `data/backups/`. Wird das Löschen eines Projekts abgelehnt (z. B. letztes Projekt), entsteht keine Sicherung.
- **Gepackt:** Sicherungen liegen als `helfi-….sqlite.gz` im Ordner, typischerweise nur noch ein Drittel bis ein Zehntel so groß. Jede gepackte Datei wird vor dem Umbenennen entpackt und mit dem Original verglichen. Ausnahme: Die Sicherung vor einem Versionswechsel (`helfi-vor-<Version>-….sqlite`) bleibt einen Tag ungepackt, weil `./update.sh` genau diese Datei zurückspielt, falls die neue Version nicht startet; danach wird sie bei der täglichen Sicherung gepackt. Ungepackte Sicherungen älterer Versionen packt Helfi.Space nach dem Start einmalig im Hintergrund, das Original verschwindet erst, wenn die gepackte Datei geprüft ist.
- Zurückspielen von Hand: `gunzip -c data/backups/helfi-….sqlite.gz > data/helfi.sqlite` (bei gestopptem Container, vorher `helfi.sqlite-wal`/`-shm` entfernen). `gzip` ist auf jedem Linux vorhanden.
- Jede Sicherung entsteht zuerst als `….part` und wird erst fertig umbenannt. Eine nach einem Absturz liegengebliebene `.part`-Datei wird nie verwendet und nach einer Stunde beim nächsten Aufräumen entfernt.
- Von Hand: *Administration → System → Jetzt sichern*. Dort stehen auch alle Sicherungen mit Art, Datum, Größe und dem belegten Platz insgesamt; einzelne lassen sich löschen.
- **Herunterladen:** Jede Sicherung lässt sich dort mit ⤓ als ZIP-Datei herunterladen, *Sichern und herunterladen* macht beides in einem Schritt. Die ZIP enthält die Datenbank (`helfi.sqlite`, gepackt deutlich kleiner) und eine `INFO.txt` mit der Anleitung zum Wiederherstellen. Die Anmeldesitzungen sind darin entfernt (sonst ließe sich mit der Datei jede angemeldete Sitzung übernehmen) – nach dem Zurückspielen melden sich alle neu an; für die Dauer des Downloads liegt kurz eine bereinigte Kopie im Sicherungsordner (reicht der freie Platz dafür nicht, lehnt Helfi.Space den Download mit Hinweis ab, statt das Laufwerk zu füllen). Auch auf dem Server speichert Helfi.Space Sitzungen nur als Hash, Sicherungen enthalten also keine verwendbaren Anmeldungen. Sicherungen über 4 GB werden als ZIP64 geliefert. Anhänge und `secret.key` sind mit Absicht nicht dabei: Mit dem Schlüssel ließen sich die gespeicherten Kennwörter entschlüsseln. Auf derselben Installation reicht die ZIP zum Zurückspielen; für eine neue Installation braucht es zusätzlich `secret.key` vom Docker-Host. Nur für Admins, jeder Download steht im Protokoll.
- **Mitsichern:** den ganzen Ordner `data/`, einschließlich `secret.key`. Ohne diese Datei lassen sich gespeicherte Kennwörter (Dienstkonto, Postfach, SSO) und 2FA-Schlüssel nicht mehr entschlüsseln. Helfi.Space startet dann nicht und meldet das im Protokoll. Alternativ `HELFI_SECRET` (mindestens 16 Zeichen) in der `.env` setzen, aber gleich bei der Einrichtung: Ein späterer Wechsel zwischen `secret.key` und `HELFI_SECRET` macht gespeicherte Daten unlesbar.
- Die Sicherungen in `data/backups/` enthalten nur die Datenbank. Anhänge (`data/attachments/`) und `secret.key` liegen daneben. Deshalb immer den ganzen Ordner `data/` auf ein anderes Laufwerk sichern.
- **Suchindex:** `data/search.sqlite` wird nicht gesichert – er ist aus den Tickets abgeleitet. Nach dem Zurückspielen einer Sicherung (oder wenn die Datei fehlt) merkt Helfi.Space das beim Start und baut ihn im Hintergrund neu auf ([Wie groß darf es werden?](#wie-groß-darf-es-werden)).
- **Aufbewahrung:** *Administration → System → Sicherungen aufbewahren* (Standard 10, 1–100). Die Zahl gilt je Art: täglich, von Hand, vor Versionswechsel, vor Projekt-Löschen und vor Import. Ältere werden gelöscht, mindestens die neueste jeder Art bleibt immer. Bei den täglichen Sicherungen entspricht die Zahl den Tagen, die sie zurückreichen (10 = 10 Tage); im Ordner können insgesamt bis zu fünfmal so viele Dateien liegen. Aufgeräumt wird beim Speichern, beim Start und nach jeder Sicherung. `HELFI_BACKUP_KEEP_DAYS` gilt nicht mehr.

## Ausgesperrt? (Notfallzugang)

Erst die normalen Wege, in dieser Reihenfolge:

| Situation | Ausweg |
|---|---|
| AD nicht erreichbar | Mit dem **lokalen Notfall-Admin** aus der Ersteinrichtung anmelden. |
| SSO leitet direkt weiter und streikt | `https://…/login?local=1` öffnet die normale Anmeldeseite. |
| Handy mit Authenticator weg | Mit einem **Wiederherstellungscode** anmelden, oder ein anderer Admin setzt unter *Benutzer* die 2FA zurück. |
| Kennwort vergessen | *Kennwort vergessen* auf der Anmeldeseite – für Admins nur, wenn unter *Anmeldung & Sicherheit → Registrierung* „alle lokalen Konten“ eingestellt ist und Mails rausgehen. |
| AD-Admin hat die Admin-Gruppe verloren | Der Notfall-Admin oder ein anderer Admin gibt die Rolle unter *Benutzer* zurück. |
| Zu viele Fehlversuche | 15 Minuten warten oder `docker compose restart helfi`. |

Hilft nichts davon, gibt es den **Notfallbefehl** auf dem Docker-Host (im Ordner mit der `docker-compose.yml`):

```sh
docker compose exec helfi helfi-admin list             # lokale Admin-Konten anzeigen
docker compose exec helfi helfi-admin reset admin      # neues Kennwort, 2FA aus, Sitzungen beendet
docker compose exec helfi helfi-admin create notfall   # neuen lokalen Admin anlegen
```

- `reset` fragt das neue Kennwort verdeckt zweimal ab (mindestens 10 Zeichen). Mit `--generate` erzeugt es ein zufälliges Kennwort und zeigt es einmal an; ohne `--keep-2fa` werden Authenticator-App und Passkeys des Kontos entfernt, mit `--keep-2fa` bleibt die Zwei-Faktor-Anmeldung eingerichtet. Ein deaktiviertes Konto wird wieder aktiv, offene „Kennwort vergessen“-Links des Kontos verfallen. Danach unter `/login?local=1` anmelden und die 2FA neu einrichten.
- `create` legt einen lokalen Admin an (`--name "Vor Nachname"`, `--email adresse`), etwa wenn der Notfall-Admin gelöscht wurde.
- Ohne Terminal (Skript, Aufgabenplaner) das Kennwort über die Standardeingabe übergeben: `printf '%s\n' "$PW" | docker compose exec -T helfi helfi-admin reset admin --password-stdin`.
- Der Befehl wirkt nur auf **lokale** Konten. AD- und SSO-Konten werden dort verwaltet.
- **Sicherheit:** Er ist nur mit einer Shell auf dem Docker-Host erreichbar – wer die hat, kann den Datenordner sowieso lesen. Über das Netz geht er nicht. Er läuft mit `PUID`/`PGID`, nie als root. Jede Benutzung steht unter *Administration → System → Notfallzugang* (dort stehen auch die Befehle für `reset` und `create`) und wird allen Admins mit E-Mail-Adresse gemailt.

## Diagnosepaket

*Administration → System → Diagnosepaket herunterladen* (oder ohne Oberfläche: `docker compose exec helfi helfi-admin diagnose > diagnose.md`)

Eine anonyme Textdatei über den Zustand der Installation zum Weitergeben bei Fragen oder Fehlern – an den Support oder einen KI-Assistenten. Mit *Vorschau* siehst du vorher genau, was drinsteht.

- **Inhalt:** Version und System, gesetzte Umgebungsvariablen (Werte nur bei harmlosen), Datenbank (Größe, Schema, Integritätsprüfung, Anzahlen), alle Einstellungen, Zustand der Dienste (Postfach, KI, Import, Backups, Passkeys), Admin-Warnungen, Fehlerübersicht und Log.
- **Log:** letzte 1000 Zeilen seit dem Start und die gespeicherten Warnungen/Fehler aus `data/logs/helfi.log` (höchstens 2 × 1 MB, übersteht Neustarts).
- **Anonym:** Namen, Benutzernamen, E-Mail- und IP-Adressen, Hostnamen, Domains und AD-Pfade werden zu Platzhaltern (`<person-3>`, `<ip-5 private>`, `<host-1>` …), innerhalb eines Pakets immer gleich. Freitext-Einstellungen nur als „gesetzt“/„leer“, Kennwörter und Schlüssel nur, ob gesetzt. Ticket-Inhalte, Betreffs, Kommentare und Anhänge sind nie dabei.
- **Bleibt aktuell:** Neue Einstellungen erscheinen automatisch, neue Funktionen melden ihren Zustand über `ctx.diagnostics.register()` an. Ein Test füllt jede Freitext-Einstellung mit einem Testwert und prüft, dass keiner davon im Paket auftaucht.

## Datenschutz: Verzeichnis von Verarbeitungstätigkeiten

*Administration → Datenschutz* erstellt das Dokument nach Art. 30 DSGVO für das Ticketsystem – zum Ausdrucken, Unterschreiben und Vorlegen bei einer Prüfung.

- **Kommt aus Helfi.Space:** gespeicherte Daten mit Speicherdauer, angebundene Systeme (AD, SSO, E-Mail, KI, Suche nach neuen Versionen) und Schutzmaßnahmen – immer passend zu den aktuellen Einstellungen. Auch Schwachstellen stehen drin, z. B. fehlendes HTTPS oder ein KI-Modell auf einem fremden Server.
- **Ergänzt ihr selbst:** Verantwortlicher, Leitung, datenschutzbeauftragte Person, Zwecke, Rechtsgrundlage, Löschfristen mit Begründung, Dienstleister, eigene Maßnahmen. Für Zwecke, Rechtsgrundlage und Löschfristen gibt es allgemeine Textvorschläge. Sie sind keine Rechtsberatung und sollten geprüft werden.
- **Tickets werden nie gelöscht:** Das Dokument sagt das offen; die Begründung (Nachweis der Vorgänge, Nachvollziehbarkeit bei Vorfällen) ist als Vorschlag eingetragen.
- **Fassung festhalten:** friert den Stand mit Nummer, Datum, Person und Prüfsumme ein. Festgehaltene Fassungen lassen sich nicht ändern oder löschen. Die unterschriebene Kopie (PDF, JPEG, PNG, höchstens 20 MB) wird als Scan dazugelegt.
- **Hinweis bei Änderungen:** Weicht eine wichtige Einstellung oder eine Angabe von der letzten Fassung ab, steht auf der Seite, was sich geändert hat und dass eine neue Fassung fällig ist.
- **Sicherung:** Die Fassungen stehen in der Datenbank, die Scans in `data/privacy/` – also wie immer den ganzen Ordner `data/` sichern.

## Sicherheit

- Zwei-Faktor-Anmeldung nach RFC 6238. Jeder Code gilt nur einmal, nach 5 Fehlversuchen beginnt die Anmeldung von vorn. Der Schlüssel ist verschlüsselt gespeichert, die Wiederherstellungscodes nur als scrypt-Hash mit eigenem Salz je Code.
- Kennwörter lokaler Konten werden mit scrypt gespeichert. Hinterlegte Zugangsdaten (Dienstkonto, Postfach, SSO) sind mit AES-256-GCM verschlüsselt und werden nie an den Browser geschickt.
- Die Ersteinrichtung ist nur mit dem Einrichtungscode aus dem Container-Protokoll möglich.
- Nach mehreren falschen Kennwörtern wird die Anmeldung gebremst; bei AD-Konten zählt ein Versuch schon, bevor das AD antwortet, damit viele gleichzeitige Versuche die Grenze nicht umgehen. Die Sitzungscookies sind `HttpOnly` und `SameSite`, außerdem gibt es CSRF-Schutz und eine strenge Content-Security-Policy. Eine Permissions-Policy schaltet Browserfunktionen ab, die Helfi.Space nicht braucht (u. a. Kamera, Mikrofon, Standort); erlaubt bleiben nur Schreiben in die Zwischenablage, Teilen und Vollbild für die eigene Seite.
- Leere Kennwörter werden nie ans AD weitergegeben, denn ein anonymer Bind würde sonst als Anmeldung durchgehen. Eingaben in LDAP-Filtern werden maskiert.
- Der Container läuft ohne root-Rechte (`PUID`/`PGID`, 0 ist nicht erlaubt), mit schreibgeschütztem Programmteil, ohne zusätzliche Linux-Rechte und mit `no-new-privileges` (siehe `docker-compose.yml`). Dateien in `data/` sind nur für diesen Benutzer lesbar.
- Anhänge werden zum Herunterladen ausgeliefert (nur Bilder werden direkt angezeigt), damit hochgeladene Dateien nie im Kontext von Helfi.Space ausgeführt werden.
- Gespeicherte Kennwörter bleiben an ihre Verbindung gebunden: Wer bei AD, IMAP, SMTP oder SSO Server, Port, Verschlüsselung, Dienstkonto bzw. Benutzer, Issuer oder Client-ID ändert, die Zertifikatsprüfung abschwächt (auch „Abgerufenes Zertifikat“ → „System-Zertifizierungsstellen“) oder ein anderes AD-Zertifikat hinterlegt, muss das Kennwort bzw. Geheimnis im selben Schritt neu eingeben, sonst wird nicht gespeichert. So geht ein gespeichertes Geheimnis nie an einen anderen Server. Verbindungstests mit geändertem Server oder abgeschwächter Prüfung senden das gespeicherte Kennwort ebenfalls nicht.
- Deaktivierte Konten bekommen bei der Anmeldung dieselbe Meldung wie bei einem falschen Kennwort.
- Das Image enthält nur, was läuft: keine Paketwerkzeuge von Node (npm, yarn, corepack), vom Datenbanktreiber nur die Datei für die eigene Plattform. Jedes Release wird vor der Freigabe mit Trivy geprüft; zusätzlich prüft die CI täglich das veröffentlichte Image und legt ein Issue an, sobald behebbare Lücken (hoch/kritisch) auftauchen.
- **Sicherheitsupdate am Patchday:** Einmal im Monat am zweiten Dienstag (wie Microsofts Patchday, in allen Programmen derselbe Tag) baut GitHub die zuletzt veröffentlichte Version mit neuestem Basis-Image derselben Node-Reihe, aktualisierten Alpine-Paketen und npm-Sicherheitskorrekturen ohne Versionssprung neu, testet sie auf amd64 und arm64 und prüft sie mit Trivy. Nur wenn alles besteht, erscheint sie als **`<Version>-s<n>`** (z. B. `1.36.0-s1`: gleiches Programm, nur neue Pakete) und als `latest`; hat sich nichts geändert, passiert nichts. Container-Verwaltungen und `./update.sh` holen sie wie jede Version. Außerdem startet der tägliche Image-Scan es **sofort**, sobald das veröffentlichte `latest` eine behebbare Lücke der Stufe HIGH/CRITICAL hat – ohne auf den Patchday zu warten; gibt es die Korrektur noch nicht, ändert sich nichts und der nächste tägliche Scan versucht es erneut. Von Hand jederzeit: *Actions → Security update → Run workflow*.
- **Befristete Ausnahme statt Stillstand:** Gibt es für eine behebbare Lücke (hoch/kritisch) noch kein nutzbares Update – etwa weil die korrigierte Node-Version noch kein Image hat –, hält sie Releases nicht sofort auf. Ab dem Tag, an dem sie zum ersten Mal auftaucht, gilt eine Frist: **kritisch 7 Tage, hoch 14 Tage**. Bis dahin erscheint sie als Warnung, danach stoppt sie Releases wieder. Die Fristen stehen im Issue mit dem Label `vuln-grace`, das CI, Sicherheitsupdate und täglicher Scan selbst pflegen. Länger nur mit Begründung: eine Zeile in `.github/vuln-exceptions.tsv` (höchstens 30 Tage im Voraus, per Pull Request). Geheimnisse im Image (Schlüssel, Kennwörter) sind nie ausgenommen. Der letzte Release-Schritt legt das GitHub-Release erst als Entwurf an, lädt die Dateien hoch, prüft sie und veröffentlicht dann – bei GitHub-Störungen versucht er es rund 15 Minuten lang erneut.
- **ZAP-Scan im Code-Audit:** Einmal im Monat, eine Woche vor dem Patchday, startet GitHub das Programm in einem Wegwerf-Container mit Testdaten und lässt [ZAP](https://www.zaproxy.org/) es ohne Anmeldung durchsuchen und angreifen (passiver und aktiver Scan, nie gegen echte Server). Der Code-Audit am Tag danach prüft jeden Fund am Code und behebt bestätigte Schwachstellen vor dem Patchday. Bei normalen Pull Requests läuft der Scan nicht.
- **Sicherheitslücke gefunden?** Bitte nicht als öffentliches Issue, sondern vertraulich melden – siehe [SECURITY.md](SECURITY.md).

## Entwicklung

```sh
npm install
npm run dev                  # http://localhost:8080, Daten in ./data
npm test                     # Einzel-, API- und update.sh-Tests
sudo scripts/test-samba-ad.sh && HELFI_TEST_LDAP_HOST=dc01.firma.local npm run test:integration
```

Handbuch neu bauen (nach Änderungen an `docs/manual/`): `npm install --no-save playwright && npx playwright install chromium && node scripts/build-manual.mjs`.

Screenshots für README und Handbuch neu erzeugen (bei jeder sichtbaren Änderung, damit die Bilder zur Version passen): `node scripts/screenshots.mjs` – startet einen Demo-Server mit Beispieldaten und schreibt alle Bilder in beiden Sprachen nach `docs/images/` und `docs/manual/img/`; einzelne Bilder mit `--only=board,ticket`, nur eine Sprache mit `--lang=de`. Danach das Handbuch neu bauen. Ein Test prüft, dass jedes Bild im Handbuch und im README vom Skript kommt.

Aufbau: `src/` Server (Express, better-sqlite3), `public/` Oberfläche (reines JavaScript ohne Build-Schritt), `src/i18n.js` und `public/js/i18n.js` für die Texte (de/en).

Neuigkeiten: `src/news.json`, je Version Punkte für `all`, `agent` oder `admin` (de/en). Neue Punkte kommen in einen Eintrag mit `"version": ""` (oben anlegen, falls es keinen gibt) – eine Nummer wird nie von Hand eingetragen: Beim Release ordnet `scripts/news-versions.mjs` jeden Punkt anhand der Release-Tags der Version zu, mit der er zum ersten Mal ausgeliefert wurde; Neues bekommt die gerade gebaute Version. Nach einem Release ist also kein Nacharbeiten nötig. Benutzer sehen die Punkte nach dem Update einmal, alle Versionen stehen unter *Neuigkeiten*.

Releases: *Actions → CI → Run workflow*, Branch `main`, bei „Release“ `patch`, `minor` oder `major` wählen. Die Version zählt sich selbst hoch (höchster Tag + 1), `package.json` muss nicht angepasst werden. Die CI testet, baut die Images für amd64 und arm64 nativ, prüft auf Schwachstellen und legt erst danach Tag, Images und GitHub-Release an. Der Tag wird vor den Image-Tags gesetzt und reserviert damit die Nummer: Scheitert danach ein Schritt, nimmt *Re-run failed jobs* dieselbe Nummer wieder auf (nur solange es dazu noch kein GitHub-Release gibt); ein neuer Release-Lauf zählt dagegen weiter, die reservierte Nummer bleibt dann übersprungen. Ein veröffentlichter Image-Tag wird nie mit einem anderen Image überschrieben. Das ist der einzige Weg zu einem Release: Ein von Hand gepushter Tag startet nichts. Es läuft immer nur ein Release gleichzeitig; freigegeben wird genau das geprüfte Image (gleicher Digest). Das Basis-Image ist per Digest festgelegt; das Sicherheitsupdate am Patch-Day baut mit dem neuesten Digest derselben Node-Linie.

CI sparsam: Pull Requests laufen immer durch die Tests; der AD-Integrationstest nur, wenn sich Anmeldung/AD, Abhängigkeiten oder die Workflows geändert haben, Image-Bau und Schwachstellen-Scan nur, wenn nicht ausschließlich Doku geändert wurde (`.github/scripts/changes.sh`). Ein neuer Push auf denselben PR bricht den alten Lauf ab. Nach dem Merge auf `main` wird nur das Image gebaut (hält den Build-Cache warm) – ein Release führt ohnehin alle Prüfungen erneut aus. Jeder Job hat ein Zeitlimit.

## Unterstützen

Admins sehen unten in der Seitenleiste, oben unter *Administration → System* und in der Handy-App unter *Ich* einen Kasten „Gefällt dir Helfi.Space? Über einen Kaffee freue ich mich.“ mit dem Knopf **Einen Kaffee spendieren** (öffnet Buy Me a Coffee in einem neuen Tab). Benutzer und Bearbeiter sehen ihn nicht.

## Lizenz

Copyright (C) 2026 soleil0815

Helfi.Space steht unter der **GNU Affero General Public License v3.0 oder später** (AGPL-3.0-or-later) – siehe [LICENSE](LICENSE).

Kurz gesagt (verbindlich ist nur der Lizenztext):

- Du darfst Helfi.Space kostenlos nutzen, auch im Unternehmen, und es anpassen.
- Wer Helfi.Space **verändert und anderen zur Verfügung stellt** – als Download oder **auch nur als Dienst über das Netz** (z. B. gehostet für Kunden) –, muss den vollständigen Quellcode seiner Fassung unter derselben Lizenz offenlegen. Eine geschlossene, kostenpflichtige Variante darf daraus nicht entstehen.
- Jede laufende Instanz zeigt deshalb einen Link **Quellcode** (Seitenleiste, Anmeldeseite, Handy unter *Ich*). Wer eine veränderte Fassung betreibt, setzt `HELFI_SOURCE_URL` in der `.env` auf den eigenen Quellcode.
- Hinweise auf den Urheber und die Lizenz dürfen nicht entfernt werden.

Versionen bis einschließlich 1.29.2 wurden unter der MIT-Lizenz veröffentlicht; für sie gilt diese weiter.

Schriften: Inter und IBM Plex Mono (SIL Open Font License, `public/fonts/OFL.txt`) – im Programm enthalten, aus dem Internet wird nichts geladen. Auf Apple-Geräten zeigt Helfi.Space die Systemschrift, sonst Inter.

