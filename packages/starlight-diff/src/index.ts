import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { StarlightPlugin } from "@astrojs/starlight/types";
import type { AstroConfig } from "astro";
import { prepareDiffs } from "./prepare-diffs.js";

const markdownModuleId = "virtual:starlight-diff/markdown-content";
const diffsModuleId = "virtual:starlight-diff/diffs";
const filesModuleId = "virtual:starlight-diff/file-changes";
const moduleIds = new Set([markdownModuleId, diffsModuleId, filesModuleId]);

export interface StarlightDiffConfig {
  baseBranch?: string;
  docsDir?: string;
  docsPattern?: string | string[];
}

export default function starlightDiff({ baseBranch, docsDir, docsPattern }: StarlightDiffConfig): StarlightPlugin {
  return {
    name: "starlight-diff",
    hooks: {
      "config:setup"({ config, updateConfig, addIntegration, addRouteMiddleware, astroConfig, logger }) {
        logger.info("Plugin loaded.");
        if (baseBranch === undefined) return;
        let finalConfig: AstroConfig;
        let result: Awaited<ReturnType<typeof prepareDiffs>> = {
          diffs: {},
          files: { added: [], deleted: [] },
        };
        let isDev = false;
        const locales = Object.keys(config.locales ?? {}).filter((locale) => locale !== "root");
        const wrapper = config.components?.MarkdownContent ?? "@astrojs/starlight/components/MarkdownContent.astro";
        const wrapperImport = wrapper.startsWith(".") ? resolve(fileURLToPath(astroConfig.root), wrapper) : wrapper;
        const sourceOptions = {
          ...(docsDir === undefined ? {} : { docsDir }),
          ...(docsPattern === undefined ? {} : { docsPattern }),
        };

        function loadModule(id: string) {
          if (id === `\0${markdownModuleId}`) return `export { default } from ${JSON.stringify(wrapperImport)};`;
          const files = id === `\0${filesModuleId}`;
          if (!files && id !== `\0${diffsModuleId}`) return;
          let header = "";
          if (files) {
            const urlSuffix =
              finalConfig.build.format === "file" ? ".html" : finalConfig.trailingSlash === "never" ? "" : "/";
            header = `export const urlSuffix = ${JSON.stringify(urlSuffix)};\n`;
          }
          if (!isDev) {
            if (!files) return `export default ${JSON.stringify(result.diffs)};`;
            return `${header}const files = ${JSON.stringify(result.files)};\nexport default async () => files;`;
          }
          const modulePath = fileURLToPath(new URL("./prepare-diffs.ts", import.meta.url));
          const branch = JSON.stringify(baseBranch);
          const options = JSON.stringify(sourceOptions);
          const getter = files
            ? `async () => (await prepareDiffs(project, ${branch}, { ...${options}, filesOnly: true, locales: ${JSON.stringify(locales)} })).files`
            : `async sourcePath => (await prepareDiffs(project, ${branch}, { ...${options}, sourcePath })).diffs[sourcePath]`;
          return `${header}import { prepareDiffs } from ${JSON.stringify(modulePath)};
const project = { root: new URL(${JSON.stringify(finalConfig.root.href)}), srcDir: new URL(${JSON.stringify(finalConfig.srcDir.href)}) };
export default ${getter};`;
        }

        addRouteMiddleware?.({
          entrypoint: fileURLToPath(new URL("./sidebar.ts", import.meta.url)),
        });

        addIntegration({
          name: "starlight-diff-config",
          hooks: {
            "astro:config:setup"({ command, injectRoute, updateConfig: updateAstroConfig }) {
              isDev = command === "dev";
              if (addRouteMiddleware)
                injectRoute({
                  pattern: "/[...locale]/diff/deleted/[id]",
                  entrypoint: new URL("./components/DeletedPage.astro", import.meta.url),
                  prerender: !isDev,
                });
              updateAstroConfig({
                vite: {
                  plugins: [
                    {
                      name: "starlight-diff-config",
                      resolveId(id) {
                        if (moduleIds.has(id)) return `\0${id}`;
                      },
                      load: loadModule,
                    },
                  ],
                },
              });
            },
            "astro:config:done"({ config }) {
              finalConfig = config;
            },
            async "astro:build:start"() {
              result = await prepareDiffs(finalConfig, baseBranch, { ...sourceOptions, locales });
            },
          },
        });

        updateConfig({
          customCss: [
            ...(config.customCss ?? []),
            fileURLToPath(new URL("./components/sidebar-diff.css", import.meta.url)),
          ],
          components: {
            ...config.components,
            MarkdownContent: fileURLToPath(new URL("./components/MarkdownContent.astro", import.meta.url)),
          },
        });
      },
    },
  };
}
