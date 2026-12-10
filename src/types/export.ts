export interface ExportedProjectInfo {
  id: string
  name: string
  slug: string
  exportedAt: string
  stagingUrl: string | null
  productionUrl: string | null
}

export interface ExportedLocale {
  id: string
  code: string
  name: string
  slug: string
  fallbackLocaleId?: string
}

export interface ExportedRedirect {
  id: string
  from: string
  to: string | null
  expandToAllLocales: boolean
}

export interface ExportedCustomCode {
  headStart: string | null
  headEnd: string | null
  bodyStart: string | null
  bodyEnd: string | null
}

export interface ExportedColorStyle {
  id: string
  name: string
  path: string
  cssVar: string
  light: string
  dark: string | null
}

export interface ExportedFont {
  selector: string
  family: string
  weight: number | null
  style: "normal" | "italic" | null
  url: string | null
}

export interface ExportedTextStyleBreakpoint {
  minWidth: number
  fontSize: string
  letterSpacing: string
  lineHeight: string
  paragraphSpacing: number
}

export interface ExportedTextStyle {
  id: string
  name: string
  path: string
  className: string
  tag: "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "p"
  color: string
  colorStyleId: string | null
  font: ExportedFont
  transform: string
  alignment: string
  decoration: string
  decorationColor: string
  decorationStyle: string
  balance: boolean
  fontSize: string
  letterSpacing: string
  lineHeight: string
  paragraphSpacing: number
  minWidth: number
  breakpoints: ExportedTextStyleBreakpoint[]
}

export type ExportedFieldType =
  | "boolean"
  | "color"
  | "number"
  | "string"
  | "formattedText"
  | "image"
  | "link"
  | "date"
  | "file"
  | "enum"
  | "collectionReference"
  | "multiCollectionReference"
  | "array"
  | "divider"
  | "unsupported"

export interface ExportedFieldSchema {
  id: string
  key: string
  name: string
  type: ExportedFieldType
  required?: boolean
  referencedCollectionId?: string
  cases?: Array<{ id: string; name: string }>
}

export interface ExportedAssetRef {
  id: string
  kind: "image" | "file"
  sourceUrl: string
  localPath: string | null
  altText?: string
  extension?: string | null
  mimeType?: string
}

export interface ExportedCmsItem {
  id: string
  slug: string
  draft: boolean
  createdAt?: string
  updatedAt?: string
  slugByLocale?: Record<string, string | null>
  fields: Record<string, unknown>
  fieldsById: Record<string, unknown>
}

export interface ExportedCollection {
  id: string
  name: string
  slug: string
  slugFieldName: string | null
  managedBy: string
  fields: ExportedFieldSchema[]
  items: ExportedCmsItem[]
}

export interface ExportedNodeRect {
  x: number
  y: number
  width: number
  height: number
}

export interface ExportedBorder {
  width: string
  color: string
  colorStyleId: string | null
  style: "solid" | "dashed" | "dotted" | "double"
}

export interface ExportedBaseNode {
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
  rect: ExportedNodeRect | null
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

export interface ExportedFrameNode extends ExportedBaseNode {
  type: "FrameNode"
  backgroundColor: string | null
  backgroundColorStyleId: string | null
  backgroundGradientCss: string | null
  backgroundImage: ExportedAssetRef | null
  imageRendering: "auto" | "pixelated" | null
  borderRadius: string | null
  border: ExportedBorder | null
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
  isVariant?: boolean
  isPrimaryVariant?: boolean
  gesture?: string | null
  children: ExportedNode[]
}

export interface ExportedTextNode extends ExportedBaseNode {
  type: "TextNode"
  text: string | null
  html: string | null
  textStyleId: string | null
  textStyleClass: string | null
  font: ExportedFont | null
  overflow: string | null
  textTruncation: number | null
}

export interface ExportedSVGNode extends ExportedBaseNode {
  type: "SVGNode" | "VectorSetItemNode"
  svg: string
}

export interface ExportedComponentInstanceNode extends ExportedBaseNode {
  type: "ComponentInstanceNode"
  componentIdentifier: string
  componentName: string | null
  insertURL: string | null
  controls: Record<string, unknown>
  resolvedVariant: ExportedFrameNode | null
}

export interface ExportedFallbackNode extends ExportedBaseNode {
  type: "ShapeNode" | "UnknownNode"
  rawType: string
  children: ExportedNode[]
}

export type ExportedNode =
  | ExportedFrameNode
  | ExportedTextNode
  | ExportedSVGNode
  | ExportedComponentInstanceNode
  | ExportedFallbackNode

export interface ExportedBreakpoint {
  id: string
  name: string
  width: number
  isPrimary: boolean
  root: ExportedFrameNode
}

export interface ExportedPage {
  id: string
  path: string
  routeSlug: string
  collectionId: string | null
  collectionSlug: string | null
  draft: boolean
  breakpoints: ExportedBreakpoint[]
}

export interface ExportedComponentMaster {
  id: string
  componentIdentifier: string
  name: string | null
  componentName: string | null
  insertURL: string | null
  primaryVariant: ExportedFrameNode | null
  variants: ExportedFrameNode[]
}

export interface ExportedCodeFile {
  id: string
  name: string
  path: string
  content: string
  exports: Array<{ name: string; type: string; isDefaultExport: boolean }>
}

export interface ExportedBinaryAsset {
  id: string
  kind: "image" | "file"
  sourceUrl: string
  localPath: string
  mimeType: string
  bytes: Uint8Array
}

export interface ExportedPublishedPage {
  routePath: string
  routeSlug: string
  title: string | null
  description: string | null
  css: string
  bodyHtml: string
  svgTemplatesHtml: string
}

export interface ExportedProject {
  projectInfo: ExportedProjectInfo
  locales: {
    defaultLocale: ExportedLocale | null
    locales: ExportedLocale[]
  }
  redirects: ExportedRedirect[]
  customCode: ExportedCustomCode
  tokens: {
    colors: ExportedColorStyle[]
    textStyles: ExportedTextStyle[]
    fonts: ExportedFont[]
  }
  cms: {
    collections: ExportedCollection[]
  }
  components: ExportedComponentMaster[]
  pages: ExportedPage[]
  publishedFontCss?: string | null
  publishedPages?: ExportedPublishedPage[]
  codeFiles: ExportedCodeFile[]
  assets: ExportedBinaryAsset[]
  warnings: string[]
}

export interface ExtractOptions {
  includeDraftPages: boolean
  includeDraftCmsItems: boolean
  downloadAssets: boolean
  includeCodeFiles: boolean
  publishedUrl?: string | null
  onProgress?: (progress: { step: string; detail: string; percent: number }) => void
}
