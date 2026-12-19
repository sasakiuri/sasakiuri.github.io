import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/sasakiuri/");
});

test("renders the original content and metadata", async ({ page }) => {
  await expect(page).toHaveTitle("梶ヶ谷 宜之 | ホームページ");
  await expect(page.getByRole("heading", { level: 1, name: "ホームページ" })).toBeVisible();
  await expect(page.getByRole("img", { name: "ハクビシン" })).toHaveAttribute(
    "src",
    "/sasakiuri/ea98a6f9-e9a6-43ea-a6e3-464656155004.webp",
  );
  const heroLabel = page.locator("ruby.hero-label");
  await expect(heroLabel.locator("rt")).toHaveText("ARAIGUMA");
  // Mosaic ignores ruby markup, so the annotation and its parentheses run inline as body text.
  await expect(heroLabel).toHaveCSS("font-size", "17px");
  await expect(heroLabel).toHaveCSS("font-weight", "400");
  await expect(heroLabel.locator("rt")).toHaveCSS("display", "inline");
  await expect(heroLabel.locator("rt")).toHaveCSS("font-size", "17px");
  await expect(heroLabel.locator("rp").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "自己紹介" })).toHaveCount(0);

  const writing = page.getByRole("region", { name: "文章" });
  await expect(writing.getByRole("link", { name: "日記" })).toHaveAttribute("href", "/sasakuri/diary/");
  await expect(writing.getByRole("article")).toHaveCount(0);

  const works = page.getByRole("region", { name: "作ったもの" });
  const github = works.getByRole("link", { name: "GitHub" });
  await expect(github).toHaveAttribute("href", "https://github.com/sasakiuri");
  await expect(github).toHaveAttribute("rel", "noreferrer noopener");
  await expect(github).toHaveAttribute("target", "_blank");

  const socials = page.getByRole("navigation", { name: "SNS" });
  await expect(socials).toBeVisible();
  await expect(socials.getByRole("listitem")).toHaveCount(2);
  await expect(socials.getByRole("link", { name: /日記/u })).toHaveCount(0);

  const twitter = socials.getByRole("link", { name: "Twitter" });
  await expect(twitter).toHaveAttribute("href", "https://twitter.com/sasakiuri");
  await expect(twitter).toHaveAttribute("rel", "noreferrer noopener");
  await expect(twitter).toHaveAttribute("target", "_blank");
  expect(await twitter.evaluate((link) => link.getBoundingClientRect().height)).toBeGreaterThanOrEqual(24);

  await expect(socials.getByRole("link", { name: "GitHub" })).toHaveCount(0);
});

test("uses the Mosaic theme without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ height: 640, width: 320 });

  const result = await page.locator("body").evaluate((body) => {
    const style = getComputedStyle(body);
    return {
      backgroundColor: style.backgroundColor,
      color: style.color,
      hasHorizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  });

  expect(result).toEqual({
    backgroundColor: "rgb(191, 191, 191)",
    color: "rgb(0, 0, 0)",
    hasHorizontalOverflow: false,
  });
});

test("uses Mosaic fonts, link colors, and the full window width", async ({ page }) => {
  await page.setViewportSize({ height: 720, width: 1280 });

  const layout = await page.locator("body").evaluate((body) => {
    const style = getComputedStyle(body);
    const heading = document.querySelector("h1");
    const sectionHeading = document.querySelector("h2");
    const link = document.querySelector<HTMLAnchorElement>('a[href="/sasakuri/diary/"]');
    const linkedImage = document.querySelector("a img");
    if (heading === null || sectionHeading === null || link === null || linkedImage === null) {
      throw new TypeError("Missing a styled element.");
    }
    const imageStyle = getComputedStyle(linkedImage);
    return {
      bodyFontSize: style.fontSize,
      bodyLineHeight: style.lineHeight,
      contentWidth: body.getBoundingClientRect().width,
      headingFontSize: getComputedStyle(heading).fontSize,
      imageBorder: `${imageStyle.borderTopWidth} ${imageStyle.borderTopStyle} ${imageStyle.borderTopColor}`,
      linkColor: getComputedStyle(link).color,
      linkUnderlineOffset: getComputedStyle(link).textUnderlineOffset,
      marginLeft: style.marginLeft,
      marginRight: style.marginRight,
      maximumWidth: style.maxWidth,
      sectionHeadingFontSize: getComputedStyle(sectionHeading).fontSize,
      windowWidth: document.documentElement.clientWidth,
    };
  });

  expect(layout).toEqual({
    bodyFontSize: "17px",
    bodyLineHeight: "19px",
    contentWidth: layout.windowWidth - 40,
    headingFontSize: "24px",
    imageBorder: "2px solid rgb(0, 0, 176)",
    linkColor: "rgb(0, 0, 176)",
    linkUnderlineOffset: "3px",
    marginLeft: "20px",
    marginRight: "20px",
    maximumWidth: "none",
    sectionHeadingFontSize: "18px",
    windowWidth: layout.windowWidth,
  });
});

test("has no automatically detectable accessibility violations", async ({ page }) => {
  const results = await new AxeBuilder({ page }).analyze();

  expect(results.violations).toEqual([]);
});

test("exports crawler and application metadata", async ({ request }) => {
  const [manifest, robots, sitemap] = await Promise.all([
    request.get("/sasakiuri/manifest.webmanifest"),
    request.get("/robots.txt"),
    request.get("/sitemap.xml"),
  ]);

  expect(manifest.ok()).toBe(true);
  expect(await manifest.json()).toEqual(
    expect.objectContaining({
      lang: "ja",
      scope: "/sasakiuri/",
      start_url: "/sasakiuri/",
      theme_color: "#bfbfbf",
    }),
  );
  expect(await robots.text()).toContain("Sitemap: https://slithy.net/sitemap.xml");
  expect(await sitemap.text()).toContain("<loc>https://slithy.net/</loc>");
  expect(await sitemap.text()).toContain("<loc>https://slithy.net/sasakiuri/</loc>");
  expect(await sitemap.text()).toContain("<loc>https://slithy.net/sasakuri/diary/</loc>");
});
