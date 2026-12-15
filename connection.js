// The static entry point leaves this unset. The SQLite entry point configures
// the authenticated backend before importing the dashboard.
export let account = null;
export function configureAccount(backend) {
  account = backend;
}
