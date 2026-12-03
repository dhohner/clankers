# German ticket language

## Compose sentences

Write each sentence from the ledger's meaning, the way a German product owner would say it in refinement.
A sentence that mirrors English word order or idiom is a translation, so rewrite it.

- Translated: `Als Nutzer möchte ich in der Lage sein, meine gespeicherten Ansichten zu verwalten.`
- Composed: `Als Nutzer möchte ich meine gespeicherten Ansichten verwalten.`
- Translated: `Dann wird die Exportdatei erfolgreich heruntergeladen mit allen angewendeten Filtern.`
- Composed: `Dann erhalte ich eine Exportdatei, die nur die gefilterten Einträge enthält.`

Use a plain verb in place of `in der Lage sein` and `es wird sichergestellt, dass`.
Anchor steps to the person acting: `ich öffne`, `ich sehe`, `ich erhalte`.

State an observable fact in place of `nahtlos`, `robust`, `umfassend`, `zuverlässig`, `eindeutig`, `klar und verständlich`, `erfolgreich`, and `sichergestellt`.

## Keep names

A product, protocol, integration, or interface term is a name that developers search for on the screen, in the documentation, and in the code.
Settle each term with the standup test: use the word the team says out loud, in whichever language that is.

- Domain vocabulary and everyday words are German, such as `Bestellung`, `Rechnung`, `Freigabe`, `Frist`, `öffnen`, and `Liste`.
  A team says `Ich storniere die Bestellung`, not `Ich cancele die Order`.
- An English name stays whole, and no word inside it becomes German.
  It takes a German article, as in `die Redirect URL`, and the usual hyphens before a German noun, as in `Rate-Limit-Budget`.

Examples:

- Translated: `Die Weiterleitungs-URL muss auf https lauten, bevor das Zugriffstoken ausgestellt wird.`
- Composed: `Die Redirect URL muss https verwenden, bevor wir das Access Token ausstellen.`
- Translated: `Nach einer Rücksetzung greift die Ratenbegrenzung erneut, und der Funktionsschalter bleibt aktiv.`
- Composed: `Nach einem Rollback greifen die Rate Limits erneut, und das Feature Flag bleibt aktiv.`
- Translated: `Der Trichter zeigt den Leerzustand, solange keine Ereignisse erfasst wurden.`
- Composed: `Der Funnel zeigt den Empty State, solange keine Events erfasst wurden.`

Use one name and spelling per concept across all tickets: `Redirect URL` and `Redirect-URL` read as two things.

## Describe outcomes

- Build sequence: `Einen Rechnungs-Endpoint anlegen und mit der Bestelldetailseite verdrahten.`
- Outcome: `Kunden können die korrekte Rechnung aus der Bestelldetailansicht öffnen.`
- Internal scenario: `Wenn performDummyHash(GEHEIMFRAGE) ausgeführt wird.`
- Observable scenario: `Wenn die Timing-Normalisierung für eine Geheimfrage durchgeführt wird.`
- Redundant note: `Die Zugriffsprüfung muss serverseitig beim Laden der Daten erfolgen, nicht erst in der Ansicht.`
- Useful note: `Die Rechnungs-PDFs liegen beim externen Abrechnungsdienst; sein Ausfall muss den Bestellverlauf lesbar lassen.`
