import { isIP } from "node:net";
import { lookup } from "node:dns/promises";
import type { LookupAddress } from "node:dns";

type HostResolver = (hostname: string) => Promise<LookupAddress[] | string[]>;

const defaultResolver: HostResolver = async (hostname) => {
  const result = await lookup(hostname, { all: true });
  return result as LookupAddress[];
};

function isIpv4InRange(ip: string, base: string, prefix: number): boolean {
  const octets = ip.split(".").map(Number);
  if (octets.length !== 4) return false;
  const baseOctets = base.split(".").map(Number);
  const mask = -1 << (32 - prefix);
  const ipInt =
    (octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3];
  const baseInt =
    (baseOctets[0] << 24) | (baseOctets[1] << 16) | (baseOctets[2] << 8) | baseOctets[3];
  return (ipInt & mask) === (baseInt & mask);
}

function isIpv6InRange(ip: string, base: string, prefix: number): boolean {
  const expand = (addr: string): string => {
    const raw = addr.includes("%") ? addr.split("%")[0] : addr;
    let [head, tail] = raw.split("::");
    if (!tail) tail = "";
    if (!head) head = "0";
    const headParts = head ? head.split(":") : [];
    const tailParts = tail ? tail.split(":") : [];
    const missing = 8 - headParts.length - tailParts.length;
    return [...headParts, ...Array(Math.max(missing, 0)).fill("0"), ...tailParts]
      .map((part) => part.padStart(4, "0"))
      .join(":");
  };

  const ipBig = BigInt(`0x${expand(ip).split(":").join("")}`);
  const baseBig = BigInt(`0x${expand(base).split(":").join("")}`);
  const mask = BigInt(-1) << BigInt(128 - prefix);
  return (ipBig & mask) === (baseBig & mask);
}

/**
 * Synchronous check that only inspects the literal host string.
 * It catches the common cases quickly without a DNS lookup.
 */
export function isPrivateLiteralHost(host: string): boolean {
  const cleanHost = host.toLowerCase().replace(/^\[|\]$/g, "");

  if (cleanHost === "localhost" || cleanHost.endsWith(".localhost")) {
    return true;
  }

  const version = isIP(cleanHost);

  if (version === 4) {
    if (
      isIpv4InRange(cleanHost, "127.0.0.0", 8) || // loopback
      isIpv4InRange(cleanHost, "0.0.0.0", 8) || // current network
      isIpv4InRange(cleanHost, "10.0.0.0", 8) || // private
      isIpv4InRange(cleanHost, "172.16.0.0", 12) || // private
      isIpv4InRange(cleanHost, "192.168.0.0", 16) || // private
      isIpv4InRange(cleanHost, "169.254.0.0", 16) // link-local (cloud metadata shape)
    ) {
      return true;
    }
    return false;
  }

  if (version === 6) {
    if (
      isIpv6InRange(cleanHost, "::1", 128) || // loopback
      isIpv6InRange(cleanHost, "::", 128) || // unspecified
      isIpv6InRange(cleanHost, "fc00::", 7) || // unique local
      isIpv6InRange(cleanHost, "fe80::", 10) // link-local
    ) {
      return true;
    }
    return false;
  }

  return false;
}

/**
 * Resolve the host and reject any answer that points at a private, loopback,
 * link-local, or otherwise internal address. Important in serverless runtimes
 * where the DNS lookup may happen on a different resolver than the fetch call.
 */
export async function hasPrivateResolvedHost(
  host: string,
  resolver: HostResolver = defaultResolver,
): Promise<boolean> {
  if (isPrivateLiteralHost(host)) return true;

  const cleanHost = host.toLowerCase().replace(/^\[|\]$/g, "");
  const version = isIP(cleanHost);
  if (version === 4 || version === 6) {
    return isPrivateLiteralHost(cleanHost);
  }

  try {
    const addresses = await resolver(cleanHost);
    const list = (addresses as LookupAddress[]).map((entry) =>
      typeof entry === "string" ? entry : entry.address,
    );
    return list.some((address) => isPrivateLiteralHost(address));
  } catch {
    // Resolution failures are handled by the caller with a safe error message.
    return false;
  }
}

export interface UrlSafety {
  safe: boolean;
  reason?: string;
}

/**
 * Full-host validation used by the /api/media route.
 */
export async function assertSafePublicUrl(rawUrl: string): Promise<UrlSafety> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { safe: false, reason: "Invalid URL" };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { safe: false, reason: "Unsupported protocol" };
  }
  if (parsed.username || parsed.password) {
    return { safe: false, reason: "Embedded credentials are not allowed" };
  }
  if (parsed.hostname.length > 255) {
    return { safe: false, reason: "Host too long" };
  }

  const resolvedPrivate = await hasPrivateResolvedHost(parsed.hostname);
  if (resolvedPrivate) {
    return {
      safe: false,
      reason: "This address points to a private or internal network",
    };
  }

  return { safe: true };
}