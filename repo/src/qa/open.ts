/** Entry point kept tiny: the panel and its scenario data load only when somebody opens it. */
export function openSecretSettings() {
  void import("./panel").then((m) => m.openQaPanel(), (err) => console.error("QA panel failed to load", err));
}
