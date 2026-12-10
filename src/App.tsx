import { framer } from "@framer/plugin"
import { useCallback, useEffect, useState } from "react"
import "./App.css"
import { extractFramerProject } from "./exporter/extractFramerProject"
import { generateNextjsProject } from "./exporter/generateNextjsProject"
import {
  createProjectZipBlob,
  stringToBase64,
  triggerBlobDownload,
  uint8ToBase64,
} from "./exporter/packageZip"

framer.showUI({
  position: "top right",
  width: 340,
  height: 540,
})

interface ProjectSummary {
  name: string
  pages: number
  collections: number
  cmsItems: number
  colorStyles: number
  textStyles: number
  codeFiles: number
}

interface LocalBridgeStatus {
  available: boolean
  state: "idle" | "writing" | "installing" | "starting" | "running" | "error"
  message: string
  targetDir: string
  url: string | null
}

export function App() {
  const [summary, setSummary] = useState<ProjectSummary | null>(null)
  const [scanning, setScanning] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [progress, setProgress] = useState<{
    step: string
    detail: string
    percent: number
  } | null>(null)

  const [downloadAssets, setDownloadAssets] = useState(true)
  const [includeCmsExplorer, setIncludeCmsExplorer] = useState(true)
  const [includeCodeFiles, setIncludeCodeFiles] = useState(true)
  const [includeDrafts, setIncludeDrafts] = useState(false)
  const [usePublishedSnapshot, setUsePublishedSnapshot] = useState(true)
  const [publishedUrl, setPublishedUrl] = useState("")

  const [lastResult, setLastResult] = useState<{
    fileCount: number
    cmsFiles: string[]
    warnings: string[]
    mode: "zip" | "local"
  } | null>(null)

  const [localBridge, setLocalBridge] = useState<LocalBridgeStatus | null>(null)

  const scanProject = useCallback(async () => {
    setScanning(true)
    try {
      const [
        info,
        publishInfo,
        pages,
        collections,
        colorStyles,
        textStyles,
        codeFiles,
      ] = await Promise.all([
        framer.getProjectInfo(),
        framer.getPublishInfo().catch(() => ({ production: null, staging: null })),
        framer.getNodesWithType("WebPageNode").catch(() => []),
        framer.getCollections().catch(() => []),
        framer.getColorStyles().catch(() => []),
        framer.getTextStyles().catch(() => []),
        framer.getCodeFiles().catch(() => []),
      ])

      const detectedUrl =
        publishInfo?.production?.url ?? publishInfo?.staging?.url ?? ""
      if (detectedUrl) {
        setPublishedUrl((prev) => prev || detectedUrl)
      }

      let cmsItems = 0
      for (const col of collections) {
        const items = await col.getItems().catch(() => [])
        cmsItems += items.length
      }

      setSummary({
        name: info.name || "Framer Project",
        pages: pages.length,
        collections: collections.length,
        cmsItems,
        colorStyles: colorStyles.length,
        textStyles: textStyles.length,
        codeFiles: codeFiles.length,
      })
    } finally {
      setScanning(false)
    }
  }, [])

  const pollLocalBridge = useCallback(async () => {
    try {
      const res = await fetch("/__local-export/status")
      if (!res.ok) return
      const data = (await res.json()) as LocalBridgeStatus
      if (data.available) {
        setLocalBridge(data)
      }
    } catch {
      setLocalBridge(null)
    }
  }, [])

  useEffect(() => {
    void scanProject()
    void pollLocalBridge()
  }, [scanProject, pollLocalBridge])

  useEffect(() => {
    if (!localBridge?.available) return
    if (
      localBridge.state === "writing" ||
      localBridge.state === "installing" ||
      localBridge.state === "starting" ||
      localBridge.state === "running"
    ) {
      const id = setInterval(() => {
        void pollLocalBridge()
      }, 1200)
      return () => clearInterval(id)
    }
  }, [localBridge?.available, localBridge?.state, pollLocalBridge])

  const runExport = async (mode: "zip" | "local-run") => {
    if (exporting) return
    setExporting(true)
    setLastResult(null)

    try {
      const project = await extractFramerProject({
        downloadAssets,
        includeCodeFiles,
        includeDraftPages: includeDrafts,
        includeDraftCmsItems: includeDrafts,
        publishedUrl:
          usePublishedSnapshot && publishedUrl.trim()
            ? publishedUrl.trim()
            : null,
        onProgress: setProgress,
      })

      setProgress({
        step: "Generating Next.js",
        detail: "Building App Router pages, styles, and CMS JSON files…",
        percent: 98,
      })

      const filesMap = generateNextjsProject(project, {
        includeCmsExplorer,
        includeCodeFiles,
      })

      const cmsFiles = project.cms.collections.map(
        (c) => `data/cms/${c.slug}.json`,
      )

      if (mode === "zip") {
        setProgress({
          step: "Zipping",
          detail: `Compressing ${filesMap.size} files…`,
          percent: 99,
        })
        const blob = await createProjectZipBlob(filesMap)
        triggerBlobDownload(blob, `${project.projectInfo.slug}-nextjs.zip`)
        setLastResult({
          fileCount: filesMap.size,
          cmsFiles,
          warnings: project.warnings,
          mode: "zip",
        })
        framer.notify("Next.js project ZIP downloaded!", { variant: "success" })
      } else {
        setProgress({
          step: "Local Bridge",
          detail: "Writing Next.js project to disk and starting dev server…",
          percent: 99,
        })
        const payloadFiles = Array.from(filesMap.entries()).map(
          ([filePath, content]) => ({
            path: filePath,
            base64:
              typeof content === "string"
                ? stringToBase64(content)
                : uint8ToBase64(content),
          }),
        )

        const res = await fetch("/__local-export/write-and-run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ files: payloadFiles, autoStart: true }),
        })
        if (!res.ok) {
          throw new Error(`Local bridge failed (${res.status})`)
        }
        await pollLocalBridge()
        setLastResult({
          fileCount: filesMap.size,
          cmsFiles,
          warnings: project.warnings,
          mode: "local",
        })
        framer.notify("Exported to disk — starting Next.js!", {
          variant: "success",
        })
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      framer.notify(`Export failed: ${msg}`, { variant: "error" })
    } finally {
      setExporting(false)
      setProgress(null)
    }
  }

  const handleStopLocal = async () => {
    await fetch("/__local-export/stop", { method: "POST" }).catch(() => null)
    await pollLocalBridge()
  }

  return (
    <main>
      <div className="header-row">
        <div className="project-title">
          {scanning ? "Scanning Framer site…" : summary?.name ?? "Framer Site"}
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={() => void scanProject()}
          disabled={scanning || exporting}
        >
          Refresh
        </button>
      </div>

      {summary && (
        <div className="stats-grid">
          <div className="stat-card">
            <span className="stat-value">{summary.pages}</span>
            <span className="stat-label">Pages</span>
          </div>
          <div className="stat-card">
            <span className="stat-value">{summary.collections}</span>
            <span className="stat-label">CMS Collections</span>
          </div>
          <div className="stat-card">
            <span className="stat-value">{summary.cmsItems}</span>
            <span className="stat-label">CMS Items</span>
          </div>
          <div className="stat-card">
            <span className="stat-value">{summary.colorStyles}</span>
            <span className="stat-label">Color Styles</span>
          </div>
          <div className="stat-card">
            <span className="stat-value">{summary.textStyles}</span>
            <span className="stat-label">Text Styles</span>
          </div>
          <div className="stat-card">
            <span className="stat-value">{summary.codeFiles}</span>
            <span className="stat-label">Code Files</span>
          </div>
        </div>
      )}

      <div className="section-card">
        <div className="section-title">Export Options</div>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={downloadAssets}
            onChange={(e) => setDownloadAssets(e.target.checked)}
            disabled={exporting}
          />
          <span>Download images & files to public/assets</span>
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={includeCmsExplorer}
            onChange={(e) => setIncludeCmsExplorer(e.target.checked)}
            disabled={exporting}
          />
          <span>Include /cms JSON Explorer & /api/cms</span>
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={includeCodeFiles}
            onChange={(e) => setIncludeCodeFiles(e.target.checked)}
            disabled={exporting}
          />
          <span>Export Framer code files (src/framer-code)</span>
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={includeDrafts}
            onChange={(e) => setIncludeDrafts(e.target.checked)}
            disabled={exporting}
          />
          <span>Include draft pages & draft CMS items</span>
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={usePublishedSnapshot}
            onChange={(e) => setUsePublishedSnapshot(e.target.checked)}
            disabled={exporting}
          />
          <span>Pixel-perfect published Framer snapshot</span>
        </label>
        {usePublishedSnapshot && (
          <input
            type="url"
            value={publishedUrl}
            onChange={(e) => setPublishedUrl(e.target.value)}
            placeholder="https://your-site.framer.app"
            disabled={exporting}
            style={{
              width: "100%",
              padding: "6px 8px",
              borderRadius: 6,
              border: "1px solid var(--framer-color-divider)",
              background: "var(--framer-color-bg)",
              color: "var(--framer-color-text)",
              fontSize: 11,
            }}
          />
        )}
      </div>

      {progress && (
        <div className="progress-box">
          <div className="header-row">
            <strong>{progress.step}</strong>
            <span>{progress.percent}%</span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
          <div className="muted-text">{progress.detail}</div>
        </div>
      )}

      <div className="actions-col">
        <button
          type="button"
          className="framer-button-primary"
          onClick={() => void runExport("zip")}
          disabled={exporting || scanning}
        >
          {exporting ? "Exporting…" : "Export Next.js Site (.zip)"}
        </button>

        {localBridge?.available && (
          <button
            type="button"
            className="secondary-btn"
            onClick={() => void runExport("local-run")}
            disabled={exporting || scanning}
          >
            Export to Disk & Run Next.js
          </button>
        )}
      </div>

      {localBridge?.available && localBridge.state !== "idle" && (
        <div className="section-card">
          <div className="header-row">
            <strong>Local Next.js Runner</strong>
            <span>{localBridge.state}</span>
          </div>
          <div className="muted-text">{localBridge.message}</div>
          {localBridge.url && (
            <div className="header-row">
              <a
                href={localBridge.url}
                target="_blank"
                rel="noreferrer"
                className="link-pill"
              >
                Open {localBridge.url} ↗
              </a>
              <button
                type="button"
                className="icon-btn"
                onClick={() => void handleStopLocal()}
              >
                Stop
              </button>
            </div>
          )}
        </div>
      )}

      {lastResult && (
        <div className="section-card">
          <div className="section-title">Export Complete</div>
          <div className="muted-text">
            Generated <strong>{lastResult.fileCount}</strong> files.
            {lastResult.mode === "zip"
              ? " Unzip and run: npm install && npm run dev"
              : " Written to exported-site/."}
          </div>
          {lastResult.cmsFiles.length > 0 && (
            <ul className="summary-list">
              {lastResult.cmsFiles.map((f) => (
                <li key={f}>
                  <code>{f}</code>
                </li>
              ))}
            </ul>
          )}
          {lastResult.warnings.length > 0 && (
            <div className="warning-box">
              {lastResult.warnings.map((w, i) => (
                <div key={i}>• {w}</div>
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  )
}
