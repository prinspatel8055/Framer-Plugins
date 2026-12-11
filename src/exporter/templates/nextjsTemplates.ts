export function generateLibTypesTs(): string {
  return `export interface AssetRef {
  id: string
  kind: "image" | "file"
  sourceUrl: string
  localPath: string | null
  altText?: string
  extension?: string | null
  mimeType?: string
}

export interface NodeRect {
  x: number
  y: number
  width: number
  height: number
}

export interface NodeBorder {
  width: string
  color: string
  colorStyleId: string | null
  style: "solid" | "dashed" | "dotted" | "double"
}

export interface BaseNode {
  id: string
  type:
    | "FrameNode"
    | "TextNode"
    | "SVGNode"
    | "VectorSetItemNode"
    | "ComponentInstanceNode"
    | "ShapeNode"
    | "UnknownNode"
  name: string | null
  visible: boolean
  opacity: number
  rotation: number
  position: "relative" | "absolute" | "fixed" | "sticky"
  top: string | null
  right: string | null
  bottom: string | null
  left: string | null
  centerX: string | null
  centerY: string | null
  width: string | null
  height: string | null
  minWidth: string | null
  maxWidth: string | null
  minHeight: string | null
  maxHeight: string | null
  aspectRatio: number | null
  zIndex: number | null
  rect: NodeRect | null
  link: string | null
  linkOpenInNewTab: boolean | null
  linkRelValues: string[] | null
  gridItemFillCellWidth?: boolean | null
  gridItemFillCellHeight?: boolean | null
  gridItemHorizontalAlignment?: string | null
  gridItemVerticalAlignment?: string | null
  gridItemColumnSpan?: number | "all" | null
  gridItemRowSpan?: number | null
}

export interface FrameNodeData extends BaseNode {
  type: "FrameNode"
  backgroundColor: string | null
  backgroundColorStyleId: string | null
  backgroundGradientCss: string | null
  backgroundImage: AssetRef | null
  imageRendering: "auto" | "pixelated" | null
  borderRadius: string | null
  border: NodeBorder | null
  overflow: string | null
  overflowX: string | null
  overflowY: string | null
  layout: "stack" | "grid" | null
  gap: string | null
  padding: string | null
  stackDirection: "horizontal" | "vertical" | null
  stackDistribution: string | null
  stackAlignment: string | null
  stackWrapEnabled: boolean | null
  gridColumnCount: number | "auto-fill" | null
  gridRowCount: number | null
  gridAlignment: string | null
  gridColumnWidthType: "fixed" | "minmax" | null
  gridColumnWidth: number | null
  gridColumnMinWidth: number | null
  gridRowHeightType: "fixed" | "auto" | "fit" | null
  gridRowHeight: number | null
  isBreakpoint?: boolean
  isPrimaryBreakpoint?: boolean
  children: ExportedNodeData[]
}

export interface TextNodeData extends BaseNode {
  type: "TextNode"
  text: string | null
  html: string | null
  textStyleId: string | null
  textStyleClass: string | null
  font: {
    selector: string
    family: string
    weight: number | null
    style: "normal" | "italic" | null
    url: string | null
  } | null
  overflow: string | null
  textTruncation: number | null
}

export interface SVGNodeData extends BaseNode {
  type: "SVGNode" | "VectorSetItemNode"
  svg: string
}

export interface ComponentInstanceNodeData extends BaseNode {
  type: "ComponentInstanceNode"
  componentIdentifier: string
  componentName: string | null
  insertURL: string | null
  controls: Record<string, unknown>
  resolvedVariant: FrameNodeData | null
}

export interface FallbackNodeData extends BaseNode {
  type: "ShapeNode" | "UnknownNode"
  rawType: string
  children: ExportedNodeData[]
}

export type ExportedNodeData =
  | FrameNodeData
  | TextNodeData
  | SVGNodeData
  | ComponentInstanceNodeData
  | FallbackNodeData

export interface PageBreakpointData {
  id: string
  name: string
  width: number
  isPrimary: boolean
  root: FrameNodeData
}

export interface ExportedPageData {
  id: string
  path: string
  routeSlug: string
  collectionId: string | null
  collectionSlug: string | null
  draft: boolean
  breakpoints: PageBreakpointData[]
}

export interface CmsFieldSchema {
  id: string
  key: string
  name: string
  type: string
  required?: boolean
  referencedCollectionId?: string
  cases?: Array<{ id: string; name: string }>
}

export interface CmsItem {
  id: string
  slug: string
  draft: boolean
  createdAt?: string
  updatedAt?: string
  slugByLocale?: Record<string, string | null>
  fields: Record<string, unknown>
  fieldsById: Record<string, unknown>
}

export interface CmsCollectionFile {
  id: string
  name: string
  slug: string
  slugFieldName: string | null
  managedBy: string
  fields: CmsFieldSchema[]
  items: CmsItem[]
}

export interface CmsCollectionSummary {
  id: string
  name: string
  slug: string
  itemCount: number
  file: string
  fields: CmsFieldSchema[]
}

export interface RenderedCounter {
  start: number
  end: number
  suffix: string
}

export interface RenderedPageData {
  routePath: string
  routeSlug: string
  title: string | null
  description: string | null
  bodyHtml: string
  svgTemplatesHtml: string
  counters?: RenderedCounter[]
}
`
}

export function generateLibCmsTs(): string {
  return `import fs from "node:fs"
import path from "node:path"
import type {
  CmsCollectionFile,
  CmsCollectionSummary,
  CmsItem,
  ExportedPageData,
  RenderedPageData,
} from "./types"

const DATA_DIR = path.join(process.cwd(), "data")
const CMS_DIR = path.join(DATA_DIR, "cms")
const PAGES_DIR = path.join(DATA_DIR, "pages")
const RENDERED_DIR = path.join(DATA_DIR, "rendered")

function readJsonFile<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null
    const raw = fs.readFileSync(filePath, "utf8")
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

export function getCollectionsManifest(): CmsCollectionSummary[] {
  const manifest = readJsonFile<{ collections: CmsCollectionSummary[] }>(
    path.join(CMS_DIR, "collections.json"),
  )
  return manifest?.collections ?? []
}

export function getCollection(slugOrId: string): CmsCollectionFile | null {
  const direct = readJsonFile<CmsCollectionFile>(
    path.join(CMS_DIR, \`\${slugOrId}.json\`),
  )
  if (direct) return direct

  const manifest = getCollectionsManifest()
  const matched = manifest.find(
    (c) => c.slug === slugOrId || c.id === slugOrId,
  )
  if (!matched) return null
  return readJsonFile<CmsCollectionFile>(
    path.join(CMS_DIR, \`\${matched.slug}.json\`),
  )
}

export function getCollectionItems(
  slugOrId: string,
  options?: { includeDrafts?: boolean },
): CmsItem[] {
  const col = getCollection(slugOrId)
  if (!col) return []
  if (options?.includeDrafts) return col.items
  return col.items.filter((item) => !item.draft)
}

export function getCollectionItem(
  slugOrId: string,
  itemSlugOrId: string,
): CmsItem | null {
  const items = getCollectionItems(slugOrId, { includeDrafts: true })
  return (
    items.find(
      (item) => item.slug === itemSlugOrId || item.id === itemSlugOrId,
    ) ?? null
  )
}

export function resolveCollectionItemReferences(
  collection: CmsCollectionFile,
  item: CmsItem,
): Record<string, unknown> {
  const resolved: Record<string, unknown> = { ...item.fields }
  for (const field of collection.fields) {
    if (!field.referencedCollectionId) continue
    const refCol = getCollection(field.referencedCollectionId)
    if (!refCol) continue

    const rawVal = item.fields[field.key]
    if (field.type === "collectionReference" && typeof rawVal === "string") {
      resolved[field.key] =
        refCol.items.find((i) => i.id === rawVal) ?? rawVal
    } else if (
      field.type === "multiCollectionReference" &&
      Array.isArray(rawVal)
    ) {
      resolved[field.key] = rawVal.map(
        (id) => refCol.items.find((i) => i.id === id) ?? id,
      )
    }
  }
  return resolved
}

export function getPageData(pageFileName: string): ExportedPageData | null {
  return readJsonFile<ExportedPageData>(path.join(PAGES_DIR, pageFileName))
}

export function getRenderedPageData(
  routePath: string,
): RenderedPageData | null {
  const safeName =
    routePath
      .replace(/^\\/+|\\/+$/g, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "_") || "index"
  return readJsonFile<RenderedPageData>(
    path.join(RENDERED_DIR, \`\${safeName}.json\`),
  )
}
`
}

export function generateFramerNodeRendererTsx(): string {
  return `import React from "react"
import Link from "next/link"
import type {
  AssetRef,
  CmsItem,
  ComponentInstanceNodeData,
  ExportedNodeData,
  ExportedPageData,
  FrameNodeData,
  SVGNodeData,
  TextNodeData,
} from "@/lib/types"

function isFrUnit(val: string | null | undefined): boolean {
  return typeof val === "string" && /^\\d+(\\.\\d+)?fr$/i.test(val.trim())
}

function parseFrRatio(val: string): number {
  const n = parseFloat(val)
  return Number.isFinite(n) && n > 0 ? n : 1
}

function resolveAssetUrl(ref: AssetRef | null | undefined): string | null {
  if (!ref) return null
  return ref.localPath || ref.sourceUrl || null
}

function stripAnchorTags(html: string): string {
  return html
    .replace(/<a\\b[^>]*>/gi, "<span>")
    .replace(/<\\/a>/gi, "</span>")
}

function mapDistribution(dist: string | null): React.CSSProperties["justifyContent"] {
  switch (dist) {
    case "start":
      return "flex-start"
    case "center":
      return "center"
    case "end":
      return "flex-end"
    case "space-between":
      return "space-between"
    case "space-around":
      return "space-around"
    case "space-evenly":
      return "space-evenly"
    default:
      return "flex-start"
  }
}

function mapAlignment(align: string | null): React.CSSProperties["alignItems"] {
  switch (align) {
    case "start":
      return "flex-start"
    case "center":
      return "center"
    case "end":
      return "flex-end"
    default:
      return "center"
  }
}

function mapDimension(val: string | null | undefined): string | undefined {
  if (!val) return undefined
  if (val === "fit-image") return "fit-content"
  if (isFrUnit(val)) return "100%"
  return val
}

function normalizeComponentTree(
  node: ExportedNodeData,
  parentLayout: "stack" | "grid" | null = null,
): ExportedNodeData {
  const normalizedBase =
    parentLayout === "stack" || parentLayout === "grid"
      ? {
          ...node,
          position: "relative" as const,
          top: null,
          right: null,
          bottom: null,
          left: null,
          centerX: null,
          centerY: null,
        }
      : node

  if (normalizedBase.type === "FrameNode") {
    return {
      ...normalizedBase,
      children: normalizedBase.children.map((c) =>
        normalizeComponentTree(c, normalizedBase.layout),
      ),
    }
  }
  return normalizedBase
}

function buildBaseStyle(
  node: ExportedNodeData,
  parentLayout: "stack" | "grid" | null,
  parentStackDir: "horizontal" | "vertical" | null,
  isBreakpointRoot: boolean,
): React.CSSProperties {
  const style: React.CSSProperties = {}

  if (!node.visible) {
    style.display = "none"
    return style
  }

  if (node.opacity !== 1) {
    style.opacity = node.opacity
  }

  const transforms: string[] = []

  if (isBreakpointRoot) {
    style.position = "relative"
    style.width = "100%"
    style.minHeight = node.height && !isFrUnit(node.height) ? node.height : "100vh"
  } else {
    style.position = node.position || "relative"

    if (node.position !== "relative") {
      if (node.top !== null) style.top = node.top
      if (node.right !== null) style.right = node.right
      if (node.bottom !== null) style.bottom = node.bottom
      if (node.left !== null) style.left = node.left

      if (node.top === null && node.bottom === null && node.centerY !== null) {
        style.top = node.centerY
        transforms.push("translateY(-50%)")
      }
      if (node.left === null && node.right === null && node.centerX !== null) {
        style.left = node.centerX
        transforms.push("translateX(-50%)")
      }
    }

    if (parentLayout === "stack") {
      const mainIsHorizontal = parentStackDir === "horizontal"
      if (mainIsHorizontal && isFrUnit(node.width)) {
        style.flex = \`\${parseFrRatio(node.width!)} 1 0%\`
        style.minWidth = 0
      } else if (!mainIsHorizontal && isFrUnit(node.height)) {
        style.flex = \`\${parseFrRatio(node.height!)} 1 0%\`
        style.minHeight = 0
      } else {
        const w = mapDimension(node.width)
        const h = mapDimension(node.height)
        if (w) style.width = w
        if (h) style.height = h
      }

      if (mainIsHorizontal && isFrUnit(node.height)) {
        style.alignSelf = "stretch"
      } else if (!mainIsHorizontal && isFrUnit(node.width)) {
        // Keep width: 100% without alignSelf: "stretch" so maxWidth children stay centered
        style.width = "100%"
      }
    } else if (parentLayout === "grid") {
      const w = mapDimension(node.width)
      const h = mapDimension(node.height)
      if (node.gridItemFillCellWidth && (!w || w === "fit-content")) {
        style.width = "100%"
      } else if (w) {
        style.width = w
      }
      if (node.gridItemFillCellHeight && (!h || h === "fit-content")) {
        style.height = "100%"
      } else if (h) {
        style.height = h
      }
      if (isFrUnit(node.height) && node.rect?.height && node.rect.height > 0 && !node.minHeight) {
        style.minHeight = \`\${Math.round(node.rect.height)}px\`
      }
      style.minWidth = 0
    } else {
      const w = mapDimension(node.width)
      const h = mapDimension(node.height)
      if (w) style.width = w
      if (h) style.height = h
    }
  }

  if (node.minWidth) style.minWidth = node.minWidth
  if (node.maxWidth) {
    style.maxWidth = node.maxWidth
  } else if (
    !isBreakpointRoot &&
    typeof node.width === "string" &&
    node.width.endsWith("px") &&
    parseFloat(node.width) > 360
  ) {
    style.maxWidth = "100%"
  }
  if (node.minHeight) style.minHeight = node.minHeight
  if (node.maxHeight) style.maxHeight = node.maxHeight
  if (node.aspectRatio) style.aspectRatio = String(node.aspectRatio)
  if (node.zIndex !== null) style.zIndex = node.zIndex

  if (node.rotation) {
    transforms.push(\`rotate(\${node.rotation}deg)\`)
  }
  if (transforms.length > 0) {
    style.transform = transforms.join(" ")
  }

  if (parentLayout === "grid") {
    if (node.gridItemColumnSpan === "all") {
      style.gridColumn = "1 / -1"
    } else if (typeof node.gridItemColumnSpan === "number" && node.gridItemColumnSpan > 1) {
      style.gridColumn = \`span \${node.gridItemColumnSpan}\`
    }
    if (typeof node.gridItemRowSpan === "number" && node.gridItemRowSpan > 1) {
      style.gridRow = \`span \${node.gridItemRowSpan}\`
    }
    if (node.gridItemHorizontalAlignment && !node.gridItemFillCellWidth) {
      style.justifySelf =
        node.gridItemHorizontalAlignment === "start"
          ? "start"
          : node.gridItemHorizontalAlignment === "end"
            ? "end"
            : "center"
    }
    if (node.gridItemVerticalAlignment && !node.gridItemFillCellHeight) {
      style.alignSelf =
        node.gridItemVerticalAlignment === "start"
          ? "start"
          : node.gridItemVerticalAlignment === "end"
            ? "end"
            : "center"
    }
  }

  return style
}

function wrapWithLink(
  node: ExportedNodeData,
  content: React.ReactNode,
  insideLink: boolean,
): React.ReactNode {
  if (!node.link || insideLink) return content
  const href = node.link
  const isExternal =
    href.startsWith("http://") ||
    href.startsWith("https://") ||
    href.startsWith("mailto:") ||
    href.startsWith("tel:")

  if (isExternal) {
    const relList = new Set(node.linkRelValues ?? [])
    if (node.linkOpenInNewTab !== false) {
      relList.add("noopener")
      relList.add("noreferrer")
    }
    return (
      <a
        href={href}
        target={node.linkOpenInNewTab === false ? undefined : "_blank"}
        rel={relList.size > 0 ? Array.from(relList).join(" ") : undefined}
        style={{ display: "contents", color: "inherit", textDecoration: "none" }}
      >
        {content}
      </a>
    )
  }

  return (
    <Link
      href={href}
      style={{ display: "contents", color: "inherit", textDecoration: "none" }}
    >
      {content}
    </Link>
  )
}

function FrameView({
  node,
  parentLayout,
  parentStackDir,
  isBreakpointRoot = false,
  insideLink = false,
  inComponent = false,
}: {
  node: FrameNodeData
  parentLayout: "stack" | "grid" | null
  parentStackDir: "horizontal" | "vertical" | null
  isBreakpointRoot?: boolean
  insideLink?: boolean
  inComponent?: boolean
}) {
  const style = buildBaseStyle(node, parentLayout, parentStackDir, isBreakpointRoot)

  if (node.backgroundGradientCss) {
    style.backgroundImage = node.backgroundGradientCss
  } else if (node.backgroundImage) {
    const imgUrl = resolveAssetUrl(node.backgroundImage)
    if (imgUrl) {
      style.backgroundImage = \`url("\${imgUrl}")\`
      style.backgroundSize = "cover"
      style.backgroundPosition = "center"
      style.backgroundRepeat = "no-repeat"
    }
    if (
      node.children.length === 0 &&
      !node.aspectRatio &&
      (!node.height || node.height === "fit-content" || node.height === "fit-image") &&
      node.rect?.height
    ) {
      style.height = \`\${node.rect.height}px\`
    }
  }
  if (node.backgroundColor) {
    style.backgroundColor = node.backgroundColor
  }
  if (node.imageRendering === "pixelated") {
    style.imageRendering = "pixelated"
  }
  if (node.borderRadius) {
    style.borderRadius = node.borderRadius
  }
  if (node.border) {
    style.borderStyle = node.border.style
    style.borderColor = node.border.color
    style.borderWidth = node.border.width
  }
  if (node.overflow) {
    style.overflow = node.overflow as React.CSSProperties["overflow"]
  } else {
    if (node.overflowX) style.overflowX = node.overflowX as React.CSSProperties["overflowX"]
    if (node.overflowY) style.overflowY = node.overflowY as React.CSSProperties["overflowY"]
  }

  if (node.visible) {
    if (node.layout === "stack") {
      style.display = "flex"
      style.flexDirection = node.stackDirection === "horizontal" ? "row" : "column"
      style.justifyContent = mapDistribution(node.stackDistribution)
      style.alignItems = mapAlignment(node.stackAlignment)
      if (node.stackWrapEnabled) style.flexWrap = "wrap"
      if (node.gap) style.gap = node.gap
      if (node.padding) style.padding = node.padding
    } else if (node.layout === "grid") {
      style.display = "grid"
      if (node.gridColumnCount === "auto-fill") {
        const minW = node.gridColumnMinWidth ?? 240
        style.gridTemplateColumns = \`repeat(auto-fill, minmax(\${minW}px, 1fr))\`
      } else if (typeof node.gridColumnCount === "number" && node.gridColumnCount > 0) {
        if (node.gridColumnWidthType === "fixed" && node.gridColumnWidth) {
          style.gridTemplateColumns = \`repeat(\${node.gridColumnCount}, \${node.gridColumnWidth}px)\`
        } else if (node.gridColumnWidthType === "minmax") {
          const minW = node.gridColumnMinWidth ?? 0
          style.gridTemplateColumns = \`repeat(\${node.gridColumnCount}, minmax(\${minW}px, 1fr))\`
        } else {
          style.gridTemplateColumns = \`repeat(\${node.gridColumnCount}, minmax(0, 1fr))\`
        }
      }
      if (
        typeof node.gridRowCount === "number" &&
        node.gridRowCount > 1 &&
        node.height &&
        node.height !== "fit-content"
      ) {
        style.gridTemplateRows = \`repeat(\${node.gridRowCount}, minmax(0, 1fr))\`
      }
      if (node.gridAlignment) {
        style.justifyContent = mapDistribution(node.gridAlignment)
      }
      if (node.gap) style.gap = node.gap
      if (node.padding) style.padding = node.padding
    } else if (!isBreakpointRoot) {
      style.display = "block"
    }
  }

  const nextInsideLink = insideLink || Boolean(node.link)

  const element = (
    <div
      data-framer-id={node.id}
      data-framer-name={node.name ?? undefined}
      style={style}
    >
      {node.children.map((child) => (
        <NodeView
          key={child.id}
          node={child}
          parentLayout={node.layout}
          parentStackDir={node.stackDirection}
          insideLink={nextInsideLink}
          inComponent={inComponent}
        />
      ))}
    </div>
  )

  return wrapWithLink(node, element, insideLink)
}

const GENERIC_TEXT_LABELS = new Set([
  "text",
  "heading",
  "title",
  "label",
  "paragraph",
  "subtitle",
  "caption",
  "description",
])

function TextView({
  node,
  parentLayout,
  parentStackDir,
  insideLink = false,
  inComponent = false,
}: {
  node: TextNodeData
  parentLayout: "stack" | "grid" | null
  parentStackDir: "horizontal" | "vertical" | null
  insideLink?: boolean
  inComponent?: boolean
}) {
  const style = buildBaseStyle(node, parentLayout, parentStackDir, false)
  if (node.font) {
    style.fontFamily = \`"\${node.font.family}", sans-serif\`
    if (node.font.weight) style.fontWeight = node.font.weight
    if (node.font.style) style.fontStyle = node.font.style
  }
  if (node.overflow) {
    style.overflow = node.overflow as React.CSSProperties["overflow"]
  }
  if (node.textTruncation && node.textTruncation > 0) {
    style.display = "-webkit-box"
    style.WebkitLineClamp = node.textTruncation
    style.WebkitBoxOrient = "vertical"
    style.overflow = "hidden"
  }

  const className = ["framer-text-node", node.textStyleClass]
    .filter(Boolean)
    .join(" ")

  const hasOuterAnchor = insideLink || Boolean(node.link)
  const rawHtml = node.html ? (hasOuterAnchor ? stripAnchorTags(node.html) : node.html) : null
  const fallbackText =
    !node.text &&
    inComponent &&
    node.name &&
    !GENERIC_TEXT_LABELS.has(node.name.trim().toLowerCase())
      ? node.name.trim()
      : (node.text ?? "")

  const element = rawHtml ? (
    <div
      data-framer-id={node.id}
      data-framer-name={node.name ?? undefined}
      className={className}
      style={style}
      dangerouslySetInnerHTML={{ __html: rawHtml }}
    />
  ) : (
    <div
      data-framer-id={node.id}
      data-framer-name={node.name ?? undefined}
      className={className}
      style={{ ...style, whiteSpace: "pre-line" }}
    >
      {fallbackText}
    </div>
  )

  return wrapWithLink(node, element, insideLink)
}

function SvgView({
  node,
  parentLayout,
  parentStackDir,
  insideLink = false,
}: {
  node: SVGNodeData
  parentLayout: "stack" | "grid" | null
  parentStackDir: "horizontal" | "vertical" | null
  insideLink?: boolean
}) {
  const style = buildBaseStyle(node, parentLayout, parentStackDir, false)
  if (node.visible) {
    style.display = "inline-flex"
    style.alignItems = "center"
    style.justifyContent = "center"
  }

  const element = (
    <div
      data-framer-id={node.id}
      data-framer-name={node.name ?? undefined}
      className="framer-svg-node"
      style={style}
      dangerouslySetInnerHTML={{ __html: node.svg }}
    />
  )

  return wrapWithLink(node, element, insideLink)
}

function isAssetRefLike(val: unknown): val is AssetRef {
  return (
    typeof val === "object" &&
    val !== null &&
    "sourceUrl" in val &&
    typeof (val as { sourceUrl?: unknown }).sourceUrl === "string"
  )
}

function renderSmartExternalComponent(
  node: ComponentInstanceNodeData,
  style: React.CSSProperties,
  insideLink: boolean,
): React.ReactNode | undefined {
  const name = (node.componentName || node.name || "").toLowerCase()
  const controls = (node.controls ?? {}) as Record<string, unknown>

  // 1. Invisible behavior/effect wrappers
  if (
    name.includes("smooth scroll") ||
    name.includes("layout jump") ||
    name.includes("liquid glass") ||
    name === "plus"
  ) {
    return null
  }

  // 2. YouTube Embed
  if (name.includes("youtube") && typeof controls.url === "string") {
    return (
      <div
        data-framer-id={node.id}
        style={{
          ...style,
          position: style.position ?? "relative",
          width: style.width ?? "100%",
          aspectRatio: style.aspectRatio ?? "16 / 9",
          overflow: "hidden",
          borderRadius: 12,
        }}
      >
        <iframe
          src={controls.url}
          title={node.name || "YouTube video"}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          style={{ width: "100%", height: "100%", border: 0, display: "block" }}
        />
      </div>
    )
  }

  // 3. Counter
  if (name === "counter") {
    const num = controls.end ?? controls.start ?? 0
    const suffix = typeof controls.suffixText === "string" ? controls.suffixText : ""
    const fontSize =
      typeof controls.textSize === "number" ? \`\${controls.textSize}px\` : "28px"
    const color =
      typeof controls.textColor === "string" ? controls.textColor : "inherit"
    return (
      <div
        data-framer-id={node.id}
        style={{
          ...style,
          fontSize,
          fontWeight: 700,
          color,
          lineHeight: 1.2,
          whiteSpace: "nowrap",
        }}
      >
        {String(num)}
        {suffix}
      </div>
    )
  }

  // 4. GlassButton
  if (name.includes("glassbutton")) {
    const label = typeof controls.text === "string" ? controls.text : "Button"
    const href = typeof controls.link === "string" ? controls.link : null
    const start =
      typeof controls.gradientStart === "string"
        ? controls.gradientStart
        : "rgb(9, 224, 167)"
    const end =
      typeof controls.gradientEnd === "string"
        ? controls.gradientEnd
        : "rgb(13, 198, 255)"
    const angle =
      typeof controls.gradientAngle === "number" ? controls.gradientAngle : 37
    const btnStyle: React.CSSProperties = {
      ...style,
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      padding: \`\${Number(controls.paddingTop ?? 8)}px \${Number(controls.paddingRight ?? 20)}px \${Number(controls.paddingBottom ?? 8)}px \${Number(controls.paddingLeft ?? 20)}px\`,
      borderRadius: \`\${Number(controls.borderRadius ?? 24)}px\`,
      background:
        controls.useGradient !== false
          ? \`linear-gradient(\${angle}deg, \${start}, \${end})\`
          : String(controls.glassColor ?? "rgba(255,255,255,0.2)"),
      color: String(controls.textColor ?? "#fff"),
      fontSize: \`\${Number(controls.fontSize ?? 13)}px\`,
      fontWeight: 600,
      textDecoration: "none",
      cursor: href ? "pointer" : "default",
    }
    if (href && !insideLink) {
      const isExt = href.startsWith("http")
      return isExt ? (
        <a
          href={href}
          target={controls.openInNewTab ? "_blank" : undefined}
          rel={controls.openInNewTab ? "noopener noreferrer" : undefined}
          style={btnStyle}
        >
          {label}
        </a>
      ) : (
        <Link href={href} style={btnStyle}>
          {label}
        </Link>
      )
    }
    return <span style={btnStyle}>{label}</span>
  }

  // 5. Primary Button / Button
  if (name.includes("primary button") || name === "button") {
    const label =
      (typeof controls.zNhdhgTo1 === "string" && controls.zNhdhgTo1) ||
      (typeof controls.VkxZQkMEC === "string" && controls.VkxZQkMEC) ||
      (typeof controls.text === "string" && controls.text) ||
      ""
    const href =
      (typeof controls.Tw1kbfaF0 === "string" && controls.Tw1kbfaF0) ||
      (typeof controls.link === "string" && controls.link) ||
      null
    if (!label && !href) return null
    const btnStyle: React.CSSProperties = {
      ...style,
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "10px 18px",
      borderRadius: "10px",
      background: "#111827",
      color: "#ffffff",
      fontSize: "14px",
      fontWeight: 600,
      textDecoration: "none",
      whiteSpace: "nowrap",
    }
    if (href && !insideLink) {
      const isExt = href.startsWith("http")
      return isExt ? (
        <a href={href} target="_blank" rel="noopener noreferrer" style={btnStyle}>
          {label || "Open"}
        </a>
      ) : (
        <Link href={href} style={btnStyle}>
          {label || "Open"}
        </Link>
      )
    }
    return <span style={btnStyle}>{label}</span>
  }

  // 6. Menu/Item & Nav Link
  if (name.includes("menu/item") || name.includes("nav link")) {
    const label =
      (typeof controls.ku0K5iab7 === "string" && controls.ku0K5iab7) ||
      (typeof controls.Efd077iVv === "string" && controls.Efd077iVv) ||
      ""
    const href =
      typeof controls.ZpWw94nXT === "string" ? controls.ZpWw94nXT : null
    if (!label) return null
    const navStyle: React.CSSProperties = {
      ...style,
      display: "inline-flex",
      alignItems: "center",
      padding: "6px 12px",
      fontSize: "14px",
      fontWeight: 500,
      color:
        typeof controls.wGRcFK04x === "string" ? controls.wGRcFK04x : "inherit",
      textDecoration: "none",
      whiteSpace: "nowrap",
    }
    if (href && !insideLink) {
      return href.startsWith("http") ? (
        <a href={href} target="_blank" rel="noopener noreferrer" style={navStyle}>
          {label}
        </a>
      ) : (
        <Link href={href} style={navStyle}>
          {label}
        </Link>
      )
    }
    return <span style={navStyle}>{label}</span>
  }

  // 7. Hamburger menu icon
  if (name.includes("hamburger")) {
    return (
      <div
        data-framer-id={node.id}
        aria-label="Menu"
        style={{
          ...style,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: style.width ?? 40,
          height: style.height ?? 40,
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </div>
    )
  }

  // 8. Card/Solution Card
  if (name.includes("solution card")) {
    const title = typeof controls.RU5oAOMVD === "string" ? controls.RU5oAOMVD : ""
    const desc = typeof controls.HGaTxGK45 === "string" ? controls.HGaTxGK45 : ""
    const img = isAssetRefLike(controls.ya9WYgohL)
      ? resolveAssetUrl(controls.ya9WYgohL)
      : null
    return (
      <div
        data-framer-id={node.id}
        style={{
          ...style,
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          padding: "24px",
          borderRadius: "16px",
          background: "#ffffff",
          border: "1px solid rgba(0, 0, 0, 0.08)",
        }}
      >
        {img && (
          <img
            src={img}
            alt={title}
            style={{ width: 48, height: 48, objectFit: "contain" }}
          />
        )}
        {title && <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{title}</h3>}
        {desc && (
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, opacity: 0.78 }}>
            {desc}
          </p>
        )}
      </div>
    )
  }

  // 9. FAQs Row
  if (name.includes("faq")) {
    const q = typeof controls.fbMdJnqyQ === "string" ? controls.fbMdJnqyQ.trim() : ""
    const a = typeof controls.AGXgjlkUg === "string" ? controls.AGXgjlkUg.trim() : ""
    if (!q && !a) return null
    return (
      <details
        data-framer-id={node.id}
        style={{
          ...style,
          width: style.width ?? "100%",
          padding: "16px 20px",
          borderRadius: "12px",
          background: "#ffffff",
          border: "1px solid rgba(0, 0, 0, 0.08)",
        }}
      >
        <summary style={{ fontWeight: 600, fontSize: 15, cursor: "pointer" }}>
          {q}
        </summary>
        {a && (
          <p style={{ margin: "10px 0 0", fontSize: 14, lineHeight: 1.6, opacity: 0.8 }}>
            {a}
          </p>
        )}
      </details>
    )
  }

  // 10. Check Points
  if (name.includes("check point")) {
    const label = typeof controls.yk6ZBQsZC === "string" ? controls.yk6ZBQsZC : ""
    if (!label) return null
    return (
      <div
        data-framer-id={node.id}
        style={{
          ...style,
          display: "flex",
          alignItems: "center",
          gap: "8px",
          fontSize: "15px",
          fontWeight: 500,
        }}
      >
        <span aria-hidden="true">✓</span>
        <span>{label}</span>
      </div>
    )
  }

  // 11. Text Link 3
  if (name.includes("text link")) {
    const label =
      (typeof controls.GPoIl1uBW === "string" && controls.GPoIl1uBW) ||
      (typeof controls.zAXDFaE7J === "string" && controls.zAXDFaE7J) ||
      ""
    return label ? <span style={style}>{label}</span> : null
  }

  // 12. Empty sliders / tickers / image placeholders
  if (
    name.includes("slideshow") ||
    name.includes("ticker") ||
    name.includes("slider") ||
    name === "image"
  ) {
    return null
  }

  return undefined
}

function ComponentInstanceView({
  node,
  parentLayout,
  parentStackDir,
  insideLink = false,
}: {
  node: ComponentInstanceNodeData
  parentLayout: "stack" | "grid" | null
  parentStackDir: "horizontal" | "vertical" | null
  insideLink?: boolean
}) {
  if (!node.visible) return null

  if (node.resolvedVariant) {
    const normalizedRoot = normalizeComponentTree(
      node.resolvedVariant,
      null,
    ) as FrameNodeData
    const merged: FrameNodeData = {
      ...normalizedRoot,
      id: node.id,
      name: node.name ?? node.componentName,
      visible: node.visible,
      opacity: node.opacity,
      rotation: node.rotation,
      position: node.position,
      top: node.top,
      right: node.right,
      bottom: node.bottom,
      left: node.left,
      centerX: node.centerX,
      centerY: node.centerY,
      width: node.width ?? normalizedRoot.width,
      height: node.height ?? normalizedRoot.height,
      minWidth: node.minWidth ?? normalizedRoot.minWidth,
      maxWidth: node.maxWidth ?? normalizedRoot.maxWidth,
      minHeight: node.minHeight ?? normalizedRoot.minHeight,
      maxHeight: node.maxHeight ?? normalizedRoot.maxHeight,
      zIndex: node.zIndex,
      link: node.link,
      linkOpenInNewTab: node.linkOpenInNewTab,
      linkRelValues: node.linkRelValues,
      gridItemFillCellWidth: node.gridItemFillCellWidth,
      gridItemFillCellHeight: node.gridItemFillCellHeight,
      gridItemHorizontalAlignment: node.gridItemHorizontalAlignment,
      gridItemVerticalAlignment: node.gridItemVerticalAlignment,
      gridItemColumnSpan: node.gridItemColumnSpan,
      gridItemRowSpan: node.gridItemRowSpan,
    }
    return (
      <FrameView
        node={merged}
        parentLayout={parentLayout}
        parentStackDir={parentStackDir}
        insideLink={insideLink}
        inComponent
      />
    )
  }

  const style = buildBaseStyle(node, parentLayout, parentStackDir, false)
  const smart = renderSmartExternalComponent(node, style, insideLink)
  if (smart !== undefined) {
    return smart === null ? null : <>{wrapWithLink(node, smart, insideLink)}</>
  }

  const label = node.componentName || node.name || ""
  const textControls = Object.entries(node.controls ?? {})
    .filter(([k, v]) => k !== "variant" && typeof v === "string" && v.trim().length > 0 && !v.startsWith("rgb"))
    .map(([, v]) => String(v).trim())

  if (textControls.length === 0 && !label) return null

  const element = (
    <div
      data-framer-id={node.id}
      data-framer-component={node.componentIdentifier}
      style={{
        ...style,
        display: "flex",
        flexDirection: "column",
        gap: "4px",
        fontSize: "13px",
        color: "inherit",
      }}
    >
      {textControls.length > 0 ? (
        textControls.slice(0, 3).map((val, idx) => <span key={idx}>{val}</span>)
      ) : (
        <span style={{ opacity: 0.6 }}>{label}</span>
      )}
    </div>
  )

  return wrapWithLink(node, element, insideLink)
}

export function NodeView({
  node,
  parentLayout,
  parentStackDir,
  insideLink = false,
  inComponent = false,
}: {
  node: ExportedNodeData
  parentLayout: "stack" | "grid" | null
  parentStackDir: "horizontal" | "vertical" | null
  insideLink?: boolean
  inComponent?: boolean
}) {
  switch (node.type) {
    case "FrameNode":
      return (
        <FrameView
          node={node}
          parentLayout={parentLayout}
          parentStackDir={parentStackDir}
          insideLink={insideLink}
          inComponent={inComponent}
        />
      )
    case "TextNode":
      return (
        <TextView
          node={node}
          parentLayout={parentLayout}
          parentStackDir={parentStackDir}
          insideLink={insideLink}
          inComponent={inComponent}
        />
      )
    case "SVGNode":
    case "VectorSetItemNode":
      return (
        <SvgView
          node={node}
          parentLayout={parentLayout}
          parentStackDir={parentStackDir}
          insideLink={insideLink}
        />
      )
    case "ComponentInstanceNode":
      return (
        <ComponentInstanceView
          node={node}
          parentLayout={parentLayout}
          parentStackDir={parentStackDir}
          insideLink={insideLink}
        />
      )
    default: {
      const style = buildBaseStyle(node, parentLayout, parentStackDir, false)
      const nextInsideLink = insideLink || Boolean(node.link)
      return (
        <div data-framer-id={node.id} style={style}>
          {node.children.map((child) => (
            <NodeView
              key={child.id}
              node={child}
              parentLayout={null}
              parentStackDir={null}
              insideLink={nextInsideLink}
              inComponent={inComponent}
            />
          ))}
        </div>
      )
    }
  }
}

export function FramerPageRenderer({
  page,
  cmsItem,
}: {
  page: ExportedPageData
  cmsItem?: CmsItem | null
}) {
  const flagged = page.breakpoints.filter((bp) => bp.root?.isBreakpoint)
  const activeBreakpoints = flagged.length > 0 ? flagged : page.breakpoints

  if (!activeBreakpoints.length) {
    return (
      <main style={{ padding: 48, maxWidth: 800, margin: "0 auto" }}>
        <h1>{page.path}</h1>
        <p>This Framer page had no breakpoint frames on the canvas.</p>
        {cmsItem && (
          <pre
            style={{
              marginTop: 24,
              padding: 16,
              background: "#111",
              color: "#eee",
              borderRadius: 8,
              overflow: "auto",
            }}
          >
            {JSON.stringify(cmsItem, null, 2)}
          </pre>
        )}
      </main>
    )
  }

  return (
    <div data-framer-page={page.path} className="framer-page-shell">
      {activeBreakpoints.map((bp) => (
        <div
          key={bp.id}
          className={\`framer-breakpoint framer-bp-\${bp.id.replace(/[^a-zA-Z0-9_-]/g, "-")}\`}
        >
          <FrameView
            node={bp.root}
            parentLayout={null}
            parentStackDir={null}
            isBreakpointRoot
          />
        </div>
      ))}
    </div>
  )
}
`
}

export function generateCmsDetailHelperTsx(): string {
  return `import React from "react"
import Link from "next/link"
import type { AssetRef, CmsCollectionFile, CmsItem } from "@/lib/types"

function isAssetRef(val: unknown): val is AssetRef {
  return (
    typeof val === "object" &&
    val !== null &&
    "sourceUrl" in val &&
    "kind" in val
  )
}

export function CmsItemDataBanner({
  collection,
  item,
  resolvedFields,
}: {
  collection: CmsCollectionFile
  item: CmsItem
  resolvedFields: Record<string, unknown>
}) {
  return (
    <section
      style={{
        maxWidth: 960,
        margin: "32px auto",
        padding: "24px",
        borderRadius: 12,
        border: "1px solid rgba(128,128,128,0.25)",
        background: "rgba(128,128,128,0.06)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div>
          <span style={{ fontSize: 12, opacity: 0.7, textTransform: "uppercase" }}>
            CMS · {collection.name}
          </span>
          <h2 style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
            {String(resolvedFields.title ?? resolvedFields.name ?? item.slug)}
          </h2>
        </div>
        <Link
          href={\`/cms/\${collection.slug}\`}
          style={{
            fontSize: 13,
            padding: "6px 12px",
            borderRadius: 8,
            border: "1px solid rgba(128,128,128,0.3)",
            textDecoration: "none",
          }}
        >
          All {collection.name}
        </Link>
      </div>

      <dl
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(140px, 220px) 1fr",
          gap: "12px 20px",
          alignItems: "start",
        }}
      >
        {collection.fields
          .filter((f) => f.type !== "divider")
          .map((field) => {
            const val = resolvedFields[field.key]
            return (
              <React.Fragment key={field.id}>
                <dt style={{ fontWeight: 600, fontSize: 13, opacity: 0.75 }}>
                  {field.name}
                </dt>
                <dd style={{ margin: 0, fontSize: 14, overflowWrap: "anywhere" }}>
                  {renderFieldValue(field.type, val)}
                </dd>
              </React.Fragment>
            )
          })}
      </dl>
    </section>
  )
}

function renderFieldValue(type: string, val: unknown): React.ReactNode {
  if (val === null || val === undefined || val === "") {
    return <span style={{ opacity: 0.45 }}>—</span>
  }
  if (type === "image" && isAssetRef(val)) {
    const src = val.localPath || val.sourceUrl
    return (
      <img
        src={src}
        alt={val.altText ?? ""}
        style={{ maxWidth: 320, maxHeight: 220, borderRadius: 8, objectFit: "cover" }}
      />
    )
  }
  if (type === "file" && isAssetRef(val)) {
    const href = val.localPath || val.sourceUrl
    return (
      <a href={href} target="_blank" rel="noreferrer">
        Download file ({val.extension ?? "file"})
      </a>
    )
  }
  if (type === "formattedText" && typeof val === "string") {
    return <div className="framer-rich-text" dangerouslySetInnerHTML={{ __html: val }} />
  }
  if (type === "boolean") {
    return val ? "Yes" : "No"
  }
  if (typeof val === "object") {
    return (
      <pre style={{ margin: 0, fontSize: 12, whiteSpace: "pre-wrap" }}>
        {JSON.stringify(val, null, 2)}
      </pre>
    )
  }
  return String(val)
}
`
}

export function generateCmsExplorerPages(): Record<string, string> {
  return {
    "src/app/cms/page.tsx": `import Link from "next/link"
import { getCollectionsManifest } from "@/lib/cms"

export default function CmsIndexPage() {
  const collections = getCollectionsManifest()

  return (
    <main style={{ maxWidth: 920, margin: "0 auto", padding: "48px 24px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 700 }}>Exported CMS Data (JSON)</h1>
          <p style={{ opacity: 0.7, marginTop: 6 }}>
            Backed by local JSON files in <code>data/cms/*.json</code>
          </p>
        </div>
        <Link href="/" style={{ textDecoration: "underline" }}>
          ← Back to Home
        </Link>
      </div>

      {collections.length === 0 ? (
        <p style={{ opacity: 0.7 }}>No CMS collections were found in this Framer project.</p>
      ) : (
        <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
          {collections.map((col) => (
            <Link
              key={col.id}
              href={\`/cms/\${col.slug}\`}
              style={{
                display: "block",
                padding: 20,
                borderRadius: 12,
                border: "1px solid rgba(128,128,128,0.25)",
                textDecoration: "none",
              }}
            >
              <h2 style={{ fontSize: 18, fontWeight: 600 }}>{col.name}</h2>
              <p style={{ fontSize: 13, opacity: 0.7, marginTop: 6 }}>
                {col.itemCount} items · {col.fields.length} fields
              </p>
              <code style={{ fontSize: 12, opacity: 0.6, display: "block", marginTop: 8 }}>
                {col.file}
              </code>
            </Link>
          ))}
        </div>
      )}
    </main>
  )
}
`,
    "src/app/cms/[collection]/page.tsx": `import Link from "next/link"
import { notFound } from "next/navigation"
import { getCollection, getCollectionsManifest, getCollectionItems } from "@/lib/cms"

export function generateStaticParams() {
  return getCollectionsManifest().map((c) => ({ collection: c.slug }))
}

export default async function CmsCollectionPage({
  params,
}: {
  params: Promise<{ collection: string }>
}) {
  const { collection: collectionSlug } = await params
  const collection = getCollection(collectionSlug)
  if (!collection) notFound()

  const items = getCollectionItems(collection.slug, { includeDrafts: true })

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: "48px 24px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <Link href="/cms" style={{ fontSize: 13, opacity: 0.7 }}>
            ← All Collections
          </Link>
          <h1 style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>{collection.name}</h1>
          <p style={{ opacity: 0.7, fontSize: 13 }}>
            Source: <code>data/cms/{collection.slug}.json</code> ({items.length} items)
          </p>
        </div>
        <a
          href={\`/api/cms/\${collection.slug}\`}
          target="_blank"
          rel="noreferrer"
          style={{ fontSize: 13, textDecoration: "underline" }}
        >
          View Raw JSON ↗
        </a>
      </div>

      <div style={{ display: "grid", gap: 12 }}>
        {items.map((item) => {
          const title = String(
            item.fields.title ?? item.fields.name ?? item.slug,
          )
          return (
            <Link
              key={item.id}
              href={\`/cms/\${collection.slug}/\${item.slug}\`}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: 16,
                borderRadius: 10,
                border: "1px solid rgba(128,128,128,0.22)",
                textDecoration: "none",
              }}
            >
              <div>
                <div style={{ fontWeight: 600 }}>{title}</div>
                <div style={{ fontSize: 12, opacity: 0.65 }}>/{item.slug}</div>
              </div>
              {item.draft && (
                <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 99, background: "rgba(234,179,8,0.2)" }}>
                  Draft
                </span>
              )}
            </Link>
          )
        })}
      </div>
    </main>
  )
}
`,
    "src/app/cms/[collection]/[slug]/page.tsx": `import Link from "next/link"
import { notFound } from "next/navigation"
import { CmsItemDataBanner } from "@/components/CmsDetailFallback"
import {
  getCollection,
  getCollectionsManifest,
  getCollectionItem,
  resolveCollectionItemReferences,
} from "@/lib/cms"

export function generateStaticParams() {
  const params: Array<{ collection: string; slug: string }> = []
  for (const summary of getCollectionsManifest()) {
    const col = getCollection(summary.slug)
    if (!col) continue
    for (const item of col.items) {
      params.push({ collection: col.slug, slug: item.slug })
    }
  }
  return params
}

export default async function CmsItemDetailPage({
  params,
}: {
  params: Promise<{ collection: string; slug: string }>
}) {
  const { collection: collectionSlug, slug } = await params
  const collection = getCollection(collectionSlug)
  if (!collection) notFound()

  const item = getCollectionItem(collection.slug, slug)
  if (!item) notFound()

  const resolved = resolveCollectionItemReferences(collection, item)

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: "32px 24px" }}>
      <Link href={\`/cms/\${collection.slug}\`} style={{ fontSize: 13, opacity: 0.7 }}>
        ← Back to {collection.name}
      </Link>
      <CmsItemDataBanner
        collection={collection}
        item={item}
        resolvedFields={resolved}
      />
    </main>
  )
}
`,
    "src/app/api/cms/[collection]/route.ts": `import { NextResponse } from "next/server"
import { getCollection } from "@/lib/cms"

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ collection: string }> },
) {
  const { collection: slug } = await params
  const col = getCollection(slug)
  if (!col) {
    return NextResponse.json({ error: "Collection not found" }, { status: 404 })
  }
  return NextResponse.json(col)
}
`,
  }
}

export function generateContactApiRouteTs(): string {
  return `import fs from "node:fs"
import path from "node:path"
import { NextResponse } from "next/server"

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>
    const cleaned: Record<string, string> = {}
    for (const [k, v] of Object.entries(body ?? {})) {
      const key = k.trim()
      if (!key) continue
      const val = typeof v === "string" ? v.trim() : String(v ?? "").trim()
      if (val) cleaned[key] = val
    }

    const record = {
      id: Date.now().toString(36),
      receivedAt: new Date().toISOString(),
      fields: cleaned,
    }

    try {
      const dataDir = path.join(process.cwd(), "data")
      const outPath = path.join(dataDir, "contact-submissions.json")
      fs.mkdirSync(dataDir, { recursive: true })
      const existing = fs.existsSync(outPath)
        ? (JSON.parse(fs.readFileSync(outPath, "utf8")) as unknown[])
        : []
      existing.push(record)
      fs.writeFileSync(outPath, JSON.stringify(existing, null, 2) + "\\n")
    } catch {
      // Read-only serverless runtimes can still acknowledge submission
    }

    return NextResponse.json({ ok: true, id: record.id, receivedAt: record.receivedAt })
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid form payload" }, { status: 400 })
  }
}
`
}

export function generateFramerOverridesCss(): string {
  return `/* Reveal Framer SSR appear/scroll-animated nodes with smooth CSS transitions */
#main {
  overflow-x: clip;
}

#main iframe {
  max-width: 100%;
}

/* Keep fixed/sticky Framer navbar stacked above embedded maps & sections */
[data-framer-exported-route] > div > div > div:has(> nav),
#main nav[data-framer-name] {
  z-index: 80 !important;
}

[data-framer-appear-id]:not([data-framer-anim="pending"]),
#main [style*="opacity:0.001"]:not([data-framer-anim="pending"]),
#main [style*="opacity: 0.001"]:not([data-framer-anim="pending"]),
#main [style*="will-change:transform;opacity:0"]:not([data-framer-name="Content"]):not([data-framer-anim="pending"]),
#main [style*="will-change: transform; opacity: 0"]:not([data-framer-name="Content"]):not([data-framer-anim="pending"]),
#main [style*="opacity:0;"]:not([data-framer-name="Content"]):not([data-framer-anim="pending"]),
#main [style*="opacity: 0;"]:not([data-framer-name="Content"]):not([data-framer-anim="pending"]) {
  opacity: 1 !important;
  filter: none !important;
}

#main [data-framer-appear-id]:not([data-framer-anim="pending"]),
#main span[style*="opacity:0.001"]:not([data-framer-anim="pending"]),
#main span[style*="opacity: 0.001"]:not([data-framer-anim="pending"]),
#main [style*="will-change:transform;opacity:0"]:not([data-framer-name="Content"]):not([data-framer-anim="pending"]),
#main [style*="will-change: transform; opacity: 0"]:not([data-framer-name="Content"]):not([data-framer-anim="pending"]),
#main [style*="opacity:0;"]:not([data-framer-name="Content"]):not([data-framer-anim="pending"]),
#main [style*="opacity: 0;"]:not([data-framer-name="Content"]):not([data-framer-anim="pending"]) {
  transform: none !important;
}

#main [data-framer-anim="pending"] {
  opacity: 0 !important;
  transform: translateY(20px) !important;
  transition: opacity 0.6s cubic-bezier(0.16, 1, 0.3, 1),
    transform 0.6s cubic-bezier(0.16, 1, 0.3, 1),
    filter 0.6s cubic-bezier(0.16, 1, 0.3, 1) !important;
}

#main [data-framer-anim="visible"] {
  opacity: 1 !important;
  transform: none !important;
  filter: none !important;
  transition: opacity 0.6s cubic-bezier(0.16, 1, 0.3, 1),
    transform 0.6s cubic-bezier(0.16, 1, 0.3, 1),
    filter 0.6s cubic-bezier(0.16, 1, 0.3, 1) !important;
}

@keyframes framerFadeUpIn {
  0% {
    opacity: 0;
    transform: translateY(14px);
  }
  100% {
    opacity: 1;
    transform: none;
  }
}

.framer-appear-enter {
  animation: framerFadeUpIn 0.6s cubic-bezier(0.16, 1, 0.3, 1) both;
}

/* Smooth hover & interactive card/button transitions */
#main a[href],
#main button,
#main [data-nested-link][href] {
  transition: opacity 0.22s ease, transform 0.28s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.28s ease, filter 0.25s ease, background-color 0.22s ease;
}

#main a[href]:has(h6),
#main a[href]:has(h5),
#main a[href]:has(h4),
#main a[href]:has([data-nested-link]) {
  transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.32s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.25s ease;
}

#main a[href]:has(h6):hover,
#main a[href]:has(h5):hover,
#main a[href]:has(h4):hover,
#main a[href]:has([data-nested-link]):hover {
  transform: translateY(-4px);
}

#main a[href] figure img,
#main a[href]:has(h6) img,
#main a[href]:has(h5) img,
#main a[href]:has(h4) img,
#main [data-framer-name*="Card" i] img {
  transition: transform 0.48s cubic-bezier(0.22, 1, 0.36, 1), filter 0.35s ease;
}

#main a[href]:hover figure img,
#main a[href]:has(h6):hover img,
#main a[href]:has(h5):hover img,
#main a[href]:has(h4):hover img,
#main [data-framer-name*="Card" i]:hover img {
  transform: scale(1.04);
}

#main a[data-framer-name*="Menu Item" i]:hover,
#main button:hover {
  opacity: 0.85;
}

#main [data-nested-link][href] {
  cursor: pointer;
}

#main [data-nested-link][href]:hover {
  opacity: 0.78;
}

/* Smooth FAQ accordion transitions */
#main [data-framer-name="Open"] > [data-framer-name="Title"],
#main [data-framer-name="Closed"] > [data-framer-name="Title"] {
  cursor: pointer;
}

#main [data-framer-name="Open"] > [data-framer-name="Content"],
#main [data-framer-name="Closed"] > [data-framer-name="Content"] {
  transition: opacity 0.28s ease;
}

#main section ul li > div[style*="visibility:hidden"],
#main section ul li > div[style*="visibility: hidden"] {
  visibility: visible !important;
}

#__framer-badge-container {
  display: none !important;
}

.framer-ticker-active {
  will-change: transform;
}
`
}

export function generateFramerPublishedPageTsx(): string {
  return `"use client"

import React, { memo, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import type { RenderedPageData } from "@/lib/types"
import siteRoutesData from "@/lib/siteRoutes.json"

interface NavMenuItem {
  label: string
  href: string
  external?: boolean
}

interface DropdownMenuState {
  title: string
  left: number
  top: number
  width?: number
  items: NavMenuItem[]
}

const StaticHtml = memo(function StaticHtml({ html }: { html: string }) {
  const markup = useMemo(() => ({ __html: html }), [html])
  return <div suppressHydrationWarning dangerouslySetInnerHTML={markup} />
})

function extractCleanNavLabel(el: Element): string {
  const primaryText = el.querySelector('[data-framer-name="1"]')
  const raw = (primaryText?.textContent || el.textContent || "").replace(/\\s+/g, " ").trim()
  return raw
}

function buildRouteLabel(routePath: string): string {
  const seg = routePath.split("/").filter(Boolean).pop() || "Home"
  return seg
    .split("-")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ")
}

export function FramerPublishedPage({ page }: { page: RenderedPageData }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const dropdownTimerRef = useRef<number | null>(null)
  const router = useRouter()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mobileLinks, setMobileLinks] = useState<NavMenuItem[]>([])
  const [desktopDropdown, setDesktopDropdown] = useState<DropdownMenuState | null>(null)
  const [categoryDropdown, setCategoryDropdown] = useState<DropdownMenuState | null>(null)
  const [whatsappMenu, setWhatsappMenu] = useState<DropdownMenuState | null>(null)

  useEffect(() => {
    setMobileMenuOpen(false)
    setDesktopDropdown(null)
    setCategoryDropdown(null)
    setWhatsappMenu(null)
  }, [page.routePath])

  useEffect(() => {
    const root = containerRef.current
    if (!root) return
    const cleanups: Array<() => void> = []
    const availableRoutes = new Set<string>(Array.isArray(siteRoutesData) ? siteRoutesData : [])

    // 0. Repair Framer nested links (promote deepest real href, fix malformed mailto/tel, remove <noscript>)
    root.querySelectorAll("noscript").forEach((ns) => ns.remove())
    root.querySelectorAll('input[name="framer-noscript"]').forEach((inp) => inp.remove())

    root.querySelectorAll("a[href]").forEach((anchor) => {
      const a = anchor as HTMLAnchorElement
      const outerHref = (a.getAttribute("href") || "").trim()
      const visibleText = extractCleanNavLabel(a)

      // Fix malformed email URLs like https://user@domain.tld
      if (/^https?:\\/\\/[^/\\s]+@[^/\\s]+\\.[^/\\s]+$/i.test(outerHref)) {
        a.setAttribute("href", "mailto:" + outerHref.replace(/^https?:\\/\\//i, ""))
      }

      // Promote deepest meaningful [data-nested-link][href] onto outer <a> and remove duplicate nested links
      const nestedEls = Array.from(a.querySelectorAll("[data-nested-link]")) as HTMLElement[]
      if (nestedEls.length > 0) {
        let bestHref: string | null = null
        for (const ne of nestedEls) {
          const nh = (ne.getAttribute("href") || "").trim()
          if (!nh) continue
          if (/^https?:\\/\\/[^/\\s]+@[^/\\s]+\\.[^/\\s]+$/i.test(nh)) {
            bestHref = "mailto:" + nh.replace(/^https?:\\/\\//i, "")
          } else if (nh.startsWith("/") && nh !== "/") {
            bestHref = nh
          } else if (!bestHref && !nh.startsWith("tel:") && nh !== "/") {
            bestHref = nh
          }
        }
        if (bestHref && (outerHref === "/" || outerHref.includes("letsdesign@") || outerHref.startsWith("tel:") || outerHref.includes("remixframer"))) {
          a.setAttribute("href", bestHref)
          if (bestHref.startsWith("/")) {
            a.removeAttribute("target")
          }
        }
        for (const ne of nestedEls) {
          ne.removeAttribute("href")
          ne.removeAttribute("data-nested-link")
          ne.removeAttribute("role")
        }
      }

      // Sync anchor href when visible text explicitly displays an email address or +91 phone number
      const currentHref = (a.getAttribute("href") || "").trim()
      const emailMatch = visibleText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}/)
      if (emailMatch && (currentHref.startsWith("mailto:") || currentHref.startsWith("tel:") || currentHref.includes("@"))) {
        a.setAttribute("href", "mailto:" + emailMatch[0])
        a.removeAttribute("target")
      }
      const phoneMatch = visibleText.match(/\\+91[-\\s]?[0-9\\s-]{8,14}/)
      if (phoneMatch && currentHref.startsWith("tel:")) {
        a.setAttribute("href", "tel:" + phoneMatch[0].replace(/\\s+/g, ""))
      }
    })

    // Wire standalone styled "Book Consultation" CTA blocks that lack a parent <a> or submit button
    if (availableRoutes.has("/contact")) {
      root.querySelectorAll('[data-framer-name="Book Consultation"]').forEach((cta) => {
        if (cta.closest("a") || cta.closest("button") || cta.closest("form")) return
        const clickBox = (cta.parentElement as HTMLElement | null) || (cta as HTMLElement)
        clickBox.style.cursor = "pointer"
        clickBox.setAttribute("role", "link")
        clickBox.setAttribute("tabindex", "0")
        const onBookClick = (ev: Event) => {
          ev.preventDefault()
          ev.stopPropagation()
          router.push("/contact")
        }
        clickBox.addEventListener("click", onBookClick)
        cleanups.push(() => clickBox.removeEventListener("click", onBookClick))
      })
    }

    // 1. Intercept internal links (<a> and Framer [data-nested-link][href]) for SPA navigation
    const handleLinkClick = (e: MouseEvent) => {
      const targetEl = e.target as HTMLElement | null
      if (!targetEl) return

      const nested = targetEl.closest("[data-nested-link][href]") as HTMLElement | null
      if (nested) {
        const nestedHref = nested.getAttribute("href")
        if (
          nestedHref &&
          nestedHref.startsWith("/") &&
          !nestedHref.startsWith("//") &&
          !e.metaKey &&
          !e.ctrlKey &&
          !e.shiftKey &&
          !e.altKey
        ) {
          e.preventDefault()
          e.stopPropagation()
          router.push(nestedHref)
          return
        }
      }

      const anchor = targetEl.closest("a") as HTMLAnchorElement | null
      if (!anchor) return
      const href = anchor.getAttribute("href")
      if (!href) return
      if (
        href.startsWith("/") &&
        !href.startsWith("//") &&
        anchor.target !== "_blank" &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.shiftKey &&
        !e.altKey
      ) {
        e.preventDefault()
        router.push(href)
      }
    }
    root.addEventListener("click", handleLinkClick)
    cleanups.push(() => root.removeEventListener("click", handleLinkClick))

    // 2. Scroll-triggered & appear animations for [data-framer-appear-id] and will-change/opacity:0 containers
    const animSelector = [
      "[data-framer-appear-id]",
      '[style*="will-change:transform;opacity:0"]',
      '[style*="will-change: transform; opacity: 0"]',
      '[style*="will-change:transform;opacity:0.001"]',
      '[style*="will-change: transform; opacity: 0.001"]',
    ].join(", ")

    const rawAnimNodes = Array.from(root.querySelectorAll(animSelector)) as HTMLElement[]
    const animEls = rawAnimNodes.filter(
      (el) => el.getAttribute("data-framer-name") !== "Content",
    )

    if (animEls.length > 0 && typeof window !== "undefined") {
      const foldY = window.innerHeight * 0.96
      const belowFold: HTMLElement[] = []

      for (const el of animEls) {
        const rect = el.getBoundingClientRect()
        if (rect.height === 0 || rect.top <= foldY) {
          el.setAttribute("data-framer-anim", "visible")
          if (rect.height > 0 && rect.top >= 0) {
            el.classList.add("framer-appear-enter")
          }
        } else {
          el.setAttribute("data-framer-anim", "pending")
          belowFold.push(el)
        }
      }

      const revealVisible = () => {
        const limit = window.innerHeight * 1.08
        for (const el of belowFold) {
          if (el.getAttribute("data-framer-anim") === "pending") {
            const r = el.getBoundingClientRect()
            if (r.height > 0 && r.top <= limit) {
              el.setAttribute("data-framer-anim", "visible")
            }
          }
        }
      }

      if (belowFold.length > 0 && "IntersectionObserver" in window) {
        const io = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting) {
                const el = entry.target as HTMLElement
                el.setAttribute("data-framer-anim", "visible")
                io.unobserve(el)
              }
            }
          },
          { threshold: 0.01, rootMargin: "60px 0px 60px 0px" },
        )
        belowFold.forEach((el) => io.observe(el))
        window.addEventListener("scroll", revealVisible, { passive: true })
        const safetyTimer = window.setTimeout(revealVisible, 1200)
        cleanups.push(() => {
          io.disconnect()
          window.removeEventListener("scroll", revealVisible)
          window.clearTimeout(safetyTimer)
        })
      } else {
        belowFold.forEach((el) => el.setAttribute("data-framer-anim", "visible"))
      }
    }

    // 3. Hydrate Counters with smooth IntersectionObserver count-up
    const counterTargets = page.counters ?? []
    if (counterTargets.length > 0) {
      const counterEls = Array.from(
        root.querySelectorAll('div[style*="gap:1px"][style*="flex-direction:row"]'),
      ) as HTMLElement[]

      const counterBindings: Array<{
        el: HTMLElement
        numSpan: HTMLElement
        start: number
        end: number
      }> = []

      let targetIdx = 0
      for (const el of counterEls) {
        const spans = el.querySelectorAll("span")
        const numSpan = spans[0] as HTMLElement | undefined
        if (!numSpan) continue
        const rawText = (numSpan.textContent || "").trim()
        if (!/^\\d+$/.test(rawText)) continue
        const target = counterTargets[targetIdx % counterTargets.length]
        if (!target) break
        targetIdx += 1

        const suffixText = (spans[1]?.textContent || "").trim()
        if (target.suffix && spans[1] && suffixText !== target.suffix.trim()) {
          spans[1].textContent = target.suffix
        }
        counterBindings.push({
          el,
          numSpan,
          start: Number.isFinite(target.start) ? target.start : 0,
          end: target.end,
        })
      }

      const animateCounter = (
        numSpan: HTMLElement,
        startVal: number,
        endVal: number,
      ) => {
        const duration = 1100
        const t0 = performance.now()
        const step = (now: number) => {
          const progress = Math.min((now - t0) / duration, 1)
          const eased = 1 - Math.pow(1 - progress, 3)
          const value = Math.round(startVal + (endVal - startVal) * eased)
          numSpan.textContent = String(value)
          if (progress < 1) {
            requestAnimationFrame(step)
          } else {
            numSpan.textContent = String(endVal)
          }
        }
        requestAnimationFrame(step)
      }

      if (counterBindings.length > 0 && "IntersectionObserver" in window) {
        const started = new Set<HTMLElement>()
        const startBinding = (binding: (typeof counterBindings)[number]) => {
          if (started.has(binding.el)) return
          started.add(binding.el)
          animateCounter(binding.numSpan, binding.start, binding.end)
        }
        const counterIo = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (!entry.isIntersecting) continue
              const binding = counterBindings.find((b) => b.el === entry.target)
              if (binding) {
                startBinding(binding)
                counterIo.unobserve(binding.el)
              }
            }
          },
          { threshold: 0.05 },
        )
        counterBindings.forEach((b) => {
          const r = b.el.getBoundingClientRect()
          if (b.el.offsetParent !== null && r.top < window.innerHeight && r.bottom > 0) {
            startBinding(b)
          } else {
            counterIo.observe(b.el)
          }
        })
        cleanups.push(() => counterIo.disconnect())
      } else {
        counterBindings.forEach((b) => {
          b.numSpan.textContent = String(b.end)
        })
      }
    }

    // 4. Activate seamless infinite marquee on ALL Framer Ticker sections (supports left & right directions)
    root.querySelectorAll("section").forEach((section) => {
      const ul = section.querySelector("ul") as HTMLUListElement | null
      if (!ul || ul.closest('[data-framer-component-type="RichTextContainer"]')) return

      const secStyle = section.getAttribute("style") || ""
      const rawUlStyle = ul.getAttribute("style") || ""
      const hasExistingClones = Boolean(ul.querySelector('li[aria-hidden="true"]'))
      const hasSlideshowControls = Boolean(
        section.querySelector('button[aria-label*="Prev" i], button[aria-label*="Next" i], [aria-label*="Slideshow" i]'),
      )
      const isTicker =
        !hasSlideshowControls &&
        (hasExistingClones ||
          secStyle.includes("mask-image") ||
          (section.style.overflow === "hidden" && rawUlStyle.includes("translateX")))

      if (!isTicker) return

      section.style.opacity = "1"
      ul.classList.add("framer-ticker-active")

      const isRightDir =
        /(?:translateX|translate3d)\\(\\s*0(?:px)?\\s*[,)]/i.test(rawUlStyle) ||
        Boolean(ul.closest('[data-framer-name*="right" i]'))

      ul.style.width = "max-content"
      ul.style.maxWidth = "none"
      ul.style.willChange = "transform"
      ul.style.transform = "none"

      const origLis = Array.from(ul.children).filter(
        (li) => li.tagName === "LI" && li.getAttribute("aria-hidden") !== "true",
      ) as HTMLElement[]
      if (origLis.length === 0) return

      for (const li of origLis) {
        li.style.flexShrink = "0"
      }

      const appendCloneBatch = (): HTMLElement[] => {
        const batch: HTMLElement[] = []
        for (const orig of origLis) {
          const clone = orig.cloneNode(true) as HTMLElement
          clone.setAttribute("aria-hidden", "true")
          clone.style.flexShrink = "0"
          clone.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"))
          ul.appendChild(clone)
          batch.push(clone)
        }
        return batch
      }

      let firstClone = ul.querySelector('li[aria-hidden="true"]') as HTMLElement | null
      if (!firstClone) {
        const batch = appendCloneBatch()
        firstClone = batch[0] || null
      }

      let activeAnim: Animation | null = null
      let extraCloned = false

      const startMarquee = () => {
        if (!firstClone || section.offsetParent === null) return
        const stepDist = firstClone.offsetLeft - origLis[0].offsetLeft
        if (stepDist <= 0) return

        if (!extraCloned && stepDist < (section.clientWidth || 1280) + 400) {
          extraCloned = true
          appendCloneBatch()
        }

        if (activeAnim) activeAnim.cancel()
        const fromTransform = isRightDir ? "translateX(-" + stepDist + "px)" : "translateX(0px)"
        const toTransform = isRightDir ? "translateX(0px)" : "translateX(-" + stepDist + "px)"
        const speedPxPerSec = 90
        const durationMs = Math.max(5000, Math.round((stepDist / speedPxPerSec) * 1000))

        if (typeof ul.animate === "function") {
          activeAnim = ul.animate(
            [{ transform: fromTransform }, { transform: toTransform }],
            {
              duration: durationMs,
              iterations: Infinity,
              easing: "linear",
              delay: isRightDir ? -Math.round(durationMs * 0.42) : 0,
            },
          )
        }
      }

      const rafId = window.requestAnimationFrame(() => startMarquee())
      let ro: ResizeObserver | null = null
      if (typeof ResizeObserver !== "undefined") {
        ro = new ResizeObserver(() => startMarquee())
        ro.observe(section)
      }

      cleanups.push(() => {
        window.cancelAnimationFrame(rafId)
        ro?.disconnect()
        activeAnim?.cancel()
      })
    })

    // 5. Activate Slideshow auto-play & arrow controls ONLY on actual Framer Slideshow <section>s (never RichText bullets)
    root.querySelectorAll("section").forEach((section) => {
      const ul = section.querySelector("ul")
      if (!ul || ul.classList.contains("framer-ticker-active")) return
      if (ul.closest('[data-framer-component-type="RichTextContainer"]')) return
      const isFramerSlideshow =
        section.style.listStyleType === "none" ||
        ul.style.userSelect === "none" ||
        Boolean(section.querySelector('button[aria-label*="Prev" i], button[aria-label*="Next" i], [aria-label*="Slideshow" i]'))
      if (!isFramerSlideshow) return

      const slides = Array.from(ul.children) as HTMLElement[]
      if (slides.length <= 1) return

      slides.forEach((li) => {
        li.style.display = "block"
        li.style.flex = "0 0 100%"
        li.style.width = "100%"
        li.style.height = "100%"
        const inner = li.firstElementChild as HTMLElement | null
        if (inner) inner.style.visibility = "visible"
      })
      ul.style.display = "flex"
      ul.style.flexDirection = "row"
      ul.style.overflowX = "hidden"
      ul.style.scrollBehavior = "smooth"

      let index = 0
      const goTo = (nextIdx: number) => {
        index = ((nextIdx % slides.length) + slides.length) % slides.length
        const targetSlide = slides[index]
        if (targetSlide) {
          ul.scrollTo({ left: targetSlide.offsetLeft, behavior: "smooth" })
        }
      }

      const prevBtn = section.querySelector(
        'button[aria-label*="Prev" i], button[aria-label*="previous" i]',
      )
      const nextBtn = section.querySelector('button[aria-label*="Next" i]')
      const onPrev = () => goTo(index - 1)
      const onNext = () => goTo(index + 1)
      prevBtn?.addEventListener("click", onPrev)
      nextBtn?.addEventListener("click", onNext)

      const timer = window.setInterval(() => goTo(index + 1), 4000)
      cleanups.push(() => {
        window.clearInterval(timer)
        prevBtn?.removeEventListener("click", onPrev)
        nextBtn?.removeEventListener("click", onNext)
      })
    })

    // 6. Activate interactive FAQ accordions ([data-framer-name="Open"|"Closed"] with Title + Content)
    const faqItems = Array.from(
      root.querySelectorAll('[data-framer-name="Open"], [data-framer-name="Closed"]'),
    ) as HTMLElement[]
    for (const item of faqItems) {
      const titleEl = item.querySelector('[data-framer-name="Title"]') as HTMLElement | null
      const contentEl = item.querySelector('[data-framer-name="Content"]') as HTMLElement | null
      if (!titleEl || !contentEl) continue

      const iconBox = titleEl.lastElementChild as HTMLElement | null
      if (iconBox && !iconBox.querySelector("svg") && !(iconBox.textContent || "").trim()) {
        iconBox.innerHTML =
          '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block;color:rgb(16,16,20)"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>'
        iconBox.style.display = "flex"
        iconBox.style.alignItems = "center"
        iconBox.style.justifyContent = "center"
        iconBox.style.transition = "transform 0.25s ease"
      }

      const syncFaqState = (open: boolean) => {
        item.setAttribute("data-framer-name", open ? "Open" : "Closed")
        item.setAttribute("aria-expanded", open ? "true" : "false")
        if (open) {
          item.classList.remove("framer-v-1ld8a1p")
          contentEl.style.opacity = "1"
          contentEl.style.position = "relative"
          contentEl.style.top = "auto"
          contentEl.style.left = "auto"
          contentEl.style.right = "auto"
          contentEl.style.pointerEvents = "auto"
        } else {
          item.classList.add("framer-v-1ld8a1p")
          contentEl.style.opacity = "0"
          contentEl.style.position = "absolute"
          contentEl.style.pointerEvents = "none"
        }
        if (iconBox) {
          iconBox.style.transform = open ? "rotate(45deg)" : "none"
        }
      }

      syncFaqState(item.getAttribute("data-framer-name") === "Open")

      const onToggleFaq = (e: Event) => {
        const tgt = e.target as HTMLElement | null
        if (tgt && contentEl.contains(tgt) && item.getAttribute("data-framer-name") === "Open") {
          return
        }
        e.preventDefault()
        e.stopPropagation()
        const currentlyOpen = item.getAttribute("data-framer-name") === "Open"
        syncFaqState(!currentlyOpen)
      }
      item.addEventListener("click", onToggleFaq)
      cleanups.push(() => item.removeEventListener("click", onToggleFaq))
    }

    // 7. Activate Desktop Header Dropdowns ("About" / "Our Work") & Clean Mobile Hamburger Menu
    const aboutCandidates: NavMenuItem[] = [
      { label: "Vision & Mission", href: "/vision-mission" },
      { label: "Leadership", href: "/leadership" },
      { label: "Overview", href: "/overview" },
      { label: "FAQ", href: "/faq" },
      { label: "Partner With Us", href: "/partner-with-us" },
    ].filter((it) => availableRoutes.has(it.href))

    const workCandidates: NavMenuItem[] = [
      { label: "Healthcare", href: "/healthcare" },
      { label: "Sports", href: "/sports" },
      { label: "Academic Support", href: "/academic-support" },
      { label: "Skills Enhancement", href: "/skills-enhancement" },
      { label: "Research", href: "/research" },
      { label: "Infrastructure", href: "/infrastructure" },
      { label: "Community Engagement", href: "/community-engagement" },
    ].filter((it) => availableRoutes.has(it.href))

    const topNavAnchors = Array.from(
      root.querySelectorAll('[data-framer-name="Menu"] a[href], nav a[href]'),
    ).filter((el) => !el.closest("footer")) as HTMLAnchorElement[]

    const scheduleCloseDropdown = () => {
      if (dropdownTimerRef.current) window.clearTimeout(dropdownTimerRef.current)
      dropdownTimerRef.current = window.setTimeout(() => setDesktopDropdown(null), 220)
    }
    const cancelCloseDropdown = () => {
      if (dropdownTimerRef.current) {
        window.clearTimeout(dropdownTimerRef.current)
        dropdownTimerRef.current = null
      }
    }

    for (const navA of topNavAnchors) {
      const text = extractCleanNavLabel(navA).toLowerCase()
      const items =
        text === "about" || text === "about us"
          ? aboutCandidates
          : text === "our work" || text === "work" || text === "initiatives"
            ? workCandidates
            : []
      if (items.length <= 1) continue

      const onEnter = () => {
        cancelCloseDropdown()
        const rect = navA.getBoundingClientRect()
        if (rect.width === 0 || rect.height === 0) return
        setDesktopDropdown({
          title: extractCleanNavLabel(navA),
          left: Math.max(12, Math.min(rect.left, window.innerWidth - 250)),
          top: rect.bottom + 8,
          items,
        })
      }
      const onLeave = () => scheduleCloseDropdown()
      navA.addEventListener("mouseenter", onEnter)
      navA.addEventListener("focus", onEnter)
      navA.addEventListener("mouseleave", onLeave)
      cleanups.push(() => {
        navA.removeEventListener("mouseenter", onEnter)
        navA.removeEventListener("focus", onEnter)
        navA.removeEventListener("mouseleave", onLeave)
      })
    }

    const hamburgers = Array.from(
      root.querySelectorAll('button[data-framer-name="Hamburger"]'),
    ) as HTMLElement[]
    if (hamburgers.length > 0) {
      const seen = new Set<string>()
      const collected: NavMenuItem[] = []
      const headerAnchors = Array.from(
        root.querySelectorAll('nav a[href], [data-framer-name="Menu"] a[href]'),
      ).filter((el) => !el.closest("footer")) as HTMLAnchorElement[]

      for (const a of headerAnchors) {
        const href = a.getAttribute("href") || ""
        const label = extractCleanNavLabel(a)
        const key = label + "|" + href
        if (!href || !label || seen.has(key)) continue
        seen.add(key)
        collected.push({
          label,
          href,
          external: href.startsWith("http://") || href.startsWith("https://"),
        })
      }

      // Append sub-pages not directly linked in desktop top bar (e.g., Leadership, Sports, Skills, etc.)
      for (const extra of [...aboutCandidates, ...workCandidates]) {
        if (!collected.some((c) => c.href === extra.href)) {
          collected.push(extra)
        }
      }
      if (collected.length === 0) {
        for (const r of Array.from(availableRoutes).slice(0, 12)) {
          if (r === "/404") continue
          collected.push({ label: buildRouteLabel(r), href: r })
        }
      }
      setMobileLinks(collected)

      const onHamburgerClick = (e: Event) => {
        e.preventDefault()
        e.stopPropagation()
        setMobileMenuOpen((prev) => !prev)
      }
      for (const btn of hamburgers) {
        btn.addEventListener("click", onHamburgerClick)
        cleanups.push(() => btn.removeEventListener("click", onHamburgerClick))
      }
    }

    // 8. Wire Framer <form> submissions cleanly to /api/contact with inline feedback
    const forms = Array.from(root.querySelectorAll("form")) as HTMLFormElement[]
    for (const form of forms) {
      const onSubmit = async (e: SubmitEvent) => {
        e.preventDefault()
        e.stopPropagation()

        const payload: Record<string, string> = {}
        const fields = Array.from(
          form.querySelectorAll("input, textarea, select"),
        ) as Array<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>

        for (const field of fields) {
          if (
            field.getAttribute("aria-hidden") === "true" ||
            field.getAttribute("tabindex") === "-1" ||
            !field.name
          ) {
            continue
          }
          if (field instanceof HTMLInputElement && field.type === "checkbox") {
            payload[field.name.trim()] = field.checked ? "yes" : "no"
          } else {
            payload[field.name.trim()] = field.value.trim()
          }
        }

        const submitBtn = form.querySelector('button[type="submit"]') as HTMLButtonElement | null
        const prevBtnDisabled = submitBtn?.disabled ?? false
        if (submitBtn) submitBtn.disabled = true

        let statusBox = form.querySelector('[data-framer-form-status="true"]') as HTMLElement | null
        if (!statusBox) {
          statusBox = document.createElement("div")
          statusBox.setAttribute("data-framer-form-status", "true")
          statusBox.style.marginTop = "12px"
          statusBox.style.padding = "12px 14px"
          statusBox.style.borderRadius = "10px"
          statusBox.style.fontSize = "14px"
          statusBox.style.fontWeight = "600"
          form.appendChild(statusBox)
        }
        statusBox.textContent = "Submitting your message..."
        statusBox.style.backgroundColor = "rgba(15, 23, 42, 0.06)"
        statusBox.style.color = "#0f172a"

        try {
          const resp = await fetch("/api/contact", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
          if (!resp.ok) throw new Error("Request failed")
          form.reset()
          statusBox.textContent = "Thank you! Your message has been submitted successfully."
          statusBox.style.backgroundColor = "rgba(16, 185, 129, 0.14)"
          statusBox.style.color = "#065f46"
        } catch {
          statusBox.textContent = "Could not submit form right now. Please try again."
          statusBox.style.backgroundColor = "rgba(239, 68, 68, 0.12)"
          statusBox.style.color = "#991b1b"
        } finally {
          if (submitBtn) submitBtn.disabled = prevBtnDisabled
        }
      }

      form.addEventListener("submit", onSubmit)
      cleanups.push(() => form.removeEventListener("submit", onSubmit))
    }

    // 9. Activate Story / Category Filter DropDown menu buttons (e.g. "Skills Enhancement" -> sibling /.../stories pages)
    const preferredOrder = [
      "/healthcare/stories",
      "/sports/stories",
      "/skills-enhancement/stories",
      "/research/stories",
      "/academic-support/stories",
      "/infrastructure/stories",
      "/community-engagement/stories",
    ]
    const labelOverrides: Record<string, string> = {
      "/healthcare/stories": "Healthcare",
      "/sports/stories": "Sports",
      "/skills-enhancement/stories": "Skill Enhancement",
      "/research/stories": "Research",
      "/academic-support/stories": "Academic Support",
      "/infrastructure/stories": "Infrastructure",
      "/community-engagement/stories": "Community Engagement",
    }
    const allStoryRoutes = Array.from(availableRoutes).filter(
      (r) => r.endsWith("/stories") && r !== "/stories",
    )
    allStoryRoutes.sort((a, b) => {
      const ia = preferredOrder.indexOf(a)
      const ib = preferredOrder.indexOf(b)
      if (ia >= 0 && ib >= 0) return ia - ib
      if (ia >= 0) return -1
      if (ib >= 0) return 1
      return a.localeCompare(b)
    })
    const storyMenuItems: NavMenuItem[] = allStoryRoutes.map((route) => ({
      label: labelOverrides[route] || buildRouteLabel(route.replace(/\\/stories$/, "")),
      href: route,
    }))

    const ddButtons = Array.from(
      root.querySelectorAll('[data-framer-name="DropDown menu"] [tabindex="0"], [data-framer-name="DropDown menu"]'),
    ) as HTMLElement[]
    // Filter out outer container when its interactive child [tabindex="0"] is already matched
    const interactiveDdButtons = ddButtons.filter(
      (el) => el.getAttribute("tabindex") === "0" || !el.querySelector('[tabindex="0"]'),
    )

    if (interactiveDdButtons.length > 0 && storyMenuItems.length > 0) {
      const chevronSlots: HTMLElement[] = []

      for (const ddBtn of interactiveDdButtons) {
        ddBtn.style.cursor = "pointer"
        ddBtn.setAttribute("role", "button")
        ddBtn.setAttribute("aria-haspopup", "menu")
        ddBtn.setAttribute("aria-expanded", "false")

        // Inject crisp downward chevron icon into empty Framer vector slot (.framer-bj3oe7-container or display:contents)
        const emptySlot = Array.from(ddBtn.querySelectorAll("div")).find(
          (d) =>
            !d.querySelector("svg") &&
            !(d.textContent || "").trim() &&
            d.children.length === 1 &&
            d.firstElementChild?.getAttribute("style")?.includes("display:contents"),
        ) as HTMLElement | undefined

        if (emptySlot) {
          emptySlot.innerHTML =
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:block;color:rgb(17,17,17)"><polyline points="6 9 12 15 18 9"></polyline></svg>'
          emptySlot.style.display = "flex"
          emptySlot.style.alignItems = "center"
          emptySlot.style.justifyContent = "center"
          emptySlot.style.transition = "transform 0.2s ease"
          chevronSlots.push(emptySlot)
        }

        const syncChevrons = (open: boolean) => {
          ddBtn.setAttribute("aria-expanded", open ? "true" : "false")
          for (const slot of chevronSlots) {
            slot.style.transform = open ? "rotate(180deg)" : "none"
          }
        }

        const onToggleCategoryMenu = (e: Event) => {
          e.preventDefault()
          e.stopPropagation()
          const rect = ddBtn.getBoundingClientRect()
          setCategoryDropdown((prev) => {
            const nextOpen = !prev
            syncChevrons(nextOpen)
            if (!nextOpen) return null
            return {
              title: "Categories",
              left: Math.max(12, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 250) - 12)),
              top: rect.bottom + 10,
              width: Math.max(rect.width, 250),
              items: storyMenuItems,
            }
          })
        }

        ddBtn.addEventListener("click", onToggleCategoryMenu)
        cleanups.push(() => ddBtn.removeEventListener("click", onToggleCategoryMenu))
      }

      const closeCategoryDropdown = (e: Event) => {
        const tgt = e.target as HTMLElement | null
        if (tgt?.closest('[data-framer-name="DropDown menu"]') || tgt?.closest('[data-category-dropdown="true"]')) {
          return
        }
        setCategoryDropdown(null)
        for (const btn of interactiveDdButtons) btn.setAttribute("aria-expanded", "false")
        for (const slot of chevronSlots) slot.style.transform = "none"
      }
      const onKeyDownCat = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          setCategoryDropdown(null)
          for (const btn of interactiveDdButtons) btn.setAttribute("aria-expanded", "false")
          for (const slot of chevronSlots) slot.style.transform = "none"
        }
      }
      document.addEventListener("click", closeCategoryDropdown)
      document.addEventListener("keydown", onKeyDownCat)
      cleanups.push(() => {
        document.removeEventListener("click", closeCategoryDropdown)
        document.removeEventListener("keydown", onKeyDownCat)
      })
    }

    // 10. Activate multi-number WhatsApp chooser when a WhatsApp anchor carries [data-whatsapp-numbers]
    const waLinks = Array.from(root.querySelectorAll("a[data-whatsapp-numbers]")) as HTMLAnchorElement[]
    if (waLinks.length > 0) {
      for (const wa of waLinks) {
        const rawSpec = wa.getAttribute("data-whatsapp-numbers") || ""
        const waItems: NavMenuItem[] = rawSpec
          .split(",")
          .map((part) => {
            const [num, label] = part.split(":")
            const cleanNum = (num || "").replace(/[^0-9]/g, "")
            if (!cleanNum) return null
            return {
              label: "WhatsApp " + (label || "+" + cleanNum).trim(),
              href: "https://wa.me/" + cleanNum,
              external: true,
            }
          })
          .filter(Boolean) as NavMenuItem[]

        if (waItems.length <= 1) continue
        const onWaClick = (e: Event) => {
          e.preventDefault()
          e.stopPropagation()
          const rect = wa.getBoundingClientRect()
          const menuWidth = 240
          setWhatsappMenu((prev) =>
            prev
              ? null
              : {
                  title: "WhatsApp",
                  left: Math.max(12, Math.min(rect.left, window.innerWidth - menuWidth - 12)),
                  top: Math.max(12, rect.top - (waItems.length * 44 + 28)),
                  width: menuWidth,
                  items: waItems,
                },
          )
        }
        wa.addEventListener("click", onWaClick)
        cleanups.push(() => wa.removeEventListener("click", onWaClick))
      }

      const closeWa = (e: Event) => {
        const tgt = e.target as HTMLElement | null
        if (tgt?.closest("a[data-whatsapp-numbers]") || tgt?.closest('[data-whatsapp-menu="true"]')) return
        setWhatsappMenu(null)
      }
      document.addEventListener("click", closeWa)
      cleanups.push(() => document.removeEventListener("click", closeWa))
    }

    return () => {
      cleanups.forEach((fn) => fn())
    }
  }, [router, page.routePath, page.counters])

  return (
    <div ref={containerRef} suppressHydrationWarning data-framer-exported-route={page.routePath}>
      <StaticHtml html={page.bodyHtml} />
      {page.svgTemplatesHtml && <StaticHtml html={page.svgTemplatesHtml} />}

      {desktopDropdown && (
        <div
          role="menu"
          aria-label={desktopDropdown.title + " submenu"}
          onMouseEnter={() => {
            if (dropdownTimerRef.current) {
              window.clearTimeout(dropdownTimerRef.current)
              dropdownTimerRef.current = null
            }
          }}
          onMouseLeave={() => setDesktopDropdown(null)}
          style={{
            position: "fixed",
            top: desktopDropdown.top,
            left: desktopDropdown.left,
            minWidth: 230,
            zIndex: 9998,
            backgroundColor: "rgba(255, 255, 255, 0.98)",
            backdropFilter: "blur(16px)",
            borderRadius: 14,
            border: "1px solid rgba(15, 23, 42, 0.08)",
            boxShadow: "0 18px 44px rgba(15, 23, 42, 0.14)",
            padding: 8,
            display: "flex",
            flexDirection: "column",
            gap: 2,
          }}
        >
          {desktopDropdown.items.map((item) => (
            <button
              key={item.href}
              type="button"
              role="menuitem"
              onClick={() => {
                setDesktopDropdown(null)
                router.push(item.href)
              }}
              style={{
                textAlign: "left",
                background: page.routePath === item.href ? "rgba(13, 198, 255, 0.12)" : "transparent",
                border: "none",
                padding: "9px 12px",
                borderRadius: 9,
                fontWeight: page.routePath === item.href ? 700 : 500,
                color: "#09090b",
                cursor: "pointer",
                fontSize: 14,
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {categoryDropdown && (
        <div
          role="menu"
          aria-label="Category stories menu"
          data-category-dropdown="true"
          style={{
            position: "fixed",
            top: categoryDropdown.top,
            left: categoryDropdown.left,
            width: categoryDropdown.width || 250,
            zIndex: 9998,
            backgroundColor: "#ffffff",
            borderRadius: 14,
            border: "1px solid rgba(15, 23, 42, 0.08)",
            boxShadow: "0 18px 44px rgba(15, 23, 42, 0.14)",
            padding: 10,
            display: "flex",
            flexDirection: "column",
            gap: 2,
          }}
        >
          {categoryDropdown.items.map((item) => (
            <button
              key={item.href}
              type="button"
              role="menuitem"
              onClick={() => {
                setCategoryDropdown(null)
                router.push(item.href)
              }}
              style={{
                textAlign: "left",
                background: page.routePath === item.href ? "rgba(13, 198, 255, 0.12)" : "transparent",
                border: "none",
                padding: "10px 12px",
                borderRadius: 9,
                fontWeight: page.routePath === item.href ? 700 : 500,
                color: "#111111",
                cursor: "pointer",
                fontSize: 15,
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {whatsappMenu && (
        <div
          role="menu"
          aria-label="WhatsApp contacts"
          data-whatsapp-menu="true"
          style={{
            position: "fixed",
            top: whatsappMenu.top,
            left: whatsappMenu.left,
            width: whatsappMenu.width || 240,
            zIndex: 9998,
            backgroundColor: "#ffffff",
            borderRadius: 14,
            border: "1px solid rgba(15, 23, 42, 0.08)",
            boxShadow: "0 18px 44px rgba(15, 23, 42, 0.16)",
            padding: 8,
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          {whatsappMenu.items.map((item) => (
            <a
              key={item.href}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              role="menuitem"
              onClick={() => setWhatsappMenu(null)}
              style={{
                display: "block",
                padding: "9px 12px",
                borderRadius: 9,
                fontWeight: 600,
                color: "#09090b",
                textDecoration: "none",
                fontSize: 14,
              }}
            >
              {item.label}
            </a>
          ))}
        </div>
      )}

      {mobileMenuOpen && mobileLinks.length > 0 && (
        <div
          role="dialog"
          aria-label="Mobile Navigation"
          style={{
            position: "fixed",
            top: 84,
            left: 16,
            right: 16,
            maxHeight: "calc(100vh - 104px)",
            overflowY: "auto",
            zIndex: 9999,
            backgroundColor: "rgba(255, 255, 255, 0.98)",
            backdropFilter: "blur(16px)",
            borderRadius: 16,
            border: "1px solid rgba(15, 23, 42, 0.08)",
            boxShadow: "0 20px 50px rgba(15, 23, 42, 0.16)",
            padding: 16,
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          {mobileLinks.map((item) =>
            item.external ? (
              <a
                key={item.label + "-" + item.href}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileMenuOpen(false)}
                style={{
                  padding: "11px 14px",
                  borderRadius: 10,
                  fontWeight: 600,
                  color: "#09090b",
                  textDecoration: "none",
                  fontSize: 15,
                }}
              >
                {item.label}
              </a>
            ) : (
              <button
                key={item.label + "-" + item.href}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false)
                  router.push(item.href)
                }}
                style={{
                  textAlign: "left",
                  background: page.routePath === item.href ? "rgba(13, 198, 255, 0.12)" : "transparent",
                  border: "none",
                  padding: "11px 14px",
                  borderRadius: 10,
                  fontWeight: 600,
                  color: "#09090b",
                  cursor: "pointer",
                  fontSize: 15,
                }}
              >
                {item.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  )
}
`
}

