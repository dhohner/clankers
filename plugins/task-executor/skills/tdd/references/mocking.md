# Mocking

Prefer real components when they are safe, fast, and predictable.
An isolated database or temporary directory can exercise behavior a mock would miss.

For a slow, unsafe, or unpredictable dependency, substitute it at a boundary such as a service client, clock, or random source.
Keep the behavior under test real.
For example, to test how a client handles a timeout, simulate the timeout in its transport rather than replacing the client.

Use the project's existing way to supply dependencies.
Model the relevant return values, errors, and side effects faithfully.
Assert what the caller observes.
Check arguments, counts, or ordering when they are part of the contract, such as sending a notification exactly once.
