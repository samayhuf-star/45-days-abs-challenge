// Strips every App Group entitlement from the iOS build.
// Why: the Apple bundle IDs have no App Group assigned, so signing fails if any
// target carries com.apple.security.application-groups. OneSignal still delivers
// push without it (only badge counts / confirmed delivery degrade).
const fs = require("fs");
const path = require("path");
const { withFinalizedMod } = require("@expo/config-plugins");

const KEY = "com.apple.security.application-groups";

module.exports = function withNoAppGroups(config) {
  // Mods run in reverse registration order and OneSignal's mods are registered
  // earlier than this plugin, so base/dangerous mods here would run BEFORE they
  // re-add the key. Finalized mods run after every other mod, once all
  // entitlements files are on disk, so strip the files directly.
  config = withFinalizedMod(config, [
    "ios",
    async (c) => {
      const iosDir = path.join(c.modRequest.projectRoot, "ios");
      const files = [];
      for (const dir of fs.readdirSync(iosDir, { withFileTypes: true })) {
        if (!dir.isDirectory()) continue;
        const d = path.join(iosDir, dir.name);
        for (const f of fs.readdirSync(d)) {
          if (f.endsWith(".entitlements")) files.push(path.join(d, f));
        }
      }
      const re = new RegExp(
        `[ \\t]*<key>${KEY}</key>\\s*<array>[\\s\\S]*?</array>[ \\t]*\\n?`,
        "g"
      );
      for (const file of files) {
        const src = fs.readFileSync(file, "utf8");
        const out = src.replace(re, "");
        if (out !== src) fs.writeFileSync(file, out);
      }
      return c;
    },
  ]);

  // EAS-managed credentials: don't ask EAS to register an App Group on the NSE.
  const appExtensions =
    config.extra?.eas?.build?.experimental?.ios?.appExtensions;
  if (Array.isArray(appExtensions)) {
    for (const ext of appExtensions) {
      if (ext.entitlements) delete ext.entitlements[KEY];
    }
  }
  return config;
};
