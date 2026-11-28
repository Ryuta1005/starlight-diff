import "../../../packages/starlight-diff/tests/line-diff.spec.js";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { expect, test } from "../../../packages/starlight-diff/tests/diff-fixture.js";

const document = (title: string, body: string) => `---\ntitle: ${title}\n---\n${body}\n`;

for (const mode of ["build", "dev"] as const) {
  test(`exclusion verification: ${mode} does not publish deleted viewer README`, async ({ diffFixture, page }) => {
    const fixture = await diffFixture(
      async (root) => {
        await writeFile(join(dirname(root), "example.md"), document("Example", "Before external content."));
        await writeFile(join(dirname(root), "retired.md"), document("Retired page", "Archived external content."));
        await writeFile(
          join(root, "README.md"),
          document("Excluded viewer README", "This is not a Starlight document."),
        );
        await writeFile(join(root, "docs-pattern.mjs"), `export const docsPattern = ['**/*.md', '!viewer/**/*.md'];\n`);
        await writeFile(
          join(root, "src/content.config.ts"),
          `import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { docsSchema } from '@astrojs/starlight/schema';
import { docsPattern } from '../docs-pattern.mjs';
export const collections = {
  docs: defineCollection({
    loader: glob({ base: '..', pattern: docsPattern }),
    schema: docsSchema(),
  }),
};
`,
        );
        await writeFile(
          join(root, "astro.config.mjs"),
          `import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import starlightDiff from 'starlight-diff';
import { docsPattern } from './docs-pattern.mjs';
export default defineConfig({
  integrations: [starlight({ title: 'External docs', plugins: [starlightDiff({ baseBranch: 'develop', docsDir: '..', docsPattern })] })],
});
`,
        );
        await mkdir(join(root, "src/pages"), { recursive: true });
        await writeFile(
          join(root, "src/pages/collection.json.ts"),
          `import { getCollection } from 'astro:content';
export async function GET() {
  return new Response(JSON.stringify((await getCollection('docs')).map(({ id, filePath }) => ({ id, filePath }))));
}
`,
        );
      },
      { sitePath: "docs/viewer" },
    );
    await fixture.git("branch", "develop");
    const docsRoot = dirname(fixture.siteRoot);
    let origin: string;
    if (mode === "dev") {
      origin = await fixture.dev();
      await page.goto(`${origin}/example/`);
      await expect(page.locator("main .sl-markdown-content")).toHaveText("Before external content.");
      await expect(page.locator("main .starlight-diff-inline-added")).toHaveCount(0);
      const entries = await (await page.request.get(`${origin}/collection.json`)).json();
      expect(entries).toEqual(expect.arrayContaining([{ id: "example", filePath: "../example.md" }]));
      expect(entries.some(({ filePath }: { filePath: string }) => filePath === "README.md")).toBe(false);
      console.log("DEV BASELINE collection:", JSON.stringify(entries));
    }
    await writeFile(join(docsRoot, "example.md"), document("Example", "After external content."));
    await writeFile(join(docsRoot, "new.md"), document("New page", "New external content."));
    await rm(join(docsRoot, "retired.md"));
    await rm(join(fixture.siteRoot, "README.md"));
    if (mode === "build") {
      const result = await fixture.build();
      expect(result.code, result.stdout + result.stderr).toBe(0);
      origin = await fixture.preview();
      await expect(readFile(join(fixture.siteRoot, "dist/diff/deleted/UkVBRE1FLm1k/index.html"))).rejects.toThrow();
    }
    await page.goto(`${origin!}/example/`);
    await expect
      .poll(async () => {
        await page.reload();
        return page.locator("main .starlight-diff-inline-added").allTextContents();
      })
      .toEqual(["After"]);
    await expect(page.locator("main .starlight-diff-inline-removed")).toHaveText("Before");
    const sidebar = page.locator("#starlight__sidebar");
    const added = sidebar.locator('a[data-starlight-diff="added"]').filter({ hasText: "New page" });
    const retired = sidebar.locator('a[data-starlight-diff="deleted"]').filter({ hasText: "Retired page" });
    await expect(added).toHaveCount(1);
    await expect(retired).toHaveCount(1);
    const excluded = sidebar.locator('a[data-starlight-diff="deleted"]').filter({ hasText: "Excluded viewer README" });
    console.log(`${mode} EXCLUDED DELETED LINKS:`, await excluded.count());
    await expect(excluded).toHaveCount(0);
    const archiveResponse = page.waitForResponse((response) => response.url().includes("/diff/deleted/"));
    await retired.click();
    expect((await archiveResponse).status()).toBe(200);
    await expect(page.locator("main h1")).toHaveText("Retired page");
    await expect(page.locator("main .sl-markdown-content")).toContainText("Archived external content.");
    await added.click();
    await expect(page).toHaveURL(/\/new\/$/);
    await expect(page.locator("main .starlight-diff-added")).toHaveText("New external content.");
    const excludedId = Buffer.from("README.md").toString("base64url");
    expect((await page.goto(`${origin!}/diff/deleted/${excludedId}/`))?.status()).toBe(404);
    await expect(page.locator("main")).not.toContainText("This is not a Starlight document.");
    console.log(`${mode} POSITIVE CHECKS: external body diff, added page, deleted page passed`);
  });
}
