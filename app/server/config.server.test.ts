import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseConfig } from "./config.server";

const svc = (o: Record<string, unknown> = {}) => ({ name: "Frigate", icon: "frigate", description: "Cameras", group: "Life", url: "http://home.lan:5000", ...o });
const yaml = (doc: unknown) => JSON.stringify(doc); // JSON is valid YAML
const load = (doc: unknown, warn: (m: string) => void = () => {}) => parseConfig(yaml(doc), warn);
const problems = (doc: unknown) => {
  try {
    load(doc);
  } catch (e) {
    return (e as Error).message;
  }
  throw new Error("expected the config to be rejected");
};

describe("Services list is required", () => {
  it.each([[{}], [{ services: "nope" }], [[]], ["just text"]])("No services list: %j", (doc) => {
    expect(() => load(doc)).toThrow("services.yaml must contain a top-level `services:` list");
  });
});

describe("Service fields", () => {
  it("Missing fields: names position, name and the fields", () => {
    expect(problems({ services: [svc(), svc({ name: "Mealie", icon: "", url: undefined })] })).toContain("services[1] (Mealie): missing icon, url or copy");
  });

  it.each(["home.lan", "ftp://home.lan"])("Invalid URL: %s", (url) => {
    expect(problems({ services: [svc({ url })] })).toContain("url must be an absolute http(s) URL");
  });

  it("accepts https", () => {
    expect(load({ services: [svc({ url: "https://home.lan" })] }).services[0].url).toBe("https://home.lan");
  });

  it("Copy tile: copy instead of url", () => {
    const [s] = load({ services: [svc({ name: "Game server", url: undefined, copy: "192.168.1.50:16261" })] }).services;
    expect(s).toMatchObject({ url: null, copy: "192.168.1.50:16261" });
  });

  it("Link tile has no copy text", () => {
    expect(load({ services: [svc()] }).services[0]).toMatchObject({ url: "http://home.lan:5000", copy: null });
  });

  it("Both url and copy: rejected", () => {
    expect(problems({ services: [svc({ copy: "10.0.0.5" })] })).toContain("services[0] (Frigate): set url or copy, not both");
  });

  it("Duplicate name: second of Mealie/mealie is reported", () => {
    const msg = problems({ services: [svc({ name: "Mealie" }), svc({ name: "mealie" })] });
    expect(msg).toContain('services[1]: duplicate service name "mealie"');
    expect(msg).toContain("services.yaml has 1 problem:");
  });

  it("Duplicate of an invalid service: only the bad URL is reported", () => {
    const msg = problems({ services: [svc({ name: "Mealie", url: "home.lan" }), svc({ name: "mealie" })] });
    expect(msg).toContain("services[0] (Mealie): url must be");
    expect(msg).not.toContain("duplicate");
  });
});

describe("All problems reported together", () => {
  it("Several problems: counted and all listed", () => {
    const msg = problems({ services: [svc({ url: "home.lan" }), svc({ name: "Mealie", group: "" })] });
    expect(msg).toMatch(/^services\.yaml has 2 problems:/);
    expect(msg).toContain("services[0] (Frigate): url must be");
    expect(msg).toContain("services[1] (Mealie): missing group");
  });
});

describe("Groups", () => {
  it("Group order and case", () => {
    const groups = ["Life", "Home", "life", "Infra"];
    const cfg = load({ services: groups.map((group, i) => svc({ name: `S${i}`, group })) });
    expect(cfg.groups).toEqual(["LIFE", "HOME", "INFRA"]);
    expect(cfg.services[2].group).toBe("LIFE");
  });
});

describe("Service icons", () => {
  it("Known slug, any case", () => {
    const warn = vi.fn();
    const [s] = load({ services: [svc({ icon: "Frigate" })] }, warn).services;
    expect(s.iconPath).toMatch(/^M/);
    expect(warn).not.toHaveBeenCalled();
  });

  it("Unknown slug: warns and uses a placeholder", () => {
    const warn = vi.fn();
    const [known] = load({ services: [svc()] }).services;
    const [s] = load({ services: [svc({ icon: "not-a-brand" })] }, warn).services;
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('icon "not-a-brand" is not a SimpleIcons slug'));
    expect(s.iconPath).not.toBe(known.iconPath);
  });

  it("si- prefix is Simple Icons", () => {
    const [plain] = load({ services: [svc()] }).services;
    const [s] = load({ services: [svc({ icon: "si-frigate" })] }).services;
    expect(s.iconPath).toBe(plain.iconPath);
  });

  it("Material Design icon", () => {
    const warn = vi.fn();
    const [s] = load({ services: [svc({ icon: "MDI-puzzle-outline" })] }, warn).services;
    expect(s.iconPath).toMatch(/^M/);
    expect(s.iconSrc).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it("Unknown Material Design icon: warns and uses a placeholder", () => {
    const warn = vi.fn();
    load({ services: [svc({ icon: "mdi-not-an-icon-xyz" })] }, warn);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("not a Material Design icon"));
  });

  it.each([["hl-Prowlarr", "/icons/hl/prowlarr"], ["sh-cubecoders-amp", "/icons/sh/cubecoders-amp"]])("Remote icon %s is served by the dashboard", (icon, src) => {
    const warn = vi.fn();
    const [s] = load({ services: [svc({ icon })] }, warn).services;
    expect(s).toMatchObject({ iconSrc: src, iconPath: null });
    expect(warn).not.toHaveBeenCalled();
  });

  it("Malformed remote icon name: warns, placeholder, no URL", () => {
    const warn = vi.fn();
    const [s] = load({ services: [svc({ icon: "hl-../etc/passwd" })] }, warn).services;
    expect(s.iconSrc).toBeNull();
    expect(s.iconPath).toMatch(/^M/);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("not a valid Dashboard Icons name"));
  });
});

describe("Service monitor matching", () => {
  const [def, explicit, off] = load({
    services: [svc({ name: "Mealie" }), svc({ name: "Actual Budget", monitor: "Actual Budget (web)" }), svc({ name: "Kuma", monitor: false })],
  }).services;
  it("Default monitor", () => expect(def).toMatchObject({ monitor: "Mealie", monitorExplicit: false }));
  it("Explicit monitor", () => expect(explicit).toMatchObject({ monitor: "Actual Budget (web)", monitorExplicit: true }));
  it("Not monitored", () => expect(off).toMatchObject({ monitor: null, url: "http://home.lan:5000" }));
});

describe("Machines", () => {
  it("Minimal machine: monitor by name, no Glances, defaults", () => {
    const [h] = load({ hosts: [{ name: "server-1" }], services: [svc()] }).hosts;
    expect(h).toEqual({ name: "server-1", monitor: "server-1", glances: null, hasGlances: false, disk: "/", iface: null, linkMbit: 1000, group: null, kind: null, via: [], glancesAuth: null });
  });

  it("reads the optional settings", () => {
    const [h] = load({ hosts: [{ name: "storage", glances: "http://storage.lan:61208/", disk: "/mnt/data", interface: "eth0", link_mbit: 2500, monitor: false, group: " proxmox ", kind: "server" }], services: [svc()] }).hosts;
    expect(h).toEqual({ name: "storage", monitor: null, glances: "http://storage.lan:61208", hasGlances: true, disk: "/mnt/data", iface: "eth0", linkMbit: 2500, group: "proxmox", kind: "server", via: [], glancesAuth: null });
  });

  it.each([[{ name: "storage", glances: "storage.lan:61208" }], [{ name: "storage", link_mbit: 0 }]])("Invalid machine: %j", (host) => {
    expect(problems({ hosts: [host], services: [svc()] })).toContain("hosts[0] (storage):");
  });

  it("Grouped machines share a group; a blank or non-text group is none", () => {
    const hosts = load({ hosts: [{ name: "pve-1", group: "proxmox" }, { name: "pve-2", group: "proxmox" }, { name: "pi", group: "" }, { name: "nas", group: 3 }], services: [svc()] }).hosts;
    expect(hosts.map((h) => h.group)).toEqual(["proxmox", "proxmox", null, null]);
  });

  it("reads via", () => {
    const hosts = load({ hosts: [{ name: "router", kind: "router" }, { name: "pi", via: "router" }], services: [svc()] }).hosts;
    expect(hosts.map((h) => [h.kind, h.via])).toEqual([["router", []], [null, ["router"]]]);
  });

  it("Via list: several devices, no loop through shared parents", () => {
    const hosts = load({ hosts: [{ name: "router" }, { name: "vpn" }, { name: "nas", via: ["router", "vpn"] }, { name: "nuc", via: ["router", " vpn "] }], services: [svc()] }).hosts;
    expect(hosts.map((h) => h.via)).toEqual([[], [], ["router", "vpn"], ["router", "vpn"]]);
  });

  it.each([
    [[{ name: "pi", via: "router" }], 'hosts[0] (pi): via names no host called "router"'],
    [[{ name: "pi", via: "pi" }], "hosts[0] (pi): via cannot name the host itself"],
    [[{ name: "a", via: "b" }, { name: "b", via: "a" }], "hosts[0] (a): via forms a loop"],
    [[{ name: "a" }, { name: "b", via: ["a", "c"] }, { name: "c", via: ["a", "b"] }], "hosts[1] (b): via forms a loop"],
    [[{ name: "a" }, { name: "pi", via: ["a", "a"] }], "hosts[1] (pi): via names a host twice"],
    [[{ name: "a" }, { name: "pi", via: ["a", "vpn"] }], 'hosts[1] (pi): via names no host called "vpn"'],
  ])("Bad via: %j", (hosts, msg) => {
    expect(problems({ hosts, services: [svc()] })).toContain(msg);
  });

  it("requires a name", () => {
    expect(problems({ hosts: [{ glances: "http://x" }], services: [svc()] })).toContain("hosts[0]: missing name");
  });
});

describe("Site name", () => {
  it("defaults to the title", () => expect(load({ title: "LAB // STATUS", services: [svc()] }).site).toBe("LAB // STATUS"));
  it("Set", () => expect(load({ site: "THE LAB", network: "INTERNET", services: [svc()] })).toMatchObject({ site: "THE LAB", network: "INTERNET" }));
});

describe("Site favicon", () => {
  it("Default", () => expect(load({ services: [svc()] }).favicon).toBeNull());
  it("Custom icon", () => expect(load({ favicon: "https://example.lan/duck.svg", services: [svc()] }).favicon).toBe("https://example.lan/duck.svg"));
  it("Data URL", () => expect(load({ favicon: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=", services: [svc()] }).favicon).toMatch(/^data:image/));
  it.each(["duck.svg", "icons/duck.png", "/config/duck.ico"])("File path: %s", (favicon) => expect(load({ favicon, services: [svc()] }).favicon).toBe(favicon));
  it.each(["duck.txt", "ftp://x/duck.svg", "data:text/html,<b>"])("Invalid value: %s", (favicon) => {
    expect(problems({ favicon, services: [svc()] })).toContain("favicon must be an image file path, an http(s) URL or a data:image URL");
  });
});

describe("Network label", () => {
  it("Default", () => expect(load({ services: [svc()] }).network).toBe("HOME-NET"));
  it("Set", () => expect(load({ network: "GATEWAY", services: [svc()] }).network).toBe("GATEWAY"));
});

describe("Internet monitor", () => {
  it("Defaults", () => {
    expect(load({ internet: { monitor: "Cloudflare 1.1.1.1" }, services: [svc()] }).internet).toEqual({ monitor: "Cloudflare 1.1.1.1", label: "INTERNET", warnMs: 100 });
  });
  it("Missing monitor", () => {
    expect(problems({ internet: { label: "x" }, services: [svc()] })).toContain("internet: needs a `monitor:` (the Kuma monitor name) or a `check:` URL");
  });
  it("rejects a non-positive warn_ms", () => {
    expect(problems({ internet: { monitor: "m", warn_ms: -1 }, services: [svc()] })).toContain("warn_ms must be a positive number");
  });
  it("is optional", () => expect(load({ services: [svc()] }).internet).toBeNull());
});

describe("Dashboard title", () => {
  it("No title", () => expect(load({ services: [svc()] }).title).toBe("HOME // STATUS"));
  it("custom title", () => expect(load({ title: "FLAT 3", services: [svc()] }).title).toBe("FLAT 3"));
});

describe("Config file location and lifetime (getConfig)", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "eva-config-"));
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("reads CONFIG_PATH once and caches it until a reload", async () => {
    const file = path.join(dir, "services.yaml");
    fs.writeFileSync(file, yaml({ title: "FIRST", services: [svc()] }));
    vi.stubEnv("CONFIG_PATH", file);
    vi.spyOn(console, "log").mockImplementation(() => {});
    const { getConfig, configStatus } = await import("./config.server");
    expect(getConfig().title).toBe("FIRST");
    fs.writeFileSync(file, yaml({ title: "SECOND", services: [svc()] }));
    expect(getConfig().title).toBe("FIRST");
    expect(configStatus()).toEqual({ version: 1, error: null });
  });

  it("Default path: ./services.yaml", async () => {
    vi.stubEnv("CONFIG_PATH", undefined);
    vi.spyOn(console, "log").mockImplementation(() => {});
    const { getConfig } = await import("./config.server");
    expect(getConfig().services.length).toBeGreaterThan(0);
  });

  it("Unreadable file: error names the path and reason", async () => {
    const file = path.join(dir, "missing.yaml");
    vi.stubEnv("CONFIG_PATH", file);
    const { getConfig } = await import("./config.server");
    expect(() => getConfig()).toThrow(new RegExp(`cannot read ${file}: .*ENOENT`));
  });
});

describe("Live reload (watchConfig)", () => {
  let dir: string;
  let file: string;
  let stop: (() => void) | undefined;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "eva-watch-"));
    file = path.join(dir, "services.yaml");
    vi.stubEnv("CONFIG_PATH", file);
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.useFakeTimers();
  });
  afterEach(() => {
    stop?.();
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.resetModules();
    vi.restoreAllMocks();
  });
  /** Two checks: one sees the change, the next sees it has settled. */
  const settle = () => vi.advanceTimersByTime(2_000 * 2);

  async function start(doc: object | string) {
    fs.writeFileSync(file, typeof doc === "string" ? doc : yaml(doc));
    const mod = await import("./config.server");
    const seen: string[] = [];
    mod.onConfigChange((c) => seen.push(c.title));
    try {
      mod.getConfig();
    } catch {
      // invalid at start
    }
    stop = mod.watchConfig(2_000);
    return { ...mod, seen };
  }

  it("Edit without restart: a valid edit replaces the config and bumps the version", async () => {
    const { getConfig, configStatus, seen } = await start({ title: "FIRST", services: [svc()] });
    fs.writeFileSync(file, yaml({ title: "SECOND", services: [svc(), svc({ name: "Two" })] }));
    settle();
    expect(getConfig().title).toBe("SECOND");
    expect(configStatus()).toEqual({ version: 2, error: null });
    expect(seen).toEqual(["FIRST", "SECOND"]);
  });

  it("does not read a file that is still changing", async () => {
    const { getConfig } = await start({ title: "FIRST", services: [svc()] });
    fs.writeFileSync(file, "services:\n  - { name: Half");
    vi.advanceTimersByTime(2_000);
    fs.writeFileSync(file, yaml({ title: "DONE", services: [svc()] }));
    vi.advanceTimersByTime(2_000);
    expect(getConfig().title).toBe("FIRST");
    vi.advanceTimersByTime(2_000);
    expect(getConfig().title).toBe("DONE");
  });

  it("Invalid edit: keeps the last good config and reports the error until fixed", async () => {
    const { getConfig, configStatus } = await start({ title: "GOOD", services: [svc()] });
    fs.writeFileSync(file, yaml({ title: "BAD", services: [svc({ url: "not a url" })] }));
    settle();
    expect(getConfig().title).toBe("GOOD");
    expect(configStatus().version).toBe(1);
    expect(configStatus().error).toContain("services.yaml has 1 problem");
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("keeping the last good config"));
    fs.writeFileSync(file, yaml({ title: "FIXED", services: [svc()] }));
    settle();
    expect(getConfig().title).toBe("FIXED");
    expect(configStatus()).toEqual({ version: 2, error: null });
  });

  it("Invalid at start: fixing the file brings the config up", async () => {
    const { getConfig, configStatus } = await start("title: x\n");
    expect(() => getConfig()).toThrow("services.yaml must contain a top-level `services:` list");
    expect(configStatus().version).toBe(0);
    fs.writeFileSync(file, yaml({ title: "UP", services: [svc()] }));
    settle();
    expect(getConfig().title).toBe("UP");
  });

  it("Favicon edit: a change to the favicon file reloads", async () => {
    const icon = path.join(dir, "favicon.svg");
    fs.writeFileSync(icon, "<svg xmlns='http://www.w3.org/2000/svg'/>");
    const { configStatus, seen } = await start({ title: "ICON", favicon: "favicon.svg", services: [svc()] });
    fs.writeFileSync(icon, "<svg xmlns='http://www.w3.org/2000/svg'><rect width='1' height='1'/></svg>");
    settle();
    expect(configStatus().version).toBe(2);
    expect(seen).toEqual(["ICON", "ICON"]);
  });
});

describe("Glances login", () => {
  const withHost = (h: Record<string, unknown>, env: Record<string, string | undefined>) =>
    parseConfig(yaml({ hosts: [{ name: "server-1", glances: "http://10.0.0.1:61208", ...h }], services: [svc()] }), () => {}, env);
  const basic = (s: string) => `Basic ${Buffer.from(s).toString("base64")}`;

  it("no glances_password_env: no login", () => {
    expect(withHost({}, {}).hosts[0].glancesAuth).toBeNull();
  });

  it("reads the password from the named environment variable, user glances by default", () => {
    expect(withHost({ glances_password_env: "GLANCES_PASSWORD_SERVER1" }, { GLANCES_PASSWORD_SERVER1: "s3cret:é" }).hosts[0].glancesAuth).toBe(basic("glances:s3cret:é"));
  });

  it("glances_user sets the user name", () => {
    expect(withHost({ glances_password_env: "P", glances_user: "admin" }, { P: "x" }).hosts[0].glancesAuth).toBe(basic("admin:x"));
  });

  it("Variable not set: a config error naming it, not the password", () => {
    expect(() => withHost({ glances_password_env: "GLANCES_PASSWORD_SERVER1" }, {})).toThrow(/GLANCES_PASSWORD_SERVER1, which is not set/);
  });

  it("the login never reaches the page's host list", async () => {
    const cfg = withHost({ glances_password_env: "P" }, { P: "x" });
    expect(JSON.stringify(cfg.hosts.map(({ name, monitor, hasGlances, group, kind, via }) => ({ name, monitor, hasGlances, group, kind, via })))).not.toMatch(/Basic/);
  });
});

describe("URL checks (dashboard-config: check)", () => {
  it("Check own URL", () => {
    const cfg = load({ services: [svc({ name: "Collage", url: "https://example.github.io/app/", check: "url" })] });
    expect(cfg.services[0]).toMatchObject({ monitor: "check:service:Collage", monitorExplicit: false });
    expect(cfg.checks).toEqual([{ ref: "check:service:Collage", name: "Collage", group: svc().group.toUpperCase(), url: "https://example.github.io/app/" }]);
  });
  it("Check another URL, also on a copy tile", () => {
    const cfg = load({ services: [{ name: "Game", icon: "mdi-skull", description: "d", group: "G", copy: "1.2.3.4:1", check: "http://1.2.3.4:8080/" }] });
    expect(cfg.checks[0]).toMatchObject({ ref: "check:service:Game", url: "http://1.2.3.4:8080/" });
  });
  it("Check on a copy tile without a URL", () => {
    expect(problems({ services: [{ name: "Game", icon: "mdi-skull", description: "d", group: "G", copy: "x", check: "url" }] })).toContain("a copy tile needs a check URL");
  });
  it("Both monitor and check", () => {
    expect(problems({ services: [svc({ monitor: "Foo", check: "url" })] })).toContain("set monitor or check, not both");
    expect(problems({ hosts: [{ name: "r", monitor: false, check: "https://r.lan" }], services: [svc()] })).toContain("set monitor or check, not both");
    expect(problems({ internet: { monitor: "m", check: "https://1.1.1.1" }, services: [svc()] })).toContain("set monitor or check, not both");
  });
  it("Router checked by URL", () => {
    const cfg = load({ hosts: [{ name: "router", kind: "router", check: "https://192.168.1.1:8443" }], services: [svc()] });
    expect(cfg.hosts[0].monitor).toBe("check:host:router");
    expect(cfg.checks).toEqual([{ ref: "check:host:router", name: "router", group: "MACHINES", url: "https://192.168.1.1:8443" }]);
  });
  it("Invalid host check", () => {
    expect(problems({ hosts: [{ name: "r", check: "router.lan" }], services: [svc()] })).toContain("hosts[0] (r): check must be an absolute http(s) URL");
  });
  it("Internet checked by URL", () => {
    const cfg = load({ internet: { check: "https://1.1.1.1", label: "1.1.1.1" }, services: [svc()] });
    expect(cfg.internet).toEqual({ monitor: "check:internet", label: "1.1.1.1", warnMs: 100 });
    expect(cfg.checks).toEqual([{ ref: "check:internet", name: "1.1.1.1", group: "NETWORK", url: "https://1.1.1.1" }]);
  });
  it("no checks by default", () => expect(load({ services: [svc()] }).checks).toEqual([]));
});

describe("Starting view setting", () => {
  it("defaults to the Default page", () => {
    expect(load({ services: [svc()] }).view).toBe("default");
  });
  it.each([["3d", "prism"], ["Prism", "prism"], ["geofront", "geofront"], ["default", "default"]])("view: %s -> %s", (v, want) => {
    expect(load({ view: v, services: [svc()] }).view).toBe(want);
  });
  it("Bad value: names view and the allowed values", () => {
    expect(problems({ view: "map", services: [svc()] })).toMatch(/view must be one of default, 3d, prism or geofront/);
  });
});

describe("Internal services (dashboard-config: internal)", () => {
  const three = [svc({ name: "A", group: "Life" }), svc({ name: "B", group: "Infra" }), svc({ name: "C", group: "Infra", internal: true })];
  it("Single service", () => {
    const cfg = load({ services: [svc({ name: "A", internal: true }), svc({ name: "B" })] });
    expect(cfg.services.map((s) => s.internal)).toEqual([true, false]);
  });
  it("Group flagged, case-insensitive", () => {
    const cfg = load({ internal_groups: ["infra"], services: three });
    expect(cfg.services.map((s) => s.internal)).toEqual([false, true, true]);
  });
  it("Unknown internal group warns", () => {
    const warn = vi.fn();
    load({ internal_groups: ["Nope"], services: three }, warn);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('no service is in group "Nope"'));
  });
  it("Unlisted flagged, without a warning", () => {
    const warn = vi.fn();
    const cfg = load({ internal_groups: ["Unlisted"], services: three }, warn);
    expect(cfg.unlistedInternal).toBe(true);
    expect(cfg.services.map((s) => s.internal)).toEqual(load({ services: three }).services.map((s) => s.internal));
    expect(warn).not.toHaveBeenCalledWith(expect.stringContaining("no service is in group"));
    expect(load({ services: three }).unlistedInternal).toBe(false);
  });
  it("Bad values are rejected", () => {
    expect(problems({ services: [svc({ internal: "yes" })] })).toContain("internal must be true or false");
    expect(problems({ internal_groups: "Infra", services: three })).toContain("internal_groups must be a list");
  });
});
