import type {
  ExportedBinaryAsset,
  ExportedCollection,
  ExportedPage,
  ExportedPublishedPage,
} from "../types/export"

function base64ToUint8(b64: string): Uint8Array {
  const bin = atob(b64)
  const arr = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) {
    arr[i] = bin.charCodeAt(i)
  }
  return arr
}

async function fetchTextSmart(
  url: string,
  useBridge: boolean,
): Promise<string | null> {
  const attempt = async (): Promise<string | null> => {
    if (useBridge) {
      try {
        const resp = await fetch("/__local-export/fetch-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url, binary: false }),
        })
        if (resp.ok) {
          const data = (await resp.json()) as { ok?: boolean; text?: string }
          if (data.ok && typeof data.text === "string") return data.text
        }
      } catch {
        // Fallback to direct fetch
      }
    }

    try {
      const resp = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          Accept:
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
      })
      if (resp.ok) return await resp.text()
    } catch {
      return null
    }
    return null
  }

  let html = await attempt()
  if (html && /<div[^>]*id=["']main["'][^>]*>\s*<\/div>/i.test(html)) {
    await new Promise((r) => setTimeout(r, 450))
    const retried = await attempt()
    if (retried) html = retried
  }
  return html
}

async function fetchBinarySmart(
  url: string,
  useBridge: boolean,
): Promise<{ bytes: Uint8Array; mimeType: string } | null> {
  if (useBridge) {
    try {
      const resp = await fetch("/__local-export/fetch-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, binary: true }),
      })
      if (resp.ok) {
        const data = (await resp.json()) as {
          ok?: boolean
          base64?: string
          mimeType?: string
        }
        if (data.ok && data.base64) {
          return {
            bytes: base64ToUint8(data.base64),
            mimeType: data.mimeType || "application/octet-stream",
          }
        }
      }
    } catch {
      // Fallback
    }
  }

  try {
    const resp = await fetch(url)
    if (!resp.ok) return null
    const buf = await resp.arrayBuffer()
    return {
      bytes: new Uint8Array(buf),
      mimeType: resp.headers.get("content-type") || "application/octet-stream",
    }
  } catch {
    return null
  }
}

function extractBalancedDivById(html: string, id: string): string {
  const marker = new RegExp(`<div\\b[^>]*\\bid=["']${id}["'][^>]*>`, "i")
  const match = marker.exec(html)
  if (!match) return ""

  const start = match.index
  let depth = 0
  const tagRe = /<\/?div\b[^>]*>/gi
  tagRe.lastIndex = start

  let m: RegExpExecArray | null
  while ((m = tagRe.exec(html)) !== null) {
    const tag = m[0]
    if (tag.startsWith("</")) {
      depth -= 1
      if (depth <= 0) {
        return html.slice(start, m.index + tag.length)
      }
    } else if (!tag.endsWith("/>")) {
      depth += 1
    }
  }
  return html.slice(start)
}

function stripDivById(html: string, id: string): string {
  const block = extractBalancedDivById(html, id)
  return block ? html.replace(block, "") : html
}

function extractStyleBlocks(html: string): {
  fontCss: string
  pageCss: string
} {
  let fontCss = ""
  const pageChunks: string[] = []
  const re = /<style\b([^>]*)>([\s\S]*?)<\/style>/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(html)) !== null) {
    const attrs = m[1] || ""
    const content = m[2] || ""
    if (attrs.includes("data-framer-font-css")) {
      fontCss += content + "\n"
    } else if (
      attrs.includes("data-framer-breakpoint-css") ||
      attrs.includes("data-framer-css-ssr-minified") ||
      attrs.includes("data-framer-html-style")
    ) {
      pageChunks.push(content)
    }
  }
  return { fontCss, pageCss: pageChunks.join("\n") }
}

function normalizeInternalLinks(
  html: string,
  origin: string,
  routePath: string,
): string {
  const baseUrl = `${origin}${routePath.startsWith("/") ? routePath : `/${routePath}`}`
  return html.replace(/href=(["'])([^"']*)\1/gi, (full, quote: string, rawHref: string) => {
    const trimmed = rawHref.trim()
    if (
      !trimmed ||
      trimmed.startsWith("#") ||
      /^(mailto:|tel:|javascript:|sms:|data:|blob:|\/\/)/i.test(trimmed)
    ) {
      return full
    }

    // Already an absolute path on the site
    if (trimmed.startsWith("/")) {
      return `href=${quote}${trimmed}${quote}`
    }

    // Malformed email wrapped with https:// (e.g. https://user@domain.tld)
    if (/^https?:\/\/[^/\s]+@[^/\s]+\.[^/\s]+$/i.test(trimmed)) {
      return `href=${quote}mailto:${trimmed.replace(/^https?:\/\//i, "")}${quote}`
    }

    // Absolute URL pointing to the published Framer origin
    if (/^https?:\/\//i.test(trimmed)) {
      try {
        const parsed = new URL(trimmed)
        if (parsed.origin === origin) {
          return `href=${quote}${parsed.pathname}${parsed.search}${parsed.hash}${quote}`
        }
      } catch {
        // leave malformed external URLs untouched
      }
      return full
    }

    // Relative URL (./..., ../..., ., .., slug)
    try {
      const resolved = new URL(trimmed, baseUrl)
      if (resolved.origin === origin) {
        return `href=${quote}${resolved.pathname}${resolved.search}${resolved.hash}${quote}`
      }
    } catch {
      // leave untouched if invalid
    }
    return full
  })
}

function assetUrlToLocalPath(urlStr: string): string | null {
  try {
    const u = new URL(urlStr)
    if (!u.hostname.endsWith("framerusercontent.com")) return null
    if (
      !u.pathname.startsWith("/images/") &&
      !u.pathname.startsWith("/assets/")
    ) {
      return null
    }
    const baseName = u.pathname.split("/").filter(Boolean).pop()
    if (!baseName) return null
    const safeName = baseName.replace(/[^a-zA-Z0-9._-]/g, "-")
    return `/assets/published/${safeName}`
  } catch {
    return null
  }
}

export interface PublishedExtractionResult {
  publishedFontCss: string | null
  publishedPages: ExportedPublishedPage[]
  publishedAssets: ExportedBinaryAsset[]
}

export async function extractPublishedSitePages(params: {
  publishedUrl: string
  pages: ExportedPage[]
  collections: ExportedCollection[]
  downloadAssets: boolean
  useBridge: boolean
  warnings: string[]
  onProgress?: (detail: string, percent: number) => void
}): Promise<PublishedExtractionResult> {
  const baseUrl = params.publishedUrl.replace(/\/+$/, "")
  const origin = new URL(baseUrl).origin
  const collectionById = new Map(params.collections.map((c) => [c.id, c]))

  // Build list of concrete route paths to snapshot
  const routeTargets: Array<{ routePath: string; routeSlug: string }> = []
  const seenPaths = new Set<string>()

  for (const page of params.pages) {
    if (page.path === "/404") {
      if (!seenPaths.has("/404")) {
        seenPaths.add("/404")
        routeTargets.push({ routePath: "/404", routeSlug: "404" })
      }
      continue
    }

    if (page.collectionId) {
      const col = collectionById.get(page.collectionId)
      if (!col) continue
      for (const item of col.items) {
        const concretePath = page.path.includes(":")
          ? page.path.replace(/:[a-zA-Z0-9_]+/g, item.slug)
          : `${page.path.replace(/\/+$/, "")}/${item.slug}`
        if (!seenPaths.has(concretePath)) {
          seenPaths.add(concretePath)
          routeTargets.push({
            routePath: concretePath,
            routeSlug: concretePath.replace(/^\/+/, "") || "index",
          })
        }
      }
    } else {
      const clean = page.path || "/"
      if (!seenPaths.has(clean)) {
        seenPaths.add(clean)
        routeTargets.push({
          routePath: clean,
          routeSlug: page.routeSlug,
        })
      }
    }
  }

  let mergedFontCss = ""
  const rawPages: ExportedPublishedPage[] = []
  const localPathToUrl = new Map<string, string>()

  for (let i = 0; i < routeTargets.length; i++) {
    const target = routeTargets[i]
    params.onProgress?.(
      `Capturing Framer SSR page ${target.routePath} (${i + 1}/${routeTargets.length})…`,
      75 + Math.round(((i + 1) / Math.max(routeTargets.length, 1)) * 12),
    )

    const targetUrl =
      target.routePath === "/" ? `${baseUrl}/` : `${baseUrl}${target.routePath}`
    const html = await fetchTextSmart(targetUrl, params.useBridge)
    if (!html) {
      params.warnings.push(`Could not fetch published route ${target.routePath}`)
      continue
    }

    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
    const descMatch = html.match(
      /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i,
    )

    const { fontCss, pageCss } = extractStyleBlocks(html)
    if (!mergedFontCss && fontCss) {
      mergedFontCss = fontCss
    }

    let mainHtml = extractBalancedDivById(html, "main")
    if (!mainHtml || /^<div\b[^>]*>\s*<\/div>$/i.test(mainHtml.trim())) {
      params.warnings.push(
        `Published route ${target.routePath} returned empty SSR #main; falling back to Canvas/CMS view.`,
      )
      continue
    }

    mainHtml = stripDivById(mainHtml, "__framer-badge-container")
    mainHtml = mainHtml.replace(/<script\b[\s\S]*?<\/script>/gi, "")
    mainHtml = mainHtml.replace(/<noscript\b[\s\S]*?<\/noscript>/gi, "")
    mainHtml = normalizeInternalLinks(mainHtml, origin, target.routePath)

    const svgTemplatesHtml = extractBalancedDivById(html, "svg-templates")

    // Collect deduplicated framerusercontent asset URLs by local target path
    const assetMatches = [
      ...(pageCss.match(/https:\/\/framerusercontent\.com\/[^\s"')<>]+/g) ?? []),
      ...(mergedFontCss.match(/https:\/\/framerusercontent\.com\/[^\s"')<>]+/g) ?? []),
      ...(mainHtml.match(/https:\/\/framerusercontent\.com\/[^\s"')<>]+/g) ?? []),
      ...((svgTemplatesHtml || "").match(/https:\/\/framerusercontent\.com\/[^\s"')<>]+/g) ?? []),
    ]
    for (const rawUrl of assetMatches) {
      const cleanUrl = rawUrl.replace(/&amp;/gi, "&")
      const local = assetUrlToLocalPath(cleanUrl)
      if (!local) continue
      const existing = localPathToUrl.get(local)
      // Prefer full-resolution URL without scale-down-to when available
      if (!existing || (existing.includes("scale-down-to=") && !cleanUrl.includes("scale-down-to="))) {
        localPathToUrl.set(local, cleanUrl)
      }
    }

    rawPages.push({
      routePath: target.routePath,
      routeSlug: target.routeSlug,
      title: titleMatch ? titleMatch[1].trim() : null,
      description: descMatch ? descMatch[1].trim() : null,
      css: pageCss,
      bodyHtml: mainHtml,
      svgTemplatesHtml,
    })
  }

  // Download published assets locally if enabled
  const publishedAssets: ExportedBinaryAsset[] = []
  const downloadedLocalPaths = new Set<string>()

  if (params.downloadAssets && localPathToUrl.size > 0) {
    const entries = Array.from(localPathToUrl.entries())
    let done = 0
    let cursor = 0
    const concurrency = 6

    const workers = Array.from(
      { length: Math.min(concurrency, entries.length) },
      async () => {
        while (cursor < entries.length) {
          const [localPath, remoteUrl] = entries[cursor++]
          const bin = await fetchBinarySmart(remoteUrl, params.useBridge)
          done += 1
          params.onProgress?.(
            `Downloading published assets (${done}/${entries.length})…`,
            87 + Math.round((done / entries.length) * 10),
          )
          if (bin && bin.bytes.byteLength > 0) {
            downloadedLocalPaths.add(localPath)
            publishedAssets.push({
              id: localPath,
              kind: localPath.endsWith(".woff2") || localPath.endsWith(".woff") ? "file" : "image",
              sourceUrl: remoteUrl,
              localPath,
              mimeType: bin.mimeType,
              bytes: bin.bytes,
            })
          }
        }
      },
    )
    await Promise.all(workers)
  }

  // Rewrite every matching URL variant (including srcset ?scale-down-to=&amp;...) to local path
  const rewriteUrls = (input: string): string => {
    if (downloadedLocalPaths.size === 0) return input
    return input.replace(
      /https:\/\/framerusercontent\.com\/[^\s"')<>]+/g,
      (match) => {
        const local = assetUrlToLocalPath(match.replace(/&amp;/gi, "&"))
        return local && downloadedLocalPaths.has(local) ? local : match
      },
    )
  }

  const finalFontCss = mergedFontCss ? rewriteUrls(mergedFontCss) : null
  const finalPages = rawPages.map((p) => ({
    ...p,
    css: rewriteUrls(p.css),
    bodyHtml: rewriteUrls(p.bodyHtml),
    svgTemplatesHtml: rewriteUrls(p.svgTemplatesHtml),
  }))

  return {
    publishedFontCss: finalFontCss,
    publishedPages: finalPages,
    publishedAssets,
  }
}
