# English ticket language

## Compose sentences

Write each sentence from the ledger's meaning, the way an English-speaking product owner would say it in refinement.
German sources leak word order and nominalizations, and English sources leak padding.

- Carried over: `As a user I want to be able to manage my saved views.`
- Composed: `As a user I want to manage my saved views.`
- Carried over: `Then a validation of the redirect URL is performed before the display of the consent screen.`
- Composed: `Then the authorization request is refused before the consent screen appears.`
- Carried over: `Admins are able to revoke access seamlessly.`
- Composed: `I revoke one app's access and the other connections keep working.`

Use a plain verb in place of `be able to`, `provide the ability to`, `ensure that`, `in order to`, `leverage`, `utilize`, `facilitate`, `streamline`, and `perform a <noun> of`.
Write scenario steps in the present indicative: `Then I see the invoice for that order`, without `should`, `must`, or `will`.

State an observable fact in place of `seamless`, `robust`, `comprehensive`, `reliable`, `intuitive`, `user-friendly`, `clearly`, `properly`, `successfully`, `as expected`, and `ensured`.

## Keep names

A product, protocol, integration, or interface term is a name that developers search for on the screen, in the documentation, and in the code.
Settle each term with the standup test: use the word the team says out loud, in whichever language that is.

- Keep the existing name: `Saved Views` stays `Saved Views`, not `View Presets`, and `Redirect URL` does not become `callback URL`.
- Keep a name the team uses in German, such as `Freigabe` or `Sachbearbeiter`, inside the English sentence: `Then the Sachbearbeiter sees the pending Freigabe for the order.`
- Translate ordinary nouns and verbs, such as `order`, `invoice`, `deadline`, and `open`.
  A German word in the source does not prove that the team says it.

Use one name, spelling, and capitalization per concept across all tickets.
Capitalize a named surface as its label does, and keep other nouns lowercase: `the Saved Views panel`, `a saved view`.
Follow the product's spelling convention, or US spelling when it has none.

## Describe outcomes

- Build sequence: `Add an invoice endpoint and wire it to the order detail page.`
- Outcome: `Customers open the correct invoice from the order detail view.`
- Internal scenario: `When performDummyHash(SECURITY_QUESTION) runs.`
- Observable scenario: `When timing normalization runs for a security question.`
- Redundant note: `The access check has to happen server-side while the data loads, not in the view.`
- Useful note: `Invoice PDFs live with the external billing provider, and an outage there still has to leave the order history readable.`
