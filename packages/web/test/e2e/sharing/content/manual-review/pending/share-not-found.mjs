// SHARE-NF01: Run against pnpm dev:web-share:mock.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const baseUrl = process.env.SHARE_E2E_BASE_URL || "http://localhost:5173";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const prefix of ["cn/share", "share"]) {
    const chinese = prefix === "cn/share";
    const page = await browser.newPage({ viewport: { width: 320, height: 800 } });
    try {
      const open = async (path, heading) => {
        await page.goto(baseUrl + "/" + prefix + "/" + path);
        await page.getByRole("heading", { name: heading, exact: true }).waitFor();
      };
      await open("mock-not-found", chinese ? "找不到分享内容" : "Share not found");
      const details = page.locator("details");
      await details.locator("summary").click();
      assert.match(await details.innerText(), /404/);
      assert.match(await details.innerText(), /3211/);
      const home = page.getByRole("link", {
        name: chinese ? "回到首页" : "Back to home",
        exact: true,
      });
      assert.equal(await home.getAttribute("href"), "https://zcode.z.ai");
      assert.equal(await home.getAttribute("target"), null);
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        true,
      );
      assert.equal(await page.locator("[data-share-login-provider]").count(), 0);
      await open("mock-private", chinese ? "找不到分享内容" : "Share not found");
      await open("mock-auth-required", chinese ? "分享不可访问" : "Share unavailable");
      await details.locator("summary").click();
      assert.match(await details.innerText(), /401/);
      assert.match(await details.innerText(), /3213/);
      assert.equal(await page.locator("[data-share-login-provider]").count(), 0);
      await open("mock-expired", chinese ? "分享已过期" : "Share expired");
      assert.equal(await home.count(), 0);
      for (const route of ["callback?code=fixture&state=fixture", "manage"]) {
        await open(
          route,
          chinese ? "分享账号功能已停用" : "Share account features are unavailable",
        );
      }
      console.log("PASS SHARE-NF01 " + prefix);
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
