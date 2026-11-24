/**
 * Google Wallet (Pedido 18) — server-side only. Signs with the service account key through
 * WebCrypto (RS256), so no extra library. Nothing in here may reach the browser: it's only
 * imported by the handlers in googleWallet.functions.ts.
 *
 * Flow: get an OAuth token → make sure the class exists (insert, or update on 409) → insert the
 * object, or update it on 409 → sign a "skinny" save JWT that only carries the object id. The
 * object ids are stable (collector number, certificate code), so saving again updates the same
 * pass instead of adding another.
 */

export type ServiceAccount = { client_email: string; private_key: string };
type LocalString = { defaultValue: { language: string; value: string } };

const API = "https://walletobjects.googleapis.com/walletobjects/v1";
const SCOPE = "https://www.googleapis.com/auth/wallet_object.issuer";
export const BACKGROUND = "#0e0909"; // the site background, oklch(0.08 0.005 20)

/** The key from the server secret, or null when it's missing or not a service account key. */
export function readServiceAccount(raw: string | undefined): ServiceAccount | null {
  if (!raw) return null;
  try {
    const key = JSON.parse(raw) as Partial<ServiceAccount>;
    if (typeof key.client_email !== "string" || typeof key.private_key !== "string") return null;
    if (!key.private_key.includes("PRIVATE KEY")) return null;
    return { client_email: key.client_email, private_key: key.private_key };
  } catch {
    return null;
  }
}

/** Issuer ids are long numbers. */
export const cleanIssuerId = (raw: string | undefined) =>
  raw && /^\d{6,25}$/.test(raw.trim()) ? raw.trim() : null;

// ── JWT (RS256) ─────────────────────────────────────────────────────────────────────────────

const b64url = (bytes: Uint8Array) => {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const utf8 = (s: string) => new TextEncoder().encode(s);

async function importKey(pem: string): Promise<CryptoKey> {
  const body = pem.replace(/-----[A-Z ]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  return crypto.subtle.importKey(
    "pkcs8",
    der,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

export async function signJwt(payload: object, privateKeyPem: string): Promise<string> {
  const head = b64url(utf8(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const body = b64url(utf8(JSON.stringify(payload)));
  const key = await importKey(privateKeyPem);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, utf8(`${head}.${body}`));
  return `${head}.${body}.${b64url(new Uint8Array(sig))}`;
}

// ── Google APIs ─────────────────────────────────────────────────────────────────────────────

async function accessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const assertion = await signJwt(
    {
      iss: sa.client_email,
      scope: SCOPE,
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    },
    sa.private_key,
  );
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  const json = (await res.json().catch(() => ({}))) as { access_token?: string };
  if (!res.ok || !json.access_token) throw new WalletError("google_auth", res.status);
  return json.access_token;
}

/** For the admin check: does Google accept the key? The HTTP status, never the token. */
export async function checkGoogleAuth(sa: ServiceAccount): Promise<number> {
  try {
    await accessToken(sa);
    return 200;
  } catch (e) {
    return e instanceof WalletError ? e.status : 0;
  }
}

export class WalletError extends Error {
  constructor(
    readonly step: string,
    readonly status: number,
  ) {
    super(`Google Wallet ${step} failed (${status})`);
  }
}

/** Insert, or update when it already exists (409). */
async function upsert(token: string, kind: "genericClass" | "genericObject", body: { id: string }) {
  const headers = { authorization: `Bearer ${token}`, "content-type": "application/json" };
  const ins = await fetch(`${API}/${kind}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  if (ins.ok) return;
  if (ins.status !== 409) throw new WalletError(`${kind}.insert`, ins.status);
  const upd = await fetch(`${API}/${kind}/${encodeURIComponent(body.id)}`, {
    method: "PUT",
    headers,
    body: JSON.stringify(body),
  });
  if (!upd.ok) throw new WalletError(`${kind}.update`, upd.status);
}

/** Puts the class and the object in place, then returns the "Save to Google Wallet" link. */
export async function saveLink(
  sa: ServiceAccount,
  pass: { cls: { id: string }; obj: { id: string; classId: string } },
  origin: string,
): Promise<string> {
  const token = await accessToken(sa);
  await upsert(token, "genericClass", pass.cls);
  await upsert(token, "genericObject", pass.obj);
  const jwt = await signJwt(
    {
      iss: sa.client_email,
      aud: "google",
      typ: "savetowallet",
      origins: [origin],
      payload: { genericObjects: [{ id: pass.obj.id, classId: pass.obj.classId }] },
    },
    sa.private_key,
  );
  return `https://pay.google.com/gp/v/save/${jwt}`;
}

// ── The two passes ──────────────────────────────────────────────────────────────────────────

const ls = (value: string): LocalString => ({ defaultValue: { language: "en-US", value } });
const field = (id: string) => ({
  firstValue: { fields: [{ fieldPath: `object.textModulesData['${id}']` }] },
});
/** Object ids: issuer id, a dot, then letters, digits, "-", "_" or "." only. */
const safe = (s: string) => s.replace(/[^A-Za-z0-9_.-]/g, "_");

function template(ids: [string, string, string]) {
  return {
    classTemplateInfo: {
      cardTemplateOverride: {
        cardRowTemplateInfos: [
          {
            threeItems: {
              startItem: field(ids[0]),
              middleItem: field(ids[1]),
              endItem: field(ids[2]),
            },
          },
        ],
      },
    },
  };
}

const text = (id: string, header: string, body: string | null | undefined) =>
  body ? [{ id, header, body }] : [];

export type CollectorPassInput = {
  issuerId: string;
  siteUrl: string;
  handle: string;
  name: string | null;
  /** The collector's own logo (public PNG), shown as the pass's big image. */
  logoUrl?: string | null;
  /** Pedido 25: the picture of their own collector card (checked). Preferred over the logo. */
  cardImageUrl?: string | null;
  collectorNumber: number;
  level: string | null;
  club: string | null;
  vaultPublic: boolean;
};

export function collectorPass(i: CollectorPassInput) {
  const classId = `${i.issuerId}.scammy_collector_card`;
  const vault = `${i.siteUrl}/v/${encodeURIComponent(i.handle)}`;
  return {
    cls: { id: classId, ...template(["number", "level", "club"]) },
    obj: {
      id: collectorObjectId(i.issuerId, i.collectorNumber),
      classId,
      state: "ACTIVE",
      hexBackgroundColor: BACKGROUND,
      logo: {
        sourceUri: { uri: `${i.siteUrl}/brand/wallet-logo.png` },
        contentDescription: ls("Scammy Collectors"),
      },
      cardTitle: ls("Scammy Collectors"),
      // With a name: the name as the title and the @handle under it; without, as before.
      subheader: ls(i.name ? `@${i.handle}` : "Collector card"),
      header: ls(i.name ?? `@${i.handle}`),
      ...(i.cardImageUrl || i.logoUrl
        ? {
            heroImage: {
              sourceUri: { uri: (i.cardImageUrl || i.logoUrl)! },
              contentDescription: ls(`@${i.handle}`),
            },
          }
        : {}),
      textModulesData: [
        ...text("number", "Collector No.", `#${String(i.collectorNumber).padStart(4, "0")}`),
        ...text("level", "Level", i.level),
        ...text("club", "Club", i.club),
      ],
      // The QR only when the vault is public: it opens the public vault.
      ...(i.vaultPublic
        ? { barcode: { type: "QR_CODE", value: vault, alternateText: "Public vault" } }
        : {}),
    },
  };
}

export type CardPassInput = {
  issuerId: string;
  siteUrl: string;
  certCode: string;
  title: string;
  cardNumber: string | null;
  imageUrl: string | null;
  /** Pedido 23: the 1032x812 PNG made for Wallet. Preferred over the photo. */
  walletImageUrl?: string | null;
  since: string;
};

/** The hero image: the Wallet PNG, else the photo when it's JPG or PNG (Wallet won't take WebP). */
export function cardHero(walletImageUrl: string | null | undefined, imageUrl: string | null) {
  if (walletImageUrl) return walletImageUrl;
  return imageUrl && /\.(jpe?g|png)(\?|$)/i.test(imageUrl) ? imageUrl : null;
}

/** The pass object id of a collector card — the same one collectorPass saves. */
export const collectorObjectId = (issuerId: string, collectorNumber: number) =>
  `${issuerId}.collector-${collectorNumber}`;

/**
 * Pedido 25: the collector card picture goes on the pass only from this project's
 * wallet-images bucket and from this person's own path; anything else is dropped.
 */
export function collectorCardImage(
  url: string | null | undefined,
  supabaseUrl: string | undefined,
  userId: string,
): string | null {
  if (!url || !supabaseUrl) return null;
  const prefix = `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/wallet-images/collector/${userId}-`;
  return url.startsWith(prefix) && /^\d{1,20}\.png$/.test(url.slice(prefix.length)) ? url : null;
}

/** The pass object id of a certificate — the same one walletLink saves. */
export const cardObjectId = (issuerId: string, certCode: string) =>
  `${issuerId}.cert-${safe(certCode)}`;

/**
 * Pedido 23: puts a new hero image on a pass that already exists, so whoever saved it sees the
 * new photo without tapping again. A pass nobody saved yet (404) is left alone — it gets the
 * image when it's first saved. Returns whether it updated one.
 */
export async function patchCardHero(
  sa: ServiceAccount,
  objectId: string,
  hero: string,
  title: string,
): Promise<boolean> {
  const token = await accessToken(sa);
  const headers = { authorization: `Bearer ${token}`, "content-type": "application/json" };
  const url = `${API}/genericObject/${encodeURIComponent(objectId)}`;
  const got = await fetch(url, { headers });
  if (got.status === 404) return false;
  if (!got.ok) throw new WalletError("genericObject.get", got.status);
  const res = await fetch(url, {
    method: "PATCH",
    headers,
    body: JSON.stringify({
      heroImage: { sourceUri: { uri: hero }, contentDescription: ls(title) },
    }),
  });
  if (!res.ok) throw new WalletError("genericObject.patch", res.status);
  return true;
}

/** Only what the public certificate page already shows: the card, its photo and the date. */
export function cardPass(i: CardPassInput) {
  const classId = `${i.issuerId}.scammy_card_in_collection`;
  const cert = `${i.siteUrl}/cert/${encodeURIComponent(i.certCode)}`;
  const hero = cardHero(i.walletImageUrl, i.imageUrl);
  return {
    cls: { id: classId, ...template(["numbering", "certificate", "since"]) },
    obj: {
      id: cardObjectId(i.issuerId, i.certCode),
      classId,
      state: "ACTIVE",
      hexBackgroundColor: BACKGROUND,
      logo: {
        sourceUri: { uri: `${i.siteUrl}/brand/wallet-logo.png` },
        contentDescription: ls("Scammy Collectors"),
      },
      cardTitle: ls("Scammy Collectors"),
      subheader: ls("Card in my collection"),
      header: ls(i.title),
      ...(hero ? { heroImage: { sourceUri: { uri: hero }, contentDescription: ls(i.title) } } : {}),
      textModulesData: [
        ...text("numbering", "Numbering", i.cardNumber),
        ...text("certificate", "Certificate", i.certCode),
        ...text("since", "Since", i.since),
      ],
      barcode: { type: "QR_CODE", value: cert, alternateText: i.certCode },
    },
  };
}
