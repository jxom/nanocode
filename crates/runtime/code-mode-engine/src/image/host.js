const provider = () => globalThis.__nanocodeNodeWorkspace;
let info;

function connected() {
  return typeof provider() === "function";
}

function ask(request) {
  const answer = provider()(request);
  return answer !== null && typeof answer === "object" ? answer : {};
}

function workspace() {
  if (!connected()) return undefined;
  info ??= ask({ op: "info" });
  return info;
}
