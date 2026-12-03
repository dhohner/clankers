# To-spec bundles

`spec.yaml` is the source of truth, and `index.html` is its rendered copy for reviewers.
Given only `index.html`, look for a sibling `spec.yaml`.

## Read `spec.yaml`

`to-spec` sets the top-level `status` to `Accepted` once a reviewer accepts the spec.
With any other value the source can still change, so say so and confirm that the user wants tickets from it before slicing.

Take behavior and acceptance criteria from `blocks.requirements` and its Gherkin.
Use `blocks.testing_strategy` as validation context for those requirements; it creates no slices of its own.
Read the remaining blocks for constraints, non-goals, open questions, success measures, and links that affect a ticket.

## Recover from `index.html` alone

Take the `REQ-*` cards with their titles, descriptions, links, evidence, and validation exceptions.
The page leaves out decisions, the design tree, and contracts.
Tell the user about that gap, and ask for `spec.yaml` before slicing work that depends on them.
