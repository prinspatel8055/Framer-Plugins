import {
  framer,
  isColorStyle,
  isComponentInstanceNode,
  isComponentNode,
  isFileAsset,
  isFrameNode,
  isImageAsset,
  isSVGNode,
  isTextNode,
  isVectorSetItemNode,
  isWebPageNode,
  type AnyNode,
  type Collection,
  type ColorStyle,
  type ComponentInstanceNode,
  type ComponentNode,
  type Font,
  type FrameNode,
  type ImageAsset,
  type TextNode,
  type TextStyle,
  type WebPageNode,
} from "@framer/plugin"

interface FramerFileAssetLike {
  id: string
  url: string
  extension: string | null
}
import type {
  ExportedAssetRef,
  ExportedBaseNode,
  ExportedBinaryAsset,
  ExportedBreakpoint,
  ExportedCmsItem,
  ExportedCodeFile,
  ExportedCollection,
  ExportedColorStyle,
  ExportedComponentInstanceNode,
  ExportedComponentMaster,
  ExportedCustomCode,
  ExportedFallbackNode,
  ExportedFieldSchema,
  ExportedFont,
  ExportedFrameNode,
  ExportedLocale,
  ExportedNode,
  ExportedPage,
  ExportedProject,
  ExportedPublishedPage,
  ExportedRedirect,
  ExportedSVGNode,
  ExportedTextNode,
  ExportedTextStyle,
  ExtractOptions,
} from "../types/export"
import { extractPublishedSitePages } from "./extractPublishedSite"

export function slugify(input: string, fallback = "item"): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return cleaned || fallback
}

function toCamelKey(input: string, fallback = "field"): string {
  const parts = input
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return fallback
  return parts
    .map((part, idx) =>
      idx === 0
        ? part.toLowerCase()
        : part.charAt(0).toUpperCase() + part.slice(1).toLowerCase(),
    )
    .join("")
}

function sanitizeIdForCss(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, "-")
}

function mimeToExt(mime: string | undefined): string {
  if (!mime) return "bin"
  const lower = mime.toLowerCase().split(";")[0].trim()
  const map: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/webp": "webp",
    "image/avif": "avif",
    "image/gif": "gif",
    "image/svg+xml": "svg",
    "application/pdf": "pdf",
    "application/json": "json",
    "text/plain": "txt",
    "text/markdown": "md",
    "video/mp4": "mp4",
    "video/webm": "webm",
    "font/woff2": "woff2",
    "font/woff": "woff",
  }
  if (map[lower]) return map[lower]
  const slash = lower.indexOf("/")
  return slash >= 0 ? lower.slice(slash + 1).replace(/[^a-z0-9]/g, "") || "bin" : "bin"
}

function inferExtFromUrl(url: string): string | null {
  try {
    const pathname = new URL(url).pathname
    const match = pathname.match(/\.([a-zA-Z0-9]{2,6})$/)
    return match ? match[1].toLowerCase() : null
  } catch {
    return null
  }
}

class AssetRegistry {
  private refsByKey = new Map<string, ExportedAssetRef>()
  private pendingImages = new Map<string, ImageAsset>()
  private pendingFiles = new Map<string, FramerFileAssetLike>()

  registerImage(asset: ImageAsset): ExportedAssetRef {
    const key = `img:${asset.id}:${asset.url}`
    const existing = this.refsByKey.get(key)
    if (existing) return existing

    const ext = inferExtFromUrl(asset.url) ?? "png"
    const safeId = sanitizeIdForCss(asset.id || `${this.refsByKey.size + 1}`)
    const localPath = `/assets/images/${safeId}.${ext}`
    const ref: ExportedAssetRef = {
      id: asset.id,
      kind: "image",
      sourceUrl: asset.url,
      localPath,
      altText: asset.altText,
      extension: ext,
    }
    this.refsByKey.set(key, ref)
    this.pendingImages.set(key, asset)
    return ref
  }

  registerFile(asset: FramerFileAssetLike): ExportedAssetRef {
    const key = `file:${asset.id}:${asset.url}`
    const existing = this.refsByKey.get(key)
    if (existing) return existing

    const ext = asset.extension || inferExtFromUrl(asset.url) || "bin"
    const safeId = sanitizeIdForCss(asset.id || `${this.refsByKey.size + 1}`)
    const localPath = `/assets/files/${safeId}.${ext}`
    const ref: ExportedAssetRef = {
      id: asset.id,
      kind: "file",
      sourceUrl: asset.url,
      localPath,
      extension: ext,
    }
    this.refsByKey.set(key, ref)
    this.pendingFiles.set(key, asset)
    return ref
  }

  async downloadAll(
    enabled: boolean,
    warnings: string[],
    onProgress?: (done: number, total: number) => void,
  ): Promise<ExportedBinaryAsset[]> {
    if (!enabled) {
      for (const ref of this.refsByKey.values()) {
        ref.localPath = null
      }
      return []
    }

    const entries = [
      ...Array.from(this.pendingImages.entries()).map(([key, asset]) => ({
        key,
        kind: "image" as const,
        imageAsset: asset,
        fileAsset: null as FramerFileAssetLike | null,
      })),
      ...Array.from(this.pendingFiles.entries()).map(([key, asset]) => ({
        key,
        kind: "file" as const,
        imageAsset: null as ImageAsset | null,
        fileAsset: asset,
      })),
    ]

    const total = entries.length
    if (total === 0) return []

    const results: ExportedBinaryAsset[] = []
    let completed = 0
    const concurrency = 4

    const runOne = async (entry: (typeof entries)[number]) => {
      const ref = this.refsByKey.get(entry.key)!
      try {
        let bytes: Uint8Array | null = null
        let mimeType = "application/octet-stream"

        if (entry.imageAsset) {
          try {
            const data = await entry.imageAsset.getData()
            bytes = data.bytes
            mimeType = data.mimeType || mimeType
          } catch {
            // Fallback to direct fetch if ImageAsset.getData() fails
          }
        }

        if (!bytes && ref.sourceUrl) {
          const controller = new AbortController()
          const timer = setTimeout(() => controller.abort(), 12000)
          try {
            const resp = await fetch(ref.sourceUrl, { signal: controller.signal })
            if (resp.ok) {
              const buf = await resp.arrayBuffer()
              bytes = new Uint8Array(buf)
              mimeType = resp.headers.get("content-type") || mimeType
            }
          } finally {
            clearTimeout(timer)
          }
        }

        if (bytes && bytes.byteLength > 0) {
          const ext = mimeToExt(mimeType)
          const safeId = sanitizeIdForCss(ref.id || `${results.length + 1}`)
          const finalExt =
            ref.extension && ref.extension !== "bin" ? ref.extension : ext
          const localPath =
            ref.kind === "image"
              ? `/assets/images/${safeId}.${finalExt}`
              : `/assets/files/${safeId}.${finalExt}`
          ref.localPath = localPath
          ref.mimeType = mimeType
          results.push({
            id: ref.id,
            kind: ref.kind,
            sourceUrl: ref.sourceUrl,
            localPath,
            mimeType,
            bytes,
          })
        } else {
          ref.localPath = null
          warnings.push(
            `Asset ${ref.id} could not be downloaded locally; kept remote URL (${ref.sourceUrl}).`,
          )
        }
      } catch (err) {
        ref.localPath = null
        const msg = err instanceof Error ? err.message : String(err)
        warnings.push(`Asset ${ref.id} fallback to remote URL: ${msg}`)
      } finally {
        completed += 1
        onProgress?.(completed, total)
      }
    }

    let cursor = 0
    const workers = Array.from({ length: Math.min(concurrency, total) }, async () => {
      while (cursor < entries.length) {
        const idx = cursor++
        await runOne(entries[idx])
      }
    })
    await Promise.all(workers)
    return results
  }
}

function serializeColor(value: ColorStyle | string | null | undefined): {
  color: string | null
  styleId: string | null
} {
  if (!value) return { color: null, styleId: null }
  if (typeof value === "string") return { color: value, styleId: null }
  if (isColorStyle(value)) {
    return {
      color: `var(--framer-color-${sanitizeIdForCss(value.id)}, ${value.light})`,
      styleId: value.id,
    }
  }
  return { color: null, styleId: null }
}

function serializeFont(font: Font | null | undefined): ExportedFont | null {
  if (!font) return null
  return {
    selector: font.selector,
    family: font.family,
    weight: font.weight,
    style: font.style,
    url: font.url,
  }
}

function serializeColorStyle(style: ColorStyle): ExportedColorStyle {
  return {
    id: style.id,
    name: style.name,
    path: style.path,
    cssVar: `--framer-color-${sanitizeIdForCss(style.id)}`,
    light: style.light,
    dark: style.dark,
  }
}

function serializeTextStyle(style: TextStyle): ExportedTextStyle {
  const colorInfo = serializeColor(style.color)
  const decColorInfo = serializeColor(style.decorationColor)
  return {
    id: style.id,
    name: style.name,
    path: style.path,
    className: `framer-text-${sanitizeIdForCss(style.id)}`,
    tag: style.tag,
    color: colorInfo.color ?? "inherit",
    colorStyleId: colorInfo.styleId,
    font: {
      selector: style.font.selector,
      family: style.font.family,
      weight: style.font.weight,
      style: style.font.style,
      url: style.font.url,
    },
    transform: style.transform,
    alignment: style.alignment,
    decoration: style.decoration,
    decorationColor: decColorInfo.color ?? "currentColor",
    decorationStyle: style.decorationStyle,
    balance: style.balance,
    fontSize: style.fontSize,
    letterSpacing: style.letterSpacing,
    lineHeight: style.lineHeight,
    paragraphSpacing: style.paragraphSpacing,
    minWidth: style.minWidth,
    breakpoints: style.breakpoints.map((bp) => ({
      minWidth: bp.minWidth,
      fontSize: bp.fontSize,
      letterSpacing: bp.letterSpacing,
      lineHeight: bp.lineHeight,
      paragraphSpacing: bp.paragraphSpacing,
    })),
  }
}

async function extractBaseProps(node: AnyNode): Promise<ExportedBaseNode> {
  let rect = null
  try {
    rect = await node.getRect()
  } catch {
    rect = null
  }
  const anyNode = node as unknown as Record<string, unknown>
  return {
    id: node.id,
    type: "UnknownNode",
    name: typeof anyNode.name === "string" ? anyNode.name : null,
    visible: typeof anyNode.visible === "boolean" ? anyNode.visible : true,
    opacity: typeof anyNode.opacity === "number" ? anyNode.opacity : 1,
    rotation: typeof anyNode.rotation === "number" ? anyNode.rotation : 0,
    position:
      anyNode.position === "absolute" ||
      anyNode.position === "fixed" ||
      anyNode.position === "sticky" ||
      anyNode.position === "relative"
        ? anyNode.position
        : "relative",
    top: typeof anyNode.top === "string" ? anyNode.top : null,
    right: typeof anyNode.right === "string" ? anyNode.right : null,
    bottom: typeof anyNode.bottom === "string" ? anyNode.bottom : null,
    left: typeof anyNode.left === "string" ? anyNode.left : null,
    centerX: typeof anyNode.centerX === "string" ? anyNode.centerX : null,
    centerY: typeof anyNode.centerY === "string" ? anyNode.centerY : null,
    width: typeof anyNode.width === "string" ? anyNode.width : null,
    height: typeof anyNode.height === "string" ? anyNode.height : null,
    minWidth: typeof anyNode.minWidth === "string" ? anyNode.minWidth : null,
    maxWidth: typeof anyNode.maxWidth === "string" ? anyNode.maxWidth : null,
    minHeight: typeof anyNode.minHeight === "string" ? anyNode.minHeight : null,
    maxHeight: typeof anyNode.maxHeight === "string" ? anyNode.maxHeight : null,
    aspectRatio:
      typeof anyNode.aspectRatio === "number" ? anyNode.aspectRatio : null,
    zIndex: typeof anyNode.zIndex === "number" ? anyNode.zIndex : null,
    rect,
    link: typeof anyNode.link === "string" ? anyNode.link : null,
    linkOpenInNewTab:
      typeof anyNode.linkOpenInNewTab === "boolean"
        ? anyNode.linkOpenInNewTab
        : null,
    linkRelValues: Array.isArray(anyNode.linkRelValues)
      ? (anyNode.linkRelValues as string[])
      : null,
    gridItemFillCellWidth:
      typeof anyNode.gridItemFillCellWidth === "boolean"
        ? anyNode.gridItemFillCellWidth
        : null,
    gridItemFillCellHeight:
      typeof anyNode.gridItemFillCellHeight === "boolean"
        ? anyNode.gridItemFillCellHeight
        : null,
    gridItemHorizontalAlignment:
      typeof anyNode.gridItemHorizontalAlignment === "string"
        ? anyNode.gridItemHorizontalAlignment
        : null,
    gridItemVerticalAlignment:
      typeof anyNode.gridItemVerticalAlignment === "string"
        ? anyNode.gridItemVerticalAlignment
        : null,
    gridItemColumnSpan:
      typeof anyNode.gridItemColumnSpan === "number" ||
      anyNode.gridItemColumnSpan === "all"
        ? anyNode.gridItemColumnSpan
        : null,
    gridItemRowSpan:
      typeof anyNode.gridItemRowSpan === "number"
        ? anyNode.gridItemRowSpan
        : null,
  }
}

async function extractNodeTree(
  node: AnyNode,
  assets: AssetRegistry,
  componentMap: Map<string, ExportedComponentMaster>,
  usedFonts: Map<string, ExportedFont>,
  depth = 0,
  parentLayout: "stack" | "grid" | null = null,
  inComponent = false,
): Promise<ExportedNode> {
  const base = await extractBaseProps(node)
  if (inComponent && (parentLayout === "stack" || parentLayout === "grid")) {
    base.position = "relative"
    base.top = null
    base.right = null
    base.bottom = null
    base.left = null
    base.centerX = null
    base.centerY = null
  }

  if (isFrameNode(node)) {
    return extractFrameNode(
      node,
      base,
      assets,
      componentMap,
      usedFonts,
      depth,
      inComponent,
    )
  }

  if (isTextNode(node)) {
    return extractTextNode(node, base, usedFonts, inComponent)
  }

  if (isSVGNode(node)) {
    const svgNode: ExportedSVGNode = {
      ...base,
      type: "SVGNode",
      svg: node.svg,
    }
    return svgNode
  }

  if (isVectorSetItemNode(node)) {
    let svg = ""
    try {
      svg = (await node.getSVG()) ?? ""
    } catch {
      svg = ""
    }
    const vecNode: ExportedSVGNode = {
      ...base,
      type: "VectorSetItemNode",
      svg,
    }
    return vecNode
  }

  if (isComponentInstanceNode(node)) {
    return extractComponentInstanceNode(node, base, assets, componentMap)
  }

  let children: ExportedNode[] = []
  if (depth < 40) {
    try {
      const rawChildren = await node.getChildren()
      children = await Promise.all(
        rawChildren.map((child) =>
          extractNodeTree(
            child,
            assets,
            componentMap,
            usedFonts,
            depth + 1,
            null,
            inComponent,
          ),
        ),
      )
    } catch {
      children = []
    }
  }

  const fallback: ExportedFallbackNode = {
    ...base,
    type:
      node.constructor?.name?.includes("Shape") ||
      node.constructor?.name?.includes("Path") ||
      node.constructor?.name?.includes("Boolean")
        ? "ShapeNode"
        : "UnknownNode",
    rawType: node.constructor?.name ?? "UnknownNode",
    children,
  }
  return fallback
}

async function extractFrameNode(
  node: FrameNode,
  base: ExportedBaseNode,
  assets: AssetRegistry,
  componentMap: Map<string, ExportedComponentMaster>,
  usedFonts: Map<string, ExportedFont>,
  depth: number,
  inComponent = false,
): Promise<ExportedFrameNode> {
  const bgColor = serializeColor(node.backgroundColor)
  let gradientCss: string | null = null
  const bgGradient = node.backgroundGradient as { toCSS?: () => string } | null
  if (bgGradient && typeof bgGradient.toCSS === "function") {
    try {
      gradientCss = bgGradient.toCSS()
    } catch {
      gradientCss = null
    }
  }

  let bgImage: ExportedAssetRef | null = null
  if (node.backgroundImage && isImageAsset(node.backgroundImage)) {
    bgImage = assets.registerImage(node.backgroundImage)
  }

  let border = null
  if (node.border) {
    const borderColor = serializeColor(node.border.color)
    border = {
      width: node.border.width,
      color: borderColor.color ?? "transparent",
      colorStyleId: borderColor.styleId,
      style: node.border.style,
    }
  }

  let children: ExportedNode[] = []
  if (depth < 40) {
    try {
      const rawChildren = await node.getChildren()
      children = await Promise.all(
        rawChildren.map((child) =>
          extractNodeTree(
            child,
            assets,
            componentMap,
            usedFonts,
            depth + 1,
            node.layout,
            inComponent,
          ),
        ),
      )
    } catch {
      children = []
    }
  }

  return {
    ...base,
    type: "FrameNode",
    backgroundColor: bgColor.color,
    backgroundColorStyleId: bgColor.styleId,
    backgroundGradientCss: gradientCss,
    backgroundImage: bgImage,
    imageRendering: node.imageRendering,
    borderRadius: node.borderRadius,
    border,
    overflow: node.overflow,
    overflowX: node.overflowX,
    overflowY: node.overflowY,
    layout: node.layout,
    gap: node.gap,
    padding: node.padding,
    stackDirection: node.stackDirection,
    stackDistribution: node.stackDistribution,
    stackAlignment: node.stackAlignment,
    stackWrapEnabled: node.stackWrapEnabled,
    gridColumnCount: node.gridColumnCount,
    gridRowCount: node.gridRowCount,
    gridAlignment: node.gridAlignment,
    gridColumnWidthType: node.gridColumnWidthType,
    gridColumnWidth: node.gridColumnWidth,
    gridColumnMinWidth: node.gridColumnMinWidth,
    gridRowHeightType: node.gridRowHeightType,
    gridRowHeight: node.gridRowHeight,
    isBreakpoint: node.isBreakpoint,
    isPrimaryBreakpoint: node.isPrimaryBreakpoint,
    isVariant: node.isVariant,
    isPrimaryVariant: node.isPrimaryVariant,
    gesture: node.gesture,
    children,
  }
}

const GENERIC_TEXT_NAMES = new Set([
  "text",
  "heading",
  "title",
  "label",
  "paragraph",
  "subtitle",
  "caption",
  "description",
])

function recordUsedFont(
  font: ExportedFont | null | undefined,
  usedFonts: Map<string, ExportedFont>,
) {
  if (!font) return
  const key = `${font.family}|${font.weight ?? ""}|${font.style ?? ""}|${font.url ?? ""}`
  if (!usedFonts.has(key)) {
    usedFonts.set(key, font)
  }
}

async function extractTextNode(
  node: TextNode,
  base: ExportedBaseNode,
  usedFonts: Map<string, ExportedFont>,
  inComponent = false,
): Promise<ExportedTextNode> {
  let text: string | null = null
  let html: string | null = null
  const maybeHtmlNode = node as unknown as {
    getHTML?: () => Promise<string | null>
  }
  if (typeof maybeHtmlNode.getHTML === "function") {
    try {
      html = await maybeHtmlNode.getHTML()
    } catch {
      html = null
    }
  }
  try {
    text = await node.getText()
  } catch {
    text = null
  }
  if (inComponent && !text && !html && base.name) {
    const trimmed = base.name.trim()
    if (trimmed && !GENERIC_TEXT_NAMES.has(trimmed.toLowerCase())) {
      text = trimmed
    }
  }
  const font = serializeFont(node.font)
  recordUsedFont(font, usedFonts)
  return {
    ...base,
    type: "TextNode",
    text,
    html,
    textStyleId: node.inlineTextStyle?.id ?? null,
    textStyleClass: node.inlineTextStyle
      ? `framer-text-${sanitizeIdForCss(node.inlineTextStyle.id)}`
      : null,
    font,
    overflow: node.overflow,
    textTruncation: node.textTruncation,
  }
}

function sanitizeControls(
  controls: Record<string, unknown>,
  assets: AssetRegistry,
): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, val] of Object.entries(controls)) {
    if (isImageAsset(val)) {
      out[key] = assets.registerImage(val)
    } else if (isFileAsset(val)) {
      out[key] = assets.registerFile(val)
    } else if (isColorStyle(val)) {
      out[key] = serializeColor(val).color
    } else if (
      val === null ||
      typeof val === "string" ||
      typeof val === "number" ||
      typeof val === "boolean"
    ) {
      out[key] = val
    } else if (Array.isArray(val)) {
      out[key] = val.slice(0, 50)
    } else if (typeof val === "object") {
      try {
        out[key] = JSON.parse(JSON.stringify(val))
      } catch {
        out[key] = String(val)
      }
    }
  }
  return out
}

async function extractComponentInstanceNode(
  node: ComponentInstanceNode,
  base: ExportedBaseNode,
  assets: AssetRegistry,
  componentMap: Map<string, ExportedComponentMaster>,
): Promise<ExportedComponentInstanceNode> {
  const master = componentMap.get(node.componentIdentifier)
  return {
    ...base,
    type: "ComponentInstanceNode",
    componentIdentifier: node.componentIdentifier,
    componentName: node.componentName,
    insertURL: node.insertURL,
    controls: sanitizeControls(node.controls ?? {}, assets),
    resolvedVariant: master?.primaryVariant ?? null,
  }
}

async function extractCollections(
  collections: Collection[],
  options: ExtractOptions,
  assets: AssetRegistry,
): Promise<ExportedCollection[]> {
  const usedSlugs = new Set<string>()
  const exported: ExportedCollection[] = []

  for (const col of collections) {
    const baseSlug = slugify(col.name, "collection")
    let colSlug = baseSlug
    let suffix = 2
    while (usedSlugs.has(colSlug)) {
      colSlug = `${baseSlug}-${suffix++}`
    }
    usedSlugs.add(colSlug)

    const rawFields = await col.getFields()
    const usedFieldKeys = new Set<string>(["id", "slug", "draft"])
    const fieldSchemas: ExportedFieldSchema[] = []
    const fieldById = new Map<string, ExportedFieldSchema>()

    for (const field of rawFields) {
      const baseKey = toCamelKey(field.name, "field")
      let key = baseKey
      let keySuffix = 2
      while (usedFieldKeys.has(key)) {
        key = `${baseKey}${keySuffix++}`
      }
      usedFieldKeys.add(key)

      const schema: ExportedFieldSchema = {
        id: field.id,
        key,
        name: field.name,
        type: field.type,
      }
      if ("required" in field && typeof field.required === "boolean") {
        schema.required = field.required
      }
      if (
        (field.type === "collectionReference" ||
          field.type === "multiCollectionReference") &&
        "collectionId" in field
      ) {
        schema.referencedCollectionId = field.collectionId
      }
      if (field.type === "enum" && "cases" in field) {
        schema.cases = field.cases.map((c) => ({ id: c.id, name: c.name }))
      }

      fieldSchemas.push(schema)
      fieldById.set(field.id, schema)
    }

    const rawItems = await col.getItems()
    const items: ExportedCmsItem[] = []

    for (const item of rawItems) {
      if (item.draft && !options.includeDraftCmsItems) continue

      const fieldsByName: Record<string, unknown> = {}
      const fieldsById: Record<string, unknown> = {}

      for (const [fieldId, entry] of Object.entries(item.fieldData)) {
        const schema = fieldById.get(fieldId)
        const targetKey = schema?.key ?? fieldId
        let normalized: unknown = null

        switch (entry.type) {
          case "boolean":
          case "number":
          case "string":
          case "formattedText":
          case "link":
          case "date":
          case "collectionReference":
          case "multiCollectionReference":
            normalized = entry.value ?? null
            break
          case "enum": {
            const caseMatch = schema?.cases?.find((c) => c.id === entry.value)
            normalized = caseMatch ? caseMatch.name : entry.value
            break
          }
          case "color": {
            const c = serializeColor(entry.value)
            normalized = isColorStyle(entry.value)
              ? {
                  id: entry.value.id,
                  name: entry.value.name,
                  light: entry.value.light,
                  dark: entry.value.dark,
                  css: c.color,
                }
              : entry.value
            break
          }
          case "image": {
            if (entry.value && isImageAsset(entry.value)) {
              normalized = assets.registerImage(entry.value)
            } else {
              normalized = null
            }
            break
          }
          case "file": {
            if (entry.value && isFileAsset(entry.value)) {
              normalized = assets.registerFile(entry.value)
            } else {
              normalized = null
            }
            break
          }
          case "array": {
            normalized = entry.value.map((arrItem) => {
              const row: Record<string, unknown> = { id: arrItem.id }
              for (const [subId, subEntry] of Object.entries(arrItem.fieldData)) {
                if (subEntry.type === "image" && subEntry.value && isImageAsset(subEntry.value)) {
                  row[subId] = assets.registerImage(subEntry.value)
                } else {
                  row[subId] = null
                }
              }
              return row
            })
            break
          }
          default:
            normalized = null
        }

        fieldsByName[targetKey] = normalized
        fieldsById[fieldId] = normalized
      }

      const slugByLocale: Record<string, string | null> = {}
      if (item.slugByLocale) {
        for (const [locId, locVal] of Object.entries(item.slugByLocale)) {
          slugByLocale[locId] =
            "value" in locVal ? (locVal.value ?? null) : null
        }
      }

      items.push({
        id: item.id,
        slug: item.slug,
        draft: item.draft,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
        slugByLocale:
          Object.keys(slugByLocale).length > 0 ? slugByLocale : undefined,
        fields: fieldsByName,
        fieldsById,
      })
    }

    exported.push({
      id: col.id,
      name: col.name,
      slug: colSlug,
      slugFieldName: col.slugFieldName,
      managedBy: col.managedBy,
      fields: fieldSchemas,
      items,
    })
  }

  return exported
}

function normalizeRouteSlug(pagePath: string): string {
  const trimmed = pagePath.replace(/^\/+|\/+$/g, "")
  if (!trimmed) return "index"
  return trimmed.replace(/[^a-zA-Z0-9/_:-]+/g, "-")
}

export async function extractFramerProject(
  options: ExtractOptions,
): Promise<ExportedProject> {
  const report = (step: string, detail: string, percent: number) => {
    options.onProgress?.({ step, detail, percent })
  }

  const warnings: string[] = []
  const assets = new AssetRegistry()

  report("Project Info", "Reading project metadata, redirects, and custom code…", 5)
  const [projectInfo, publishInfo, rawRedirects, rawCustomCode] =
    await Promise.all([
      framer.getProjectInfo(),
      framer.getPublishInfo().catch(() => ({ production: null, staging: null })),
      framer.getRedirects().catch(() => []),
      framer.getCustomCode().catch(() => null),
    ])

  const redirects: ExportedRedirect[] = rawRedirects.map((r) => ({
    id: r.id,
    from: r.from,
    to: r.to,
    expandToAllLocales: r.expandToAllLocales,
  }))

  const customCode: ExportedCustomCode = {
    headStart:
      rawCustomCode && !rawCustomCode.headStart.disabled
        ? rawCustomCode.headStart.html
        : null,
    headEnd:
      rawCustomCode && !rawCustomCode.headEnd.disabled
        ? rawCustomCode.headEnd.html
        : null,
    bodyStart:
      rawCustomCode && !rawCustomCode.bodyStart.disabled
        ? rawCustomCode.bodyStart.html
        : null,
    bodyEnd:
      rawCustomCode && !rawCustomCode.bodyEnd.disabled
        ? rawCustomCode.bodyEnd.html
        : null,
  }

  report("Design Tokens", "Reading color styles, text styles, fonts, and locales…", 15)
  const [rawColorStyles, rawTextStyles, defaultLocale, rawLocales] =
    await Promise.all([
      framer.getColorStyles().catch(() => []),
      framer.getTextStyles().catch(() => []),
      framer.getDefaultLocale().catch(() => null),
      framer.getLocales().catch(() => []),
    ])

  const usedFonts = new Map<string, ExportedFont>()
  const colors: ExportedColorStyle[] = rawColorStyles.map(serializeColorStyle)
  const textStyles: ExportedTextStyle[] = rawTextStyles.map((ts) => {
    recordUsedFont(serializeFont(ts.font), usedFonts)
    recordUsedFont(serializeFont(ts.boldFont), usedFonts)
    recordUsedFont(serializeFont(ts.italicFont), usedFonts)
    recordUsedFont(serializeFont(ts.boldItalicFont), usedFonts)
    return serializeTextStyle(ts)
  })

  const toLocale = (l: {
    id: string
    code: string
    name: string
    slug: string
    fallbackLocaleId?: string
  }): ExportedLocale => ({
    id: l.id,
    code: l.code,
    name: l.name,
    slug: l.slug,
    fallbackLocaleId: l.fallbackLocaleId,
  })

  report("CMS Collections", "Reading CMS schemas and items…", 30)
  const rawCollections = await framer.getCollections().catch(() => [])
  const exportedCollections = await extractCollections(
    rawCollections,
    options,
    assets,
  )
  const collectionSlugById = new Map(
    exportedCollections.map((c) => [c.id, c.slug]),
  )

  report("Components", "Reading design components…", 45)
  const rawComponents: ComponentNode[] = await framer
    .getNodesWithType("ComponentNode")
    .catch(() => [])
  const componentMap = new Map<string, ExportedComponentMaster>()

  // Two-pass extraction so nested ComponentInstanceNodes inside components resolve too
  for (let pass = 0; pass < 2; pass++) {
    for (const comp of rawComponents) {
      if (!isComponentNode(comp)) continue
      try {
        const children = await comp.getChildren()
        const variants: ExportedFrameNode[] = []
        for (const child of children) {
          if (isFrameNode(child)) {
            const base = await extractBaseProps(child)
            variants.push(
              await extractFrameNode(
                child,
                base,
                assets,
                componentMap,
                usedFonts,
                0,
                true,
              ),
            )
          }
        }
        const primaryVariant =
          variants.find((v) => v.isPrimaryVariant) ?? variants[0] ?? null
        componentMap.set(comp.componentIdentifier, {
          id: comp.id,
          componentIdentifier: comp.componentIdentifier,
          name: comp.name,
          componentName: comp.componentName,
          insertURL: comp.insertURL,
          primaryVariant,
          variants,
        })
      } catch (err) {
        if (pass === 0) {
          warnings.push(
            `Skipped component "${comp.name ?? comp.id}": ${err instanceof Error ? err.message : String(err)}`,
          )
        }
      }
    }
  }

  report("Web Pages", "Traversing pages, breakpoints, and canvas layers…", 60)
  const rawPages: WebPageNode[] = await framer
    .getNodesWithType("WebPageNode")
    .catch(() => [])

  const exportedPages: ExportedPage[] = []
  for (let i = 0; i < rawPages.length; i++) {
    const page = rawPages[i]
    if (!isWebPageNode(page)) continue
    if (page.draft && !options.includeDraftPages) continue

    const pagePath = page.path ?? "/"
    report(
      "Web Pages",
      `Extracting page ${pagePath} (${i + 1}/${rawPages.length})…`,
      60 + Math.round(((i + 1) / Math.max(rawPages.length, 1)) * 18),
    )

    const children = await page.getChildren()
    const frameChildren = children.filter(isFrameNode)
    const explicitBreakpoints = frameChildren.filter((f) => f.isBreakpoint)
    const targetBreakpointFrames =
      explicitBreakpoints.length > 0 ? explicitBreakpoints : frameChildren

    const breakpoints: ExportedBreakpoint[] = []

    for (const child of targetBreakpointFrames) {
      const base = await extractBaseProps(child)
      const root = await extractFrameNode(
        child,
        base,
        assets,
        componentMap,
        usedFonts,
        0,
        false,
      )
      const width =
        root.rect?.width ??
        (root.width?.endsWith("px") ? parseFloat(root.width) : 1200)
      breakpoints.push({
        id: root.id,
        name:
          root.name ||
          (root.isPrimaryBreakpoint ? "Desktop" : `Breakpoint ${width}`),
        width: Number.isFinite(width) && width > 0 ? width : 1200,
        isPrimary: Boolean(root.isPrimaryBreakpoint),
        root,
      })
    }

    breakpoints.sort((a, b) => b.width - a.width)
    if (breakpoints.length > 0 && !breakpoints.some((b) => b.isPrimary)) {
      breakpoints[0].isPrimary = true
    }

    exportedPages.push({
      id: page.id,
      path: pagePath,
      routeSlug: normalizeRouteSlug(pagePath),
      collectionId: page.collectionId,
      collectionSlug: page.collectionId
        ? collectionSlugById.get(page.collectionId) ?? null
        : null,
      draft: page.draft,
      breakpoints,
    })
  }

  let exportedCodeFiles: ExportedCodeFile[] = []
  if (options.includeCodeFiles) {
    report("Code Files", "Exporting Framer code components & overrides…", 80)
    const rawCodeFiles = await framer.getCodeFiles().catch(() => [])
    exportedCodeFiles = rawCodeFiles.map((cf) => ({
      id: cf.id,
      name: cf.name,
      path: cf.path,
      content: cf.content,
      exports: cf.exports.map((ex) => ({
        name: ex.name,
        type: ex.type,
        isDefaultExport: ex.isDefaultExport,
      })),
    }))
  }

  report("Assets", "Downloading images & file assets…", 80)
  const binaryAssets = await assets.downloadAll(
    options.downloadAssets,
    warnings,
    (done, total) => {
      report(
        "Assets",
        `Downloaded ${done}/${total} assets…`,
        80 + Math.round((done / Math.max(total, 1)) * 8),
      )
    },
  )

  let publishedFontCss: string | null = null
  let publishedPages: ExportedPublishedPage[] | undefined
  const targetPublishedUrl =
    options.publishedUrl !== undefined
      ? options.publishedUrl
      : publishInfo?.production?.url ?? publishInfo?.staging?.url ?? null

  if (targetPublishedUrl) {
    let useBridge = false
    try {
      const probe = await fetch("/__local-export/status")
      useBridge = probe.ok
    } catch {
      useBridge = false
    }

    report(
      "Published Snapshot",
      `Capturing pixel-perfect Framer HTML/CSS from ${targetPublishedUrl}…`,
      88,
    )
    const pubResult = await extractPublishedSitePages({
      publishedUrl: targetPublishedUrl,
      pages: exportedPages,
      collections: exportedCollections,
      downloadAssets: options.downloadAssets,
      useBridge,
      warnings,
      onProgress: (detail, percent) => report("Published Snapshot", detail, percent),
    })

    if (pubResult.publishedPages.length > 0) {
      publishedFontCss = pubResult.publishedFontCss
      publishedPages = pubResult.publishedPages
      binaryAssets.push(...pubResult.publishedAssets)
    }
  }

  report("Finalize", "Preparing Next.js project files…", 97)

  return {
    projectInfo: {
      id: projectInfo.id,
      name: projectInfo.name || "Framer Site",
      slug: slugify(projectInfo.name || "framer-site", "framer-site"),
      exportedAt: new Date().toISOString(),
      stagingUrl: publishInfo?.staging?.url ?? null,
      productionUrl: publishInfo?.production?.url ?? null,
    },
    locales: {
      defaultLocale: defaultLocale ? toLocale(defaultLocale) : null,
      locales: rawLocales.map(toLocale),
    },
    redirects,
    customCode,
    tokens: {
      colors,
      textStyles,
      fonts: Array.from(usedFonts.values()),
    },
    cms: {
      collections: exportedCollections,
    },
    components: Array.from(componentMap.values()),
    pages: exportedPages,
    publishedFontCss,
    publishedPages,
    codeFiles: exportedCodeFiles,
    assets: binaryAssets,
    warnings,
  }
}
