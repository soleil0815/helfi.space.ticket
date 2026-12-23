// Texts of the privacy record (record of processing activities, Art. 30 GDPR) in German and English.
// buildDocument() turns the facts of this installation (privacy.js, readFacts) and the form of the
// organisation into a document of plain blocks – no HTML, the page renders them as text:
//   { type: 'text', text } · { type: 'list', items } · { type: 'table', head, rows } · { type: 'missing' }
// Every sentence here must describe what the program really does. When that changes, change the
// text and raise TEXT_REVISION: installations with a kept version are then told that a new one is due.

export const TEXT_REVISION = 1;

/** Fields the organisation fills in; required ones must not be empty when a version is kept */
export const FORM_FIELDS = ['controller', 'head', 'dpo', 'owner', 'purposes', 'legalBasis', 'dataExtra', 'processors', 'thirdCountries', 'retention', 'measuresExtra', 'dpia', 'remarks'];
export const REQUIRED_FIELDS = ['controller', 'purposes', 'legalBasis', 'retention'];

const pick = (lang) => (de, en) => (lang === 'en' ? en : de);

/** Suggestions for a form nobody has saved yet – general wording, to be checked by the organisation */
export function suggestions(lang) {
  const L = pick(lang);
  return {
    controller: '', head: '', dpo: '', owner: '',
    purposes: L(
      'Annahme, Bearbeitung und Nachweis von Anfragen und Störungen (Helpdesk); Verständigung mit den anfragenden Personen; Planung und Dokumentation von Änderungen; Aufbau einer Wissensdatenbank.\nEine Leistungs- oder Verhaltenskontrolle einzelner Beschäftigter ist nicht Zweck der Verarbeitung.',
      'Receiving, handling and documenting requests and incidents (help desk); communication with the people making them; planning and documenting changes; building a knowledge base.\nMonitoring the performance or conduct of individual employees is not a purpose of the processing.'),
    legalBasis: L(
      'Art. 6 Abs. 1 lit. f DSGVO: berechtigtes Interesse an einem geordneten, sicheren und nachvollziehbaren IT-Betrieb.\nÖffentliche Stellen stattdessen: Art. 6 Abs. 1 lit. e DSGVO in Verbindung mit dem jeweiligen Landes- oder Bundesrecht.\n(Nicht Zutreffendes streichen, bei Beschäftigten geltende Sonderregeln und Betriebs- oder Dienstvereinbarungen ergänzen.)',
      'Art. 6(1)(f) GDPR: legitimate interest in orderly, secure and traceable IT operations.\nPublic bodies instead: Art. 6(1)(e) GDPR together with the applicable national law.\n(Delete what does not apply; add special rules for employees and works agreements.)'),
    dataExtra: '', processors: '', thirdCountries: '',
    retention: L(
      'Tickets werden nicht gelöscht. Sie sind der Nachweis der bearbeiteten Vorgänge: Bei Störungen, Sicherheitsvorfällen und Prüfungen muss auch später nachvollziehbar sein, was wann gemeldet, geändert und entschieden wurde. Wiederkehrende Fehler lassen sich nur mit ihrer Vorgeschichte erkennen, und gelöschte Vorgänge würden den Nachweis lückenhaft machen.\nOb die Daten weiterhin erforderlich sind, wird alle zwei Jahre überprüft.',
      'Tickets are not deleted. They are the evidence of the work done: after incidents, security events and audits it must remain possible to see what was reported, changed and decided, and when. Recurring faults can only be recognised with their history, and deleted cases would leave gaps in the evidence.\nWhether the data is still needed is reviewed every two years.'),
    measuresExtra: '', dpia: '', remarks: '',
  };
}

export function buildDocument({ facts: f, form, lang, meta }) {
  const L = pick(lang);
  const text = (x) => ({ type: 'text', text: x });
  const list = (...items) => ({ type: 'list', items: items.flat().filter(Boolean) });
  const table = (head, rows) => ({ type: 'table', head, rows: rows.filter(Boolean) });
  const own = (key) => { const v = String(form[key] || '').trim(); return v ? [text(v)] : []; };
  const ownOrMissing = (key) => { const b = own(key); return b.length ? b : [{ type: 'missing' }]; };
  const onOff = (x) => (x ? L('eingeschaltet', 'switched on') : L('ausgeschaltet', 'switched off'));
  const withTicket = L('wie das Ticket', 'like the ticket');
  const who = {
    none: L('für niemanden', 'for nobody'), admins: L('für Administratoren', 'for administrators'),
    agents: L('für Bearbeiter und Administratoren', 'for agents and administrators'), all: L('für alle', 'for everyone'),
  };
  const minutes = (n) => (n ? L(`${n} Minuten`, `${n} minutes`) : null);

  const contacts = [
    [L('Verantwortlicher', 'Controller'), form.controller, true],
    [L('Leitung / gesetzliche Vertretung', 'Management / legal representative'), form.head],
    [L('Datenschutzbeauftragte Person', 'Data protection officer'), form.dpo],
    [L('Fachlich zuständig', 'Responsible for the system'), form.owner],
  ].map(([k, v, req]) => [k, String(v || '').trim() || (req ? L('– bitte ergänzen –', '– please add –') : '–')]);

  const sections = [
    { id: 'contacts', blocks: [table([], contacts)], title: L('Verantwortlicher und Ansprechpartner', 'Controller and contacts') },
    { id: 'purposes', title: L('Zwecke der Verarbeitung', 'Purposes of the processing'), blocks: ownOrMissing('purposes') },
    { id: 'legalBasis', title: L('Rechtsgrundlage', 'Legal basis'), blocks: ownOrMissing('legalBasis') },
    {
      id: 'subjects',
      title: L('Betroffene Personen', 'Data subjects'),
      blocks: [list(
        L('Personen, die Anfragen stellen oder als Teilnehmer hinzugefügt werden (mit Konto oder nur mit E-Mail-Adresse)', 'People who make requests or are added as participants (with an account or only an email address)'),
        L('Bearbeiter und Administratoren', 'Agents and administrators'),
        L('Dritte, die in Tickets, E-Mails oder Anhängen erwähnt werden', 'Third parties mentioned in tickets, emails or attachments'))],
    },
    {
      id: 'data',
      title: L('Daten und Speicherdauer', 'Data and storage periods'),
      blocks: [
        table([L('Daten', 'Data'), L('Inhalt', 'Content'), L('Speicherdauer', 'Storage period')], [
          [L('Konten', 'Accounts'),
            L('Name, Anmeldename, E-Mail-Adresse, Rolle, Sprache, letzte Anmeldung; bei lokalen Konten das Kennwort nur als Hash; Geheimnis der Zwei-Faktor-Anmeldung verschlüsselt; von Passkeys nur der öffentliche Schlüssel',
              'Name, user name, email address, role, language, last sign-in; for local accounts the password only as a hash; two-factor secret encrypted; of passkeys only the public key'),
            L('unbefristet; Konten werden deaktiviert, nicht gelöscht, weil Tickets auf sie verweisen', 'unlimited; accounts are deactivated, not deleted, because tickets refer to them')],
          [L('E-Mail-Kontakte', 'Email contacts'), L('Name und E-Mail-Adresse von Personen ohne Konto', 'Name and email address of people without an account'), L('wie Konten', 'like accounts')],
          [L('Tickets', 'Tickets'),
            L('Titel, Beschreibung, Melder, Bearbeiter, Teilnehmer, Antworten, interne Notizen, Status, Termine, Zusatzfelder, Genehmigungen', 'Title, description, reporter, assignee, participants, replies, internal notes, status, dates, extra fields, approvals'),
            L('unbefristet; der Text einzelner Antworten lässt sich löschen', 'unlimited; the text of single replies can be deleted')],
          [L('Anhänge', 'Attachments'), L('Dateien und Bilder zu Tickets', 'Files and images of tickets'), L('wie das Ticket, einzeln löschbar; nicht abgeschickte Uploads 1 Tag', 'like the ticket, can be deleted one by one; uploads never sent: 1 day')],
          [L('Verlauf', 'History'), L('Wer hat wann was am Ticket geändert', 'Who changed what in the ticket, and when'), withTicket],
          (f.imap.on || f.smtp.on) && [L('E-Mail-Daten', 'Email data'),
            L('Nachrichten-Kennungen, Empfängeradressen, Originalansicht empfangener HTML-Mails', 'Message IDs, recipient addresses, original view of received HTML mails'), withTicket],
          f.survey && [L('Zufriedenheitsumfrage', 'Satisfaction survey'), L('Bewertung und Kommentar zum Ticket', 'Rating and comment on the ticket'), withTicket],
          f.ai.on && [L('KI-Zusammenfassungen und -Hinweise', 'AI summaries and hints'), L('Vom Modell erzeugte Texte zu Tickets', 'Texts about tickets generated by the model'), L('höchstens wie das Ticket', 'at most like the ticket')],
          [L('Wissensdatenbank', 'Knowledge base'), L('Verfasser, Fassungen, Kommentare und Bewertungen von Artikeln', 'Authors, versions, comments and ratings of articles'), L('bis zum Löschen des Artikels', 'until the article is deleted')],
          [L('Geräte & Dienste', 'Devices & services'), L('Zuordnung von Geräten zu Personen, soweit eingetragen', 'Assignment of devices to people, where entered'), L('bis zum Löschen des Eintrags', 'until the entry is deleted')],
          [L('Sitzungen', 'Sessions'), L('IP-Adresse, Zeitpunkt und Art der Anmeldung, letzte Nutzung', 'IP address, time and kind of sign-in, last use'), L('bis zur Abmeldung oder zum Ablauf, höchstens rund 30 Tage', 'until sign-out or expiry, about 30 days at most')],
          (f.register || f.passwordReset) && [L('Registrierung und Kennwort vergessen', 'Registration and forgotten password'), L('E-Mail-Adresse und Einmal-Link (nur als Hash)', 'Email address and one-time link (only as a hash)'), L('höchstens rund 2 Tage', 'about 2 days at most')],
          [L('Protokolldatei', 'Log file'), L('Warnungen und Fehler, darin können Namen, E-Mail- und IP-Adressen stehen', 'Warnings and errors, which may contain names, email and IP addresses'),
            L('höchstens 2 × 1 MB, danach überschrieben; dazu das Docker-Protokoll nach den Einstellungen des Servers', 'at most 2 × 1 MB, then overwritten; plus the Docker log according to the settings of the server')],
          [L('Sicherungen', 'Backups'), L('Kopien der Datenbank, ohne Anhänge', 'Copies of the database, without attachments'),
            L(`die neuesten ${f.backupKeep} je Art; Gelöschtes verschwindet erst mit der ältesten Sicherung`, `the newest ${f.backupKeep} of each kind; deleted data only disappears with the oldest backup`)],
          f.imap.on && [L('Postfach', 'Mailbox'), L('Abgerufene E-Mails auf dem Mailserver', 'Fetched emails on the mail server'),
            f.imap.keepDays ? L(`verarbeitete E-Mails werden nach ${f.imap.keepDays} Tagen gelöscht`, `processed emails are deleted after ${f.imap.keepDays} days`)
              : L('Helfi.Space löscht dort nichts; es gelten die Regeln des Mailservers', 'Helfi.Space deletes nothing there; the rules of the mail server apply')],
        ]),
        ...own('dataExtra'),
      ],
    },
    { id: 'retention', title: L('Löschfristen und Begründung', 'Erasure periods and reasons'), blocks: ownOrMissing('retention') },
    {
      id: 'recipients',
      title: L('Herkunft der Daten und Empfänger', 'Sources of the data and recipients'),
      blocks: [
        text(L('Innerhalb des Hauses: Benutzer sehen nur eigene Tickets und solche, an denen sie teilnehmen oder die sie genehmigen; Bearbeiter die Tickets ihrer Projekte; Administratoren alle.', 'Inside the organisation: users only see their own tickets and those they take part in or approve; agents the tickets of their projects; administrators all.')),
        table([L('Angebundenes System', 'Connected system'), L('Welche Daten', 'Which data'), L('Stand', 'State')], [
          ['Active Directory / LDAP', L('Name, Anmeldename, E-Mail-Adresse und Gruppen kommen von dort; das Kennwort wird bei der Anmeldung dort geprüft und nicht gespeichert', 'Name, user name, email address and groups come from there; the password is checked there at sign-in and not stored'),
            f.ldap.on ? L(`eingeschaltet: ${f.ldap.host}`, `switched on: ${f.ldap.host}`) : onOff(false)],
          ['Single Sign-on (OpenID Connect)', L('Name, Anmeldename, E-Mail-Adresse und Gruppen kommen vom Anmeldedienst', 'Name, user name, email address and groups come from the sign-in service'),
            f.oidc.on ? L(`eingeschaltet: ${f.oidc.host}`, `switched on: ${f.oidc.host}`) : onOff(false)],
          [L('E-Mail-Empfang (IMAP)', 'Incoming email (IMAP)'), L('Absender, Empfänger, Text und Anhänge eingehender E-Mails', 'Sender, recipients, text and attachments of incoming emails'),
            f.imap.on ? L(`eingeschaltet: ${f.imap.host}`, `switched on: ${f.imap.host}`) : onOff(false)],
          [L('E-Mail-Versand (SMTP)', 'Outgoing email (SMTP)'), L('Antworten und Benachrichtigungen an Melder, Teilnehmer und Bearbeiter', 'Replies and notifications to reporters, participants and agents'),
            f.smtp.on ? L(`eingeschaltet: ${f.smtp.host}`, `switched on: ${f.smtp.host}`) : onOff(false)],
          [L('KI-Modell', 'AI model'),
            f.ai.on
              ? L(`Titel, Beschreibung und Antworten von Tickets mit den Namen der Beteiligten${f.ai.internal ? ', auch interne Notizen' : ', keine internen Notizen'}, dazu Texte, die Bearbeiter mit der KI überarbeiten; nie Anhänge. Ergebnisse sind Vorschläge für Bearbeiter${f.ai.auto ? '; nur die Komponente eines neuen Tickets setzt die KI selbst' : ''}.`,
                `Title, description and replies of tickets with the names of the people involved${f.ai.internal ? ', including internal notes' : ', no internal notes'}, plus texts agents revise with the AI; never attachments. Results are suggestions for agents${f.ai.auto ? '; only the component of a new ticket is set by the AI itself' : ''}.`)
              : L('keine Übermittlung', 'no transfer'),
            f.ai.on
              ? (f.ai.remote ? L(`eingeschaltet: ${f.ai.host} – sieht nach einem fremden Server aus: Vertrag zur Auftragsverarbeitung und Drittland prüfen`, `switched on: ${f.ai.host} – looks like someone else's server: check the processing agreement and third-country transfer`)
                : L(`eingeschaltet: ${f.ai.host} (Adresse im eigenen Netz)`, `switched on: ${f.ai.host} (address in your own network)`))
              : onOff(false)],
          [L('Suche nach neuen Versionen (GitHub)', 'Check for new versions (GitHub)'), L('keine Ticket- oder Kontodaten; GitHub sieht die IP-Adresse des Servers', 'no ticket or account data; GitHub sees the IP address of the server'), onOff(f.updateCheck)],
        ]),
        text(L('Weitere Empfänger und Dienstleister mit Zugriff (Auftragsverarbeiter):', 'Further recipients and service providers with access (processors):')),
        ...(own('processors').length ? own('processors') : [text(L('keine angegeben', 'none stated'))]),
      ],
    },
    { id: 'thirdCountries', title: L('Übermittlung in Drittländer', 'Transfers to third countries'), blocks: own('thirdCountries').length ? own('thirdCountries') : [text(L('keine angegeben', 'none stated'))] },
    {
      id: 'measures',
      title: L('Technische und organisatorische Maßnahmen (Art. 32 DSGVO)', 'Technical and organisational measures (Art. 32 GDPR)'),
      blocks: [
        table([L('Bereich', 'Area'), L('Maßnahme', 'Measure')], [
          [L('Übertragung', 'Transmission'), f.https
            ? L(`Zugriff über HTTPS${f.secureCookies ? '; Anmelde-Cookies nur über verschlüsselte Verbindungen' : '; Anmelde-Cookies sind nicht auf verschlüsselte Verbindungen beschränkt'}`, `Access over HTTPS${f.secureCookies ? '; sign-in cookies only over encrypted connections' : '; sign-in cookies are not limited to encrypted connections'}`)
            : L('Achtung: Diese Installation ist ohne HTTPS eingerichtet, die Übertragung ist nicht verschlüsselt', 'Attention: this installation is set up without HTTPS, transmission is not encrypted')],
          [L('Anmeldung', 'Sign-in'), [
            L(`Zweiter Faktor Pflicht von außen: ${who[f.mfa.external]}; im eigenen Netz: ${who[f.mfa.internal]}`, `Second factor required from outside: ${who[f.mfa.external]}; in the internal network: ${who[f.mfa.internal]}`),
            f.passkeys ? L('Passkeys möglich', 'passkeys available') : null,
            L('Bremse gegen das Durchprobieren von Kennwörtern', 'protection against guessing passwords'),
          ].filter(Boolean).join('; ')],
          [L('Automatische Abmeldung', 'Automatic sign-out'), [
            L(`ohne Nutzung nach ${minutes(f.idle.all) || `${f.idle.hours} Stunden`}`, `when idle after ${minutes(f.idle.all) || `${f.idle.hours} hours`}`),
            f.idle.admin ? L(`Administratoren nach ${minutes(f.idle.admin)}`, `administrators after ${minutes(f.idle.admin)}`) : null,
            f.idle.external ? L(`von außen nach ${minutes(f.idle.external)}`, `from outside after ${minutes(f.idle.external)}`) : null,
            L('spätestens 30 Tage nach der Anmeldung', 'at the latest 30 days after sign-in'),
          ].filter(Boolean).join('; ')],
          [L('Zugriffsrechte', 'Access rights'), L('Rechte je Projekt; interne Notizen und Tickets anderer Projekte sind für Unberechtigte nicht sichtbar', 'Rights per project; internal notes and tickets of other projects are not visible to unauthorised people')],
          [L('Kennwörter und Zugangsdaten', 'Passwords and credentials'), L('Kennwörter lokaler Konten als scrypt-Hash; hinterlegte Zugangsdaten mit AES-256-GCM verschlüsselt', 'Passwords of local accounts as scrypt hashes; stored credentials encrypted with AES-256-GCM')],
          [L('Datenträger und Sicherungen', 'Disks and backups'), L('Datenbank, Anhänge und Sicherungen verschlüsselt Helfi.Space nicht selbst; geschützt werden sie durch die Zugriffsrechte und gegebenenfalls die Verschlüsselung des Servers', 'Helfi.Space does not encrypt the database, attachments and backups itself; they are protected by the access rights and, where used, the encryption of the server')],
          [L('Nachvollziehbarkeit', 'Traceability'), L('Änderungen an Tickets stehen mit Person und Zeitpunkt im Verlauf', 'Changes to tickets are kept in the history with person and time')],
          [L('Verfügbarkeit', 'Availability'), L('Tägliche Sicherung der Datenbank und zusätzlich vor jedem Versionswechsel; Anhänge müssen mit dem Datenordner gesichert werden', 'Daily backup of the database and another one before every version change; attachments must be backed up with the data folder')],
          [L('Aktualität', 'Being up to date'), L(`Fehlerkorrekturen und Sicherheitsupdates als neue Version; Hinweis auf neue Versionen ${onOff(f.updateCheck)}`, `Fixes and security updates as new versions; notice about new versions ${onOff(f.updateCheck)}`)],
          [L('Trennung', 'Separation'), L('Oberfläche ohne Inhalte, Schriften oder Zählwerke fremder Server; empfangene HTML-Mails werden bereinigt und ohne Skripte angezeigt', 'Interface without content, fonts or trackers from other servers; received HTML mails are cleaned and shown without scripts')],
        ]),
        ...own('measuresExtra'),
      ],
    },
    {
      id: 'rights',
      title: L('Rechte der betroffenen Personen', 'Rights of the data subjects'),
      blocks: [list(
        L('Auskunft: Tickets, die eine Person gemeldet, bearbeitet oder beantwortet hat, findet die Suche nach Name oder E-Mail-Adresse.', 'Access: tickets a person reported, worked on or replied to are found by searching for the name or email address.'),
        L('Berichtigung: Name und Adresse lokaler Konten ändert ein Administrator, bei Konten aus AD oder SSO das Verzeichnis.', 'Rectification: name and address of local accounts are changed by an administrator, for accounts from AD or SSO by the directory.'),
        L('Löschung: Texte einzelner Antworten und Anhänge lassen sich löschen. Ganze Tickets und Konten löscht Helfi.Space nicht (siehe Löschfristen und Begründung).', 'Erasure: texts of single replies and attachments can be deleted. Helfi.Space does not delete whole tickets and accounts (see erasure periods and reasons).'))],
    },
    { id: 'dpia', title: L('Datenschutz-Folgenabschätzung', 'Data protection impact assessment'), blocks: own('dpia').length ? own('dpia') : [text(L('keine Angabe', 'not stated'))] },
    ...(own('remarks').length ? [{ id: 'remarks', title: L('Ergänzungen', 'Additions'), blocks: own('remarks') }] : []),
  ];

  return {
    lang,
    title: L('Verzeichnis von Verarbeitungstätigkeiten', 'Record of processing activities'),
    subtitle: L('nach Art. 30 Abs. 1 DSGVO', 'according to Art. 30(1) GDPR'),
    activity: L(`Verarbeitungstätigkeit: Ticketsystem ${meta.title}`, `Processing activity: ticket system ${meta.title}`),
    system: L(`Helfi.Space ${meta.version} · ${meta.baseUrl}`, `Helfi.Space ${meta.version} · ${meta.baseUrl}`),
    sections: sections.map((s, i) => ({ id: s.id, title: `${i + 1}. ${s.title}`, blocks: s.blocks })),
    signatures: [L('Leitung', 'Management'), L('Datenschutzbeauftragte Person', 'Data protection officer')],
  };
}
