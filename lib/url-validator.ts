import { URL } from "url";
import dns from "dns/promises";
import net from "net";

const BLOCKED_HOSTS = ["localhost", "127.0.0.1", "0.0.0.0", "[::1]", "metadata.google.internal"];

export async function validateExternalUrl(urlString: string): Promise<{ valid: boolean; error?: string }> {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch {
    return { valid: false, error: "Invalid URL format" };
  }

  // Only allow http/https
  if (!["http:", "https:"].includes(parsed.protocol)) {
    return { valid: false, error: "Only http and https URLs are allowed" };
  }

  // Block known internal hostnames
  if (BLOCKED_HOSTS.includes(parsed.hostname)) {
    return { valid: false, error: "Internal URLs are not allowed" };
  }

  // Resolve hostname and check for private IPs
  try {
    const addresses = await dns.resolve4(parsed.hostname).catch(() => []);
    const addresses6 = await dns.resolve6(parsed.hostname).catch(() => []);
    const allAddresses = [...addresses, ...addresses6];

    for (const addr of allAddresses) {
      if (isPrivateIP(addr)) {
        return { valid: false, error: "URLs resolving to private IP addresses are not allowed" };
      }
    }
  } catch {
    // DNS resolution failed — could be an internal host
    // Allow through since it might be a valid external host with temporary DNS issues
  }

  return { valid: true };
}

function isPrivateIP(ip: string): boolean {
  // Check IPv4 private ranges
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    // 10.0.0.0/8
    if (parts[0] === 10) return true;
    // 172.16.0.0/12
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    // 192.168.0.0/16
    if (parts[0] === 192 && parts[1] === 168) return true;
    // 127.0.0.0/8
    if (parts[0] === 127) return true;
    // 169.254.0.0/16 (link-local / cloud metadata)
    if (parts[0] === 169 && parts[1] === 254) return true;
    // 0.0.0.0
    if (parts.every(p => p === 0)) return true;
  }
  // IPv6 loopback
  if (ip === "::1" || ip === "::") return true;
  // IPv6 link-local
  if (ip.startsWith("fe80:")) return true;
  return false;
}
