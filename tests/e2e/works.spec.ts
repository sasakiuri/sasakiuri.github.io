import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("links the personal page to Lath and each oss package", async ({ page }) => {
  await page.goto("/sasakiuri/");
  await page.getByRole("link", { name: "作品一覧" }).click();
  await expect(page).toHaveURL("/sasakiuri/works/");
  await expect(page).toHaveTitle("作ったもの | 梶ヶ谷 宜之");
  await expect(page.getByRole("heading", { name: "作ったもの", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Lath", exact: true })).toHaveAttribute(
    "href",
    "https://github.com/sasakiuri/lath",
  );
  const packages = page.locator("dt a");
  await expect(packages).toHaveCount(17);
  const names = await packages.allTextContents();
  expect(new Set(names).size).toBe(names.length);
  for (const name of names) {
    const link = page.getByRole("link", { name, exact: true });
    await expect(link).toHaveAttribute("href", `https://github.com/sasakiuri/oss/tree/1.x/packages/${name}`);
    await expect(page.locator("dl > div").filter({ has: link }).locator("dd")).not.toBeEmpty();
  }
  await page.getByRole("link", { name: "ホームページに戻る" }).click();
  await expect(page).toHaveURL("/sasakiuri/");
});

test("keeps the catalogue accessible on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ height: 640, width: 320 });
  await page.goto("/sasakiuri/works/");
  await page.getByRole("link", { name: "開発ツールと共通設定" }).click();
  await expect(page).toHaveURL("/sasakiuri/works/#tools");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
