import { describe, expect, it } from "vitest";
import { resourcePath } from "./routes.ts";

const SITE = "1978123456789012480";
const DEP = "1978123456789012481";

describe("resourcePath", () => {
  it.each([
    ["mythic-harness-site://usage", "/api/v1/sites/usage"],
    ["mythic-harness-site://plans", "/api/v1/sites/plans"],
    ["mythic-harness-site://sites", "/api/v1/sites"],
    ["mythic-harness-site://sites?cursor=", "/api/v1/sites"],
    [
      "mythic-harness-site://sites?cursor=a%2Fb&limit=20",
      "/api/v1/sites?cursor=a%2Fb&limit=20",
    ],
    [`mythic-harness-site://sites/${SITE}`, `/api/v1/sites/${SITE}`],
    [
      `mythic-harness-site://sites/${SITE}/deployments?cursor=x`,
      `/api/v1/sites/${SITE}/deployments?cursor=x`,
    ],
    [
      `mythic-harness-site://sites/${SITE}/deployments/${DEP}`,
      `/api/v1/sites/${SITE}/deployments/${DEP}`,
    ],
    [`mythic-harness-site://sites/${SITE}/cover`, `/api/v1/sites/${SITE}/cover`],
    [`mythic-harness-site://sites/${SITE}/analytics`, `/api/v1/sites/${SITE}/analytics`],
    [
      `mythic-harness-site://sites/${SITE}/analytics?range=30d`,
      `/api/v1/sites/${SITE}/analytics?range=30d`,
    ],
    [
      `mythic-harness-site://sites/analytics/pv24h?siteIds=${SITE},${DEP}`,
      `/api/v1/sites/analytics/pv24h?siteIds=${SITE}%2C${DEP}`,
    ],
    [
      `mythic-harness-site://sites/${SITE}/deployments/${DEP}/logs?offset=12`,
      `/api/v1/sites/${SITE}/deployments/${DEP}/logs?offset=12`,
    ],
  ])("maps %s", (uri, path) => {
    expect(resourcePath(uri)).toBe(path);
  });

  it.each([
    "mythic-harness-site://other",
    "https://sites/1",
    "mythic-harness-site://usage?cursor=1",
    "mythic-harness-site://plans?limit=1",
    "mythic-harness-site://plans/free",
    "mythic-harness-site://sites/abc",
    "mythic-harness-site://sites/0123",
    "mythic-harness-site://sites/1/deployments/2/logs/extra",
    "mythic-harness-site://sites/1/cover/2",
    "mythic-harness-site://sites/1/cover?offset=1",
    "mythic-harness-site://sites/1/settings",
    "mythic-harness-site://sites/1/deployments/2/logs?offset=-1",
    "mythic-harness-site://sites?limit=1e3",
    "mythic-harness-site://sites?cursor=a&cursor=b",
    "mythic-harness-site://sites/1/deployments/2?offset=1",
    "mythic-harness-site://user@sites",
    "mythic-harness-site://sites/..%2Fusage",
    "mythic-harness-site://sites/1/analytics?range=1y",
    "mythic-harness-site://sites/1/analytics?offset=1",
    "mythic-harness-site://sites/1/analytics/pages",
    "mythic-harness-site://sites/analytics",
    "mythic-harness-site://sites/analytics/pv24h?siteIds=1,abc",
    `mythic-harness-site://sites/analytics/pv24h?siteIds=${Array(21).fill("1").join(",")}`,
    "mythic-harness-site://sites/analytics/pv24h?range=24h",
    "not a uri",
  ])("rejects %s", (uri) => {
    expect(resourcePath(uri)).toBeUndefined();
  });
});
