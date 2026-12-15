import { expect, test } from "@playwright/test";

test("local portfolio Worker starts with a labelled skeleton", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Portfolio skeleton — M0 sample environment")).toBeVisible();
});
