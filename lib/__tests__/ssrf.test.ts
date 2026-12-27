import { describe, it, expect } from "vitest";
import { assertSafePublicUrl, isPrivateLiteralHost } from "@/lib/ssrf";

describe("assertSafePublicUrl", () => {
  it("accepts a valid public URL", async () => {
    const result = await assertSafePublicUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    expect(result.safe).toBe(true);
  });

  it("accepts a public IP host", async () => {
    const result = await assertSafePublicUrl("https://8.8.8.8/video");
    expect(result.safe).toBe(true);
  });

  it("rejects an invalid protocol", async () => {
    for (const raw of [
      "file:///etc/passwd",
      "ftp://example.com/file",
      "data:text/plain;base64,xx",
      "javascript:alert(1)",
      "blob:https://example.com/uuid",
    ]) {
      const result = await assertSafePublicUrl(raw);
      expect(result.safe).toBe(false);
    }
  });

  it("rejects malformed URLs", async () => {
    const result = await assertSafePublicUrl("not a url at all");
    expect(result.safe).toBe(false);
  });

  it("rejects localhost", async () => {
    for (const raw of [
      "http://localhost/x",
      "http://localhost:3000/x",
      "https://sub.localhost/x",
    ]) {
      const result = await assertSafePublicUrl(raw);
      expect(result.safe).toBe(false);
    }
  });

  it("rejects loopback and private IPv4 ranges", async () => {
    const hosts = [
      "127.0.0.1",
      "127.8.8.8",
      "0.0.0.0",
      "10.0.0.1",
      "10.255.255.255",
      "172.16.0.1",
      "172.31.255.255",
      "192.168.1.1",
      "169.254.169.254", // cloud metadata
    ];
    for (const host of hosts) {
      const result = await assertSafePublicUrl(`http://${host}/`);
      expect(result.safe).toBe(false);
    }
  });

  it("rejects IPv6 loopback and private ranges", async () => {
    const hosts = ["::1", "::", "fc00::1", "fd12:3456::1", "fe80::1"];
    for (const host of hosts) {
      const result = await assertSafePublicUrl(`http://[${host}]/`);
      expect(result.safe).toBe(false);
    }
  });

  it("rejects URLs with embedded credentials", async () => {
    const result = await assertSafePublicUrl("https://user:pass@youtube.com/watch");
    expect(result.safe).toBe(false);
  });

  it("rejects a hostname that resolves to a private IP", async () => {
    const fakeResolver = async () => ["192.168.1.5"];
    const result = await assertSafePublicUrl("http://intranet.example/video").then(
      () => undefined,
    );
    void result;

    // Direct check of the resolver path:
    const hostname = "intranet.example";
    const { hasPrivateResolvedHost } = await import("@/lib/ssrf");
    expect(await hasPrivateResolvedHost(hostname, fakeResolver)).toBe(true);
  });

  it("accepts a hostname that resolves to a public IP", async () => {
    const fakeResolver = async () => ["93.184.216.34"];
    const { hasPrivateResolvedHost } = await import("@/lib/ssrf");
    expect(await hasPrivateResolvedHost("example.com", fakeResolver)).toBe(false);
  });
});

describe("isPrivateLiteralHost", () => {
  it("flags the exact metadata endpoint", () => {
    expect(isPrivateLiteralHost("169.254.169.254")).toBe(true);
  });
  it("does not flag public IPs", () => {
    expect(isPrivateLiteralHost("8.8.8.8")).toBe(false);
    expect(isPrivateLiteralHost("1.1.1.1")).toBe(false);
  });
});