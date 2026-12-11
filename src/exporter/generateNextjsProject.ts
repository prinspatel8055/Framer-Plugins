import type {
  ExportedCollection,
  ExportedPage,
  ExportedProject,
  ExportedTextStyle,
} from "../types/export"
import {
  generateCmsDetailHelperTsx,
  generateCmsExplorerPages,
  generateContactApiRouteTs,
  generateFramerNodeRendererTsx,
  generateFramerOverridesCss,
  generateFramerPublishedPageTsx,
  generateLibCmsTs,
  generateLibTypesTs,
} from "./templates/nextjsTemplates"

export interface GeneratedProjectOptions {
  includeCmsExplorer: boolean
  includeCodeFiles: boolean
}

function sanitizeCssId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, "-")
}

function escapeHtmlAttr(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
}

function buildGoogleFontsUrl(project: ExportedProject): string | null {
  const families = new Map<string, Set<number>>()

  const addFont = (family: string | undefined, weight: number | null | undefined, url: string | null | undefined) => {
    if (!family || url) return // Skip custom fonts that already have a direct URL
    const clean = family.trim()
    if (
      !clean ||
      clean === "sans-serif" ||
      clean === "serif" ||
      clean === "monospace" ||
      clean === "system-ui"
    ) {
      return
    }
    if (!families.has(clean)) families.set(clean, new Set([400]))
    if (weight && weight >= 100 && weight <= 900) {
      families.get(clean)!.add(weight)
    }
  }

  for (const ts of project.tokens.textStyles) {
    addFont(ts.font.family, ts.font.weight, ts.font.url)
  }
  for (const f of project.tokens.fonts) {
    addFont(f.family, f.weight, f.url)
  }

  if (families.size === 0) return null

  const queryParts: string[] = []
  let count = 0
  for (const [family, weights] of families.entries()) {
    if (count >= 8) break // Keep Google Fonts URL bounded
    const sorted = Array.from(weights).sort((a, b) => a - b)
    const encoded = encodeURIComponent(family).replace(/%20/g, "+")
    queryParts.push(`family=${encoded}:wght@${sorted.join(";")}`)
    count++
  }

  return `https://fonts.googleapis.com/css2?${queryParts.join("&")}&display=swap`
}

function generateTokensCss(project: ExportedProject): string {
  const lines: string[] = [
    "/* Generated from Framer Color Styles, Text Styles & Fonts */",
    "",
  ]

  // Custom @font-face rules for fonts with URLs
  const seenFontUrls = new Set<string>()
  const allFonts = [
    ...project.tokens.fonts,
    ...project.tokens.textStyles.map((t) => t.font),
  ]
  for (const font of allFonts) {
    if (font.url && !seenFontUrls.has(font.url)) {
      seenFontUrls.add(font.url)
      lines.push("@font-face {")
      lines.push(`  font-family: "${font.family}";`)
      lines.push(`  src: url("${font.url}");`)
      if (font.weight) lines.push(`  font-weight: ${font.weight};`)
      if (font.style) lines.push(`  font-style: ${font.style};`)
      lines.push("  font-display: swap;")
      lines.push("}")
      lines.push("")
    }
  }

  // Light Color Variables
  lines.push(":root {")
  for (const color of project.tokens.colors) {
    lines.push(`  ${color.cssVar}: ${color.light};`)
  }
  lines.push("}")
  lines.push("")

  // Dark Color Variables
  const darkColors = project.tokens.colors.filter((c) => c.dark)
  if (darkColors.length > 0) {
    lines.push("@media (prefers-color-scheme: dark) {")
    lines.push("  :root {")
    for (const color of darkColors) {
      lines.push(`    ${color.cssVar}: ${color.dark};`)
    }
    lines.push("  }")
    lines.push("}")
    lines.push("")
    lines.push('[data-theme="dark"] {')
    for (const color of darkColors) {
      lines.push(`  ${color.cssVar}: ${color.dark};`)
    }
    lines.push("}")
    lines.push("")
  }

  // Text Styles
  const emitTextStyleProps = (ts: ExportedTextStyle) => {
    const props: string[] = [
      `  font-family: "${ts.font.family}", sans-serif;`,
      `  font-size: ${ts.fontSize};`,
      `  letter-spacing: ${ts.letterSpacing};`,
      `  line-height: ${ts.lineHeight};`,
      `  color: ${ts.color};`,
      `  text-transform: ${ts.transform};`,
      `  text-align: ${ts.alignment};`,
      `  text-decoration: ${ts.decoration};`,
    ]
    if (ts.font.weight) props.push(`  font-weight: ${ts.font.weight};`)
    if (ts.font.style) props.push(`  font-style: ${ts.font.style};`)
    if (ts.balance) props.push(`  text-wrap: balance;`)
    return props
  }

  for (const ts of project.tokens.textStyles) {
    lines.push(`.${ts.className} {`)
    lines.push(...emitTextStyleProps(ts))
    lines.push("}")
    for (const bp of ts.breakpoints) {
      lines.push(`@media (max-width: ${Math.max(bp.minWidth, 1)}px) {`)
      lines.push(`  .${ts.className} {`)
      lines.push(`    font-size: ${bp.fontSize};`)
      lines.push(`    letter-spacing: ${bp.letterSpacing};`)
      lines.push(`    line-height: ${bp.lineHeight};`)
      lines.push("  }")
      lines.push("}")
    }
    lines.push("")
  }

  return lines.join("\n")
}

function generateGlobalsCss(project: ExportedProject): string {
  const lines: string[] = [
    "@import \"../styles/tokens.css\";",
    "",
    "*, *::before, *::after {",
    "  box-sizing: border-box;",
    "}",
    "",
    "html, body {",
    "  margin: 0;",
    "  padding: 0;",
    "  min-height: 100%;",
    "  font-family: -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif;",
    "  -webkit-font-smoothing: antialiased;",
    "}",
    "",
    ".framer-page-shell {",
    "  width: 100%;",
    "  min-height: 100vh;",
    "}",
    "",
    ".framer-text-node p {",
    "  margin: 0;",
    "}",
    "",
    ".framer-svg-node svg {",
    "  width: 100%;",
    "  height: 100%;",
    "  display: block;",
    "}",
    "",
    ".framer-rich-text img {",
    "  max-width: 100%;",
    "  height: auto;",
    "  border-radius: 8px;",
    "}",
    "",
    ".framer-breakpoint {",
    "  display: none;",
    "}",
    "",
  ]

  // Responsive breakpoint rules per page
  for (const page of project.pages) {
    const flagged = page.breakpoints.filter((b) => b.root?.isBreakpoint)
    const rawBps = flagged.length > 0 ? flagged : page.breakpoints
    if (rawBps.length === 0) continue

    const seenWidths = new Set<number>()
    const bps = [...rawBps]
      .sort((a, b) => b.width - a.width)
      .filter((b) => {
        if (seenWidths.has(b.width)) return false
        seenWidths.add(b.width)
        return true
      })

    if (bps.length === 1) {
      const cls = `framer-bp-${sanitizeCssId(bps[0].id)}`
      lines.push(`.${cls} { display: block; }`)
      continue
    }

    for (let i = 0; i < bps.length; i++) {
      const bp = bps[i]
      const cls = `framer-bp-${sanitizeCssId(bp.id)}`
      if (i === 0) {
        lines.push(`@media (min-width: ${bp.width}px) {`)
        lines.push(`  .${cls} { display: block; }`)
        lines.push("}")
      } else if (i === bps.length - 1) {
        const upper = Math.max(1, bps[i - 1].width - 0.02)
        lines.push(`@media (max-width: ${upper.toFixed(2)}px) {`)
        lines.push(`  .${cls} { display: block; }`)
        lines.push("}")
      } else {
        const upper = Math.max(bp.width, bps[i - 1].width - 0.02)
        lines.push(
          `@media (min-width: ${bp.width}px) and (max-width: ${upper.toFixed(2)}px) {`,
        )
        lines.push(`  .${cls} { display: block; }`)
        lines.push("}")
      }
    }
  }

  return lines.join("\n")
}

function generatePackageJson(project: ExportedProject): string {
  const pkg = {
    name: project.projectInfo.slug || "framer-nextjs-export",
    version: "0.1.0",
    private: true,
    scripts: {
      dev: "next dev",
      build: "next build",
      start: "next start",
      typecheck: "tsc --noEmit",
    },
    dependencies: {
      next: "^15.2.0",
      react: "^19.0.0",
      "react-dom": "^19.0.0",
    },
    devDependencies: {
      "@types/node": "^22.0.0",
      "@types/react": "^19.0.0",
      "@types/react-dom": "^19.0.0",
      typescript: "^5.7.0",
    },
  }
  return JSON.stringify(pkg, null, 2) + "\n"
}

function generateNextConfigMjs(project: ExportedProject): string {
  const validRedirects = project.redirects
    .filter((r) => r.from && r.to)
    .map((r) => ({
      source: r.from.startsWith("/") ? r.from : `/${r.from}`,
      destination: r.to!.startsWith("/") || r.to!.startsWith("http") ? r.to! : `/${r.to!}`,
      permanent: true,
    }))

  return `/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  async redirects() {
    return ${JSON.stringify(validRedirects, null, 4)}
  },
}

export default nextConfig
`
}

function generateTsConfigJson(): string {
  return (
    JSON.stringify(
      {
        compilerOptions: {
          target: "ES2022",
          lib: ["dom", "dom.iterable", "esnext"],
          allowJs: true,
          skipLibCheck: true,
          strict: true,
          noEmit: true,
          esModuleInterop: true,
          module: "esnext",
          moduleResolution: "bundler",
          resolveJsonModule: true,
          isolatedModules: true,
          jsx: "preserve",
          incremental: true,
          plugins: [{ name: "next" }],
          paths: {
            "@/*": ["./src/*"],
          },
        },
        include: ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
        exclude: ["node_modules", "src/framer-code"],
      },
      null,
      2,
    ) + "\n"
  )
}

function renderedPageKey(routePath: string): string {
  return (
    routePath
      .replace(/^\/+|\/+$/g, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "_") || "index"
  )
}

function generateRootLayoutTsx(project: ExportedProject): string {
  const hasPublished = Boolean(
    project.publishedPages && project.publishedPages.length > 0,
  )
  const googleFontsUrl = hasPublished ? null : buildGoogleFontsUrl(project)
  const title = escapeHtmlAttr(project.projectInfo.name)

  return `import type { Metadata } from "next"
import "./globals.css"
${hasPublished && project.publishedFontCss ? `import "../styles/framer-fonts.css"\n` : ""}${hasPublished ? `import "../styles/framer-overrides.css"\n` : ""}
export const metadata: Metadata = {
  title: ${JSON.stringify(title)},
  description: ${JSON.stringify(`Exported from Framer (${project.projectInfo.name})`)},
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang=${JSON.stringify(project.locales.defaultLocale?.code ?? "en")} suppressHydrationWarning>
      <head>
        ${googleFontsUrl ? `<link rel="stylesheet" href=${JSON.stringify(googleFontsUrl)} />` : ""}
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  )
}
`
}

function framerPathToNextSegments(
  rawPath: string,
  hasCollection: boolean,
): { segments: string[]; paramNames: string[]; isNotFound: boolean } {
  const clean = rawPath.trim().replace(/^\/+|\/+$/g, "")
  if (clean === "404") {
    return { segments: [], paramNames: [], isNotFound: true }
  }

  const rawParts = clean ? clean.split("/").filter(Boolean) : []
  const paramNames: string[] = []
  const segments = rawParts.map((part) => {
    if (part.startsWith(":")) {
      const param = part.slice(1).replace(/[^a-zA-Z0-9_]/g, "") || "slug"
      paramNames.push(param)
      return `[${param}]`
    }
    return part.replace(/[^a-zA-Z0-9_-]/g, "-")
  })

  if (hasCollection && paramNames.length === 0) {
    paramNames.push("slug")
    segments.push("[slug]")
  }

  return { segments, paramNames, isNotFound: false }
}

function pageDataFileName(page: ExportedPage, index: number): string {
  const base =
    page.routeSlug.replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") ||
    "index"
  return `${base}_${index}.json`
}

function generateStaticPageTsx(
  dataFile: string,
  publishedRoutePath?: string,
  publishedCssFile?: string,
): string {
  if (publishedRoutePath && publishedCssFile) {
    return `import ${JSON.stringify(`@/styles/pages/${publishedCssFile}`)}
import { FramerPublishedPage } from "@/components/FramerPublishedPage"
import { FramerPageRenderer } from "@/components/FramerNodeRenderer"
import { getPageData, getRenderedPageData } from "@/lib/cms"

export default function ExportedPage() {
  const rendered = getRenderedPageData(${JSON.stringify(publishedRoutePath)})
  if (rendered) {
    return <FramerPublishedPage page={rendered} />
  }
  const page = getPageData(${JSON.stringify(dataFile)})
  if (!page) {
    return <main style={{ padding: 48 }}>Missing page data: {${JSON.stringify(dataFile)}}</main>
  }
  return <FramerPageRenderer page={page} />
}
`
  }

  return `import { FramerPageRenderer } from "@/components/FramerNodeRenderer"
import { getPageData } from "@/lib/cms"

export default function ExportedPage() {
  const page = getPageData(${JSON.stringify(dataFile)})
  if (!page) {
    return <main style={{ padding: 48 }}>Missing page data: {${JSON.stringify(dataFile)}}</main>
  }
  return <FramerPageRenderer page={page} />
}
`
}

function generateCmsDetailPageTsx(
  dataFile: string,
  collection: ExportedCollection,
  paramNames: string[],
  pagePathPattern: string,
  sharedPublishedCssFile?: string,
): string {
  const slugParam = paramNames[paramNames.length - 1] ?? "slug"
  const paramsType = `{ ${paramNames.map((p) => `${p}: string`).join("; ")} }`
  const hasPublishedCss = Boolean(sharedPublishedCssFile)

  return `${hasPublishedCss ? `import ${JSON.stringify(`@/styles/pages/${sharedPublishedCssFile}`)}\n` : ""}import { notFound } from "next/navigation"
import { FramerPublishedPage } from "@/components/FramerPublishedPage"
import { FramerPageRenderer } from "@/components/FramerNodeRenderer"
import { CmsItemDataBanner } from "@/components/CmsDetailFallback"
import {
  getCollection,
  getCollectionItem,
  getCollectionItems,
  getPageData,
  getRenderedPageData,
  resolveCollectionItemReferences,
} from "@/lib/cms"

export function generateStaticParams() {
  const items = getCollectionItems(${JSON.stringify(collection.slug)})
  return items.map((item) => ({
    ${paramNames
      .map((p) => (p === slugParam ? `${p}: item.slug` : `${p}: "item"`))
      .join(",\n    ")}
  }))
}

export default async function CmsDetailPage({
  params,
}: {
  params: Promise<${paramsType}>
}) {
  const resolvedParams = await params
  const slug = resolvedParams[${JSON.stringify(slugParam)}]
  const collection = getCollection(${JSON.stringify(collection.slug)})
  if (!collection) notFound()

  const item = getCollectionItem(collection.slug, slug)
  if (!item) notFound()

  const routePattern = ${JSON.stringify(pagePathPattern)}
  const concretePath = routePattern.includes(":")
    ? routePattern.replace(/:[a-zA-Z0-9_]+/g, item.slug)
    : \`\${routePattern.replace(/\\/+$/, "")}/\${item.slug}\`
  const rendered = getRenderedPageData(concretePath)
  if (rendered) {
    return <FramerPublishedPage page={rendered} />
  }

  const page = getPageData(${JSON.stringify(dataFile)})
  const resolvedFields = resolveCollectionItemReferences(collection, item)

  return (
    <>
      {page && <FramerPageRenderer page={page} cmsItem={item} />}
      <CmsItemDataBanner
        collection={collection}
        item={item}
        resolvedFields={resolvedFields}
      />
    </>
  )
}
`
}

function generateFallbackHomePageTsx(
  project: ExportedProject,
  includeCmsExplorer: boolean,
): string {
  const staticLinks = project.pages
    .filter((p) => !p.collectionId && p.path !== "/404")
    .map((p) => p.path)

  return `import Link from "next/link"
import { getCollectionsManifest } from "@/lib/cms"

export default function HomePage() {
  const collections = getCollectionsManifest()
  const pages: string[] = ${JSON.stringify(staticLinks)}

  return (
    <main style={{ maxWidth: 880, margin: "0 auto", padding: "56px 24px" }}>
      <h1 style={{ fontSize: 32, fontWeight: 700 }}>${escapeHtmlAttr(project.projectInfo.name)}</h1>
      <p style={{ opacity: 0.75, marginTop: 8 }}>
        Exported from Framer to Next.js App Router with JSON CMS storage.
      </p>

      {pages.length > 0 && (
        <section style={{ marginTop: 32 }}>
          <h2 style={{ fontSize: 18, fontWeight: 600 }}>Pages</h2>
          <ul style={{ marginTop: 12, lineHeight: 1.8 }}>
            {pages.map((p) => (
              <li key={p}>
                <Link href={p}>{p}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section style={{ marginTop: 32 }}>
        <h2 style={{ fontSize: 18, fontWeight: 600 }}>CMS Collections (JSON)</h2>
        {collections.length === 0 ? (
          <p style={{ opacity: 0.65 }}>No CMS collections exported.</p>
        ) : (
          <ul style={{ marginTop: 12, lineHeight: 1.8 }}>
            {collections.map((c) => (
              <li key={c.id}>
                ${
                  includeCmsExplorer
                    ? `<Link href={\`/cms/\${c.slug}\`}>{c.name} ({c.itemCount} items)</Link>`
                    : `{c.name} ({c.itemCount} items) — <code>{c.file}</code>`
                }
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
`
}

function generateReadmeMd(project: ExportedProject): string {
  return `# ${project.projectInfo.name} (Next.js Export)

Exported from Framer on ${project.projectInfo.exportedAt} using **Framer Next.js Exporter**.

## Quick Start

\`\`\`bash
npm install
npm run dev
\`\`\`

Then open [http://localhost:3000](http://localhost:3000).

To build for production:

\`\`\`bash
npm run build
npm run start
\`\`\`

## Project Structure

- \`data/cms/*.json\` — Every Framer CMS collection exported as standalone JSON files. Edit these files directly and Next.js picks up the updates.
- \`data/cms/collections.json\` — Manifest of all CMS collections and field schemas.
- \`data/pages/*.json\` — Serialized Framer page & breakpoint node trees.
- \`data/site.json\` — Project metadata, locales, redirects, and design tokens.
- \`src/lib/cms.ts\` — Typed JSON helpers (\`getCollection\`, \`getCollectionItems\`, \`getCollectionItem\`, \`resolveCollectionItemReferences\`).
- \`src/app/cms/\` — Built-in CMS Explorer UI to inspect all exported JSON collections.
- \`src/app/api/cms/[collection]/route.ts\` — JSON REST endpoint returning any collection.
- \`src/styles/tokens.css\` — Framer Color Styles (light & dark CSS variables) and Text Styles.
- \`public/assets/\` — Locally downloaded images and files from Framer.
- \`src/framer-code/\` — Exported Framer custom code components and overrides (for reference/migration).
`
}

export function generateNextjsProject(
  project: ExportedProject,
  options: GeneratedProjectOptions = {
    includeCmsExplorer: true,
    includeCodeFiles: true,
  },
): Map<string, string | Uint8Array> {
  const files = new Map<string, string | Uint8Array>()

  // 1. Core project configuration
  files.set("package.json", generatePackageJson(project))
  files.set("next.config.mjs", generateNextConfigMjs(project))
  files.set("tsconfig.json", generateTsConfigJson())
  files.set(
    ".gitignore",
    "node_modules\n.next\nout\n.env*.local\nnext-env.d.ts\n",
  )
  files.set("README.md", generateReadmeMd(project))

  // 2. Site metadata & CMS JSON files
  files.set(
    "data/site.json",
    JSON.stringify(
      {
        projectInfo: project.projectInfo,
        locales: project.locales,
        redirects: project.redirects,
        tokens: project.tokens,
        pages: project.pages.map((p) => ({
          id: p.id,
          path: p.path,
          collectionId: p.collectionId,
          collectionSlug: p.collectionSlug,
          draft: p.draft,
        })),
        warnings: project.warnings,
      },
      null,
      2,
    ) + "\n",
  )

  const collectionManifest = project.cms.collections.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    itemCount: c.items.length,
    file: `data/cms/${c.slug}.json`,
    fields: c.fields,
  }))

  files.set(
    "data/cms/collections.json",
    JSON.stringify({ collections: collectionManifest }, null, 2) + "\n",
  )

  for (const col of project.cms.collections) {
    files.set(
      `data/cms/${col.slug}.json`,
      JSON.stringify(col, null, 2) + "\n",
    )
  }

  // 3. Binary assets in public/
  for (const asset of project.assets) {
    const rel = asset.localPath.replace(/^\/+/, "")
    files.set(`public/${rel}`, asset.bytes)
  }

  // 4. Styles & Runtime library
  files.set("src/styles/tokens.css", generateTokensCss(project))
  files.set("src/app/globals.css", generateGlobalsCss(project))
  files.set("src/app/layout.tsx", generateRootLayoutTsx(project))
  files.set("src/lib/types.ts", generateLibTypesTs())
  files.set("src/lib/cms.ts", generateLibCmsTs())
  files.set(
    "src/components/FramerNodeRenderer.tsx",
    generateFramerNodeRendererTsx(),
  )
  files.set(
    "src/components/FramerPublishedPage.tsx",
    generateFramerPublishedPageTsx(),
  )
  files.set("src/components/CmsDetailFallback.tsx", generateCmsDetailHelperTsx())

  // 4b. Published Framer SSR snapshots (styles + clean HTML)
  const publishedByPath = new Map<string, string>()
  const pageCountersByPath = new Map<
    string,
    Array<{ start: number; end: number; suffix: string }>
  >()
  for (const page of project.pages) {
    const primaryBp =
      page.breakpoints.find((b) => b.isPrimary) ?? page.breakpoints[0]
    if (!primaryBp) continue
    const list: Array<{ start: number; end: number; suffix: string }> = []
    const walkCounters = (node: ExportedPage["breakpoints"][number]["root"] | ExportedPage["breakpoints"][number]["root"]["children"][number]) => {
      if (!node.visible) return
      if (
        node.type === "ComponentInstanceNode" &&
        (node.componentName || node.name || "").toLowerCase() === "counter"
      ) {
        const end = Number(node.controls?.end ?? node.controls?.start ?? 0)
        const start = Number(node.controls?.start ?? 0)
        const suffix =
          typeof node.controls?.suffixText === "string"
            ? node.controls.suffixText
            : ""
        if (Number.isFinite(end)) {
          list.push({ start, end, suffix })
        }
      }
      if ("children" in node && Array.isArray(node.children)) {
        node.children.forEach(walkCounters)
      }
      if ("resolvedVariant" in node && node.resolvedVariant) {
        walkCounters(node.resolvedVariant)
      }
    }
    walkCounters(primaryBp.root)
    if (list.length > 0) {
      pageCountersByPath.set(page.path || "/", list)
    }
  }

  if (project.publishedFontCss) {
    files.set("src/styles/framer-fonts.css", project.publishedFontCss)
  }
  if (project.publishedPages && project.publishedPages.length > 0) {
    files.set("src/styles/framer-overrides.css", generateFramerOverridesCss())
    for (const pub of project.publishedPages) {
      const key = renderedPageKey(pub.routePath)
      const cssFile = `${key}.css`
      files.set(`src/styles/pages/${cssFile}`, pub.css)
      files.set(
        `data/rendered/${key}.json`,
        JSON.stringify(
          {
            routePath: pub.routePath,
            routeSlug: pub.routeSlug,
            title: pub.title,
            description: pub.description,
            bodyHtml: pub.bodyHtml,
            svgTemplatesHtml: pub.svgTemplatesHtml,
            counters: pageCountersByPath.get(pub.routePath) ?? [],
          },
          null,
          2,
        ) + "\n",
      )
      publishedByPath.set(pub.routePath, cssFile)
    }
  }

  // 5. Page data JSON & App Router routes
  const collectionById = new Map(project.cms.collections.map((c) => [c.id, c]))
  const writtenRoutes = new Set<string>()

  project.pages.forEach((page, idx) => {
    const dataFile = pageDataFileName(page, idx)
    files.set(`data/pages/${dataFile}`, JSON.stringify(page, null, 2) + "\n")

    const matchedCollection = page.collectionId
      ? collectionById.get(page.collectionId) ?? null
      : null

    const { segments, paramNames, isNotFound } = framerPathToNextSegments(
      page.path,
      Boolean(matchedCollection),
    )

    if (isNotFound) {
      const cssFile = publishedByPath.get("/404")
      files.set(
        "src/app/not-found.tsx",
        generateStaticPageTsx(dataFile, cssFile ? "/404" : undefined, cssFile),
      )
      return
    }

    const appFilePath =
      segments.length === 0
        ? "src/app/page.tsx"
        : `src/app/${segments.join("/")}/page.tsx`

    if (writtenRoutes.has(appFilePath)) {
      return
    }
    writtenRoutes.add(appFilePath)

    if (matchedCollection) {
      const firstItem = matchedCollection.items[0]
      let sharedCssFile: string | undefined
      if (firstItem) {
        const samplePath = page.path.includes(":")
          ? page.path.replace(/:[a-zA-Z0-9_]+/g, firstItem.slug)
          : `${page.path.replace(/\/+$/, "")}/${firstItem.slug}`
        sharedCssFile = publishedByPath.get(samplePath)
      }
      files.set(
        appFilePath,
        generateCmsDetailPageTsx(
          dataFile,
          matchedCollection,
          paramNames,
          page.path,
          sharedCssFile,
        ),
      )
    } else {
      const cssFile = publishedByPath.get(page.path || "/")
      files.set(
        appFilePath,
        generateStaticPageTsx(
          dataFile,
          cssFile ? page.path || "/" : undefined,
          cssFile,
        ),
      )
    }
  })

  if (!writtenRoutes.has("src/app/page.tsx")) {
    files.set(
      "src/app/page.tsx",
      generateFallbackHomePageTsx(project, options.includeCmsExplorer),
    )
  }

  // 6. CMS JSON Explorer & API routes (+ /api/contact + siteRoutes.json)
  const routeList = new Set<string>(publishedByPath.keys())
  for (const p of project.pages) {
    if (!p.collectionId && p.path) routeList.add(p.path)
  }
  if (options.includeCmsExplorer) {
    routeList.add("/cms")
  }
  files.set(
    "src/lib/siteRoutes.json",
    JSON.stringify(Array.from(routeList).sort(), null, 2) + "\n",
  )
  files.set("src/app/api/contact/route.ts", generateContactApiRouteTs())

  if (options.includeCmsExplorer) {
    const explorerFiles = generateCmsExplorerPages()
    for (const [path, content] of Object.entries(explorerFiles)) {
      if (!files.has(path)) {
        files.set(path, content)
      }
    }
  }

  // 7. Exported Framer CodeFiles
  if (options.includeCodeFiles && project.codeFiles.length > 0) {
    files.set(
      "src/framer-code/README.md",
      `# Exported Framer Code Files\n\nThese files were exported directly from your Framer project's Code tab.\nFramer-specific runtime imports (\`framer\`, \`framer-motion\`) may need adaptation if mounted directly inside Next.js.\n`,
    )
    for (const cf of project.codeFiles) {
      const safePath = cf.path.replace(/^\/+/, "").replace(/\.\./g, "")
      files.set(`src/framer-code/${safePath}`, cf.content)
    }
  }

  return files
}
