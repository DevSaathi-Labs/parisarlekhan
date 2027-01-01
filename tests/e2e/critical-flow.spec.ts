import { expect, test } from "@playwright/test";

test.describe("convertonlinething critical flows", () => {
  test("homepage renders canonical brand name, search, and active tool link", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText(/your media\.\s*transformed\./i)).toBeVisible();
    await expect(page.getByRole("link", { name: "Add Image to MP3" }).first()).toBeVisible();
    await expect(page.locator("footer")).toContainText("DevSaathi Labs");
    await expect(page.locator("footer")).toContainText("With you, with your dreams.");
  });

  test("theme toggle switches between light and dark mode", async ({ page }) => {
    await page.goto("/");
    const toggle = page.getByRole("button", { name: /switch to (dark|light) mode/i });
    const hadDark = await page.evaluate(() =>
      document.documentElement.classList.contains("dark"),
    );
    await toggle.click();
    const hasDarkAfter = await page.evaluate(() =>
      document.documentElement.classList.contains("dark"),
    );
    expect(hasDarkAfter).toBe(!hadDark);
  });

  test("add-image-to-mp3 workbench renders both uploaders and mode toggle", async ({ page }) => {
    await page.goto("/tools/add-image-to-mp3");
    await expect(page.getByRole("heading", { name: "Add Image to MP3" })).toBeVisible();
    await expect(page.getByText("MP3 Audio File")).toBeVisible();
    await expect(page.getByText("Cover Image File")).toBeVisible();

    await page.getByRole("button", { name: /Create MP4 music video/i }).click();
    await expect(page.getByText("Video size & duration")).toBeVisible();
    await expect(page.getByText("16:9 Landscape")).toBeVisible();
    await expect(page.getByText("9:16 Vertical")).toBeVisible();
    await expect(page.getByText("1:1 Square")).toBeVisible();
  });

  test("video-to-audio workbench renders as available", async ({ page }) => {
    await page.goto("/tools/video-to-audio");
    await expect(page.getByRole("heading", { name: "Video to Audio" })).toBeVisible();
    await expect(page.getByText("Available")).toBeVisible();
    await expect(page.getByText("Output audio format")).toBeVisible();
  });

  test("blur-image workbench renders uploader and strength control", async ({ page }) => {
    await page.goto("/tools/blur-image");
    await expect(page.getByRole("heading", { name: "Blur image" })).toBeVisible();
    await expect(page.getByText("Coming soon")).toBeVisible();
    await expect(page.getByLabel("Blur strength")).toBeVisible();
  });
});
