export const ACCESS_LEVELS = Object.freeze({
  OWNER_ONLY: "OWNER_ONLY",
  TRUSTED_ONLY: "TRUSTED_ONLY",
  PUBLIC_ALLOWED: "PUBLIC_ALLOWED",
  INTERNAL: "INTERNAL",
  DENY: "DENY",
});

const VALID_LEVELS = new Set(Object.values(ACCESS_LEVELS));
const has = (value, key) => Object.prototype.hasOwnProperty.call(value || {}, key);

export function resolveAccessLevel(pluginConfig = {}) {
  const explicit = String(pluginConfig.accessLevel || "").trim().toUpperCase();
  if (explicit) return VALID_LEVELS.has(explicit) ? explicit : ACCESS_LEVELS.DENY;

  const category = String(pluginConfig.category || "").toLowerCase();
  if (pluginConfig.isOwner === true || category === "owner") return ACCESS_LEVELS.OWNER_ONLY;
  if (pluginConfig.isPartner === true) return ACCESS_LEVELS.TRUSTED_ONLY;

  // Only permission/context flags count as legacy access metadata. A name or
  // description alone must never make an unclassified plugin public.
  const hasLegacyMetadata = ["isOwner", "isPartner", "isPremium", "isAdmin", "isBotAdmin", "isGroup", "isPrivate"]
    .some((key) => has(pluginConfig, key));
  return hasLegacyMetadata ? ACCESS_LEVELS.PUBLIC_ALLOWED : ACCESS_LEVELS.DENY;
}

export function canRunAccessLevel(message = {}, accessLevel, mode = "public") {
  const level = String(accessLevel || ACCESS_LEVELS.DENY).toUpperCase();
  const owner = message.isOwner === true;
  const trusted = owner || message.isPairedUser === true || message.isTrustedOperator === true;

  if (level === ACCESS_LEVELS.OWNER_ONLY) return owner;
  if (level === ACCESS_LEVELS.TRUSTED_ONLY) return trusted;
  if (level === ACCESS_LEVELS.PUBLIC_ALLOWED) return String(mode).toLowerCase() === "public" || trusted;
  return false;
}

export function isAuthenticatedPairedUser(message = {}) {
  if (message.fromMe !== true || !message.botJid || !message.sender) return false;
  const jidNumber = (jid) => String(jid).split(":")[0].replace(/@.*$/, "");
  const sender = String(message.sender);
  // For LID sender IDs, Baileys' authenticated fromMe bit is the identity proof.
  return sender.endsWith("@lid") || jidNumber(sender) === jidNumber(message.botJid);
}
