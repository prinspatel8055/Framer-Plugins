import fs from "node:fs"
import path from "node:path"
import net from "node:net"
import { spawn, type ChildProcess } from "node:child_process"
import type { Plugin, ViteDevServer } from "vite"

interface IncomingFile {
  path: string
  base64: string
}

type RunnerState = "idle" | "writing" | "installing" | "starting" | "running" | "error"

interface BridgeState {
  state: RunnerState
  message: string
  targetDir: string
  url: string | null
  port: number | null
  logs: string[]
  child: ChildProcess | null
}

function findAvailablePort(startPort = 3000): Promise<number> {
  return new Promise((resolve) => {
    const tryPort = (port: number) => {
      const server = net.createServer()
      server.unref()
      server.on("error", () => tryPort(port + 1))
      server.listen(port, "127.0.0.1", () => {
        server.close(() => resolve(port))
      })
    }
    tryPort(startPort)
  })
}

function readJsonBody<T>(req: import("node:http").IncomingMessage): Promise<T> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on("data", (chunk: Buffer) => chunks.push(chunk))
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8")
        resolve(JSON.parse(raw) as T)
      } catch (err) {
        reject(err)
      }
    })
    req.on("error", reject)
  })
}

function cleanSpawnEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env }
  delete env.NODE_ENV
  return env
}

function runCommandAsync(
  command: string,
  args: string[],
  cwd: string,
  onLog: (line: string) => void,
): Promise<number> {
  return new Promise((resolve, reject) => {
    const proc = spawn(command, args, {
      cwd,
      shell: process.platform === "win32",
      env: cleanSpawnEnv(),
    })
    proc.stdout?.on("data", (d: Buffer) => onLog(d.toString()))
    proc.stderr?.on("data", (d: Buffer) => onLog(d.toString()))
    proc.on("error", reject)
    proc.on("close", (code) => resolve(code ?? 1))
  })
}

export function localExportBridgePlugin(outputFolderName = "../exported-site"): Plugin {
  const targetDir = path.resolve(process.cwd(), outputFolderName)
  const bridge: BridgeState = {
    state: "idle",
    message: "Ready to export locally",
    targetDir,
    url: null,
    port: null,
    logs: [],
    child: null,
  }

  const pushLog = (text: string) => {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trimEnd())
      .filter(Boolean)
    bridge.logs.push(...lines)
    if (bridge.logs.length > 60) {
      bridge.logs = bridge.logs.slice(-60)
    }
  }

  const stopChild = () => {
    if (bridge.child) {
      try {
        bridge.child.kill()
      } catch {
        // Ignore
      }
      bridge.child = null
    }
    bridge.url = null
    bridge.port = null
  }

  return {
    name: "framer-local-export-bridge",
    apply: "serve",
    configureServer(server: ViteDevServer) {
      server.httpServer?.on("close", stopChild)

      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/__local-export")) {
          return next()
        }

        res.setHeader("Content-Type", "application/json")

        if (req.method === "GET" && req.url === "/__local-export/status") {
          res.end(
            JSON.stringify({
              available: true,
              state: bridge.state,
              message: bridge.message,
              targetDir: bridge.targetDir,
              url: bridge.url,
              port: bridge.port,
              logs: bridge.logs.slice(-15),
            }),
          )
          return
        }

        if (req.method === "POST" && req.url === "/__local-export/fetch-url") {
          try {
            const body = await readJsonBody<{ url: string; binary?: boolean }>(req)
            const target = new URL(body.url)
            if (target.protocol !== "https:" && target.protocol !== "http:") {
              res.statusCode = 400
              res.end(JSON.stringify({ ok: false, error: "Invalid protocol" }))
              return
            }
            const upstream = await fetch(target.toString(), {
              headers: {
                "User-Agent":
                  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
                Accept: body.binary
                  ? "*/*"
                  : "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
              },
            })
            if (!upstream.ok) {
              res.statusCode = upstream.status
              res.end(
                JSON.stringify({
                  ok: false,
                  status: upstream.status,
                  error: `HTTP ${upstream.status}`,
                }),
              )
              return
            }
            const mimeType =
              upstream.headers.get("content-type") || "application/octet-stream"
            if (body.binary) {
              const buf = Buffer.from(await upstream.arrayBuffer())
              res.end(
                JSON.stringify({
                  ok: true,
                  mimeType,
                  base64: buf.toString("base64"),
                }),
              )
            } else {
              const text = await upstream.text()
              res.end(JSON.stringify({ ok: true, mimeType, text }))
            }
          } catch (err) {
            res.statusCode = 500
            res.end(
              JSON.stringify({
                ok: false,
                error: err instanceof Error ? err.message : String(err),
              }),
            )
          }
          return
        }

        if (req.method === "POST" && req.url === "/__local-export/stop") {
          stopChild()
          bridge.state = "idle"
          bridge.message = "Next.js dev server stopped."
          res.end(JSON.stringify({ ok: true }))
          return
        }

        if (req.method === "POST" && req.url === "/__local-export/write-and-run") {
          try {
            const body = await readJsonBody<{
              files: IncomingFile[]
              autoStart?: boolean
            }>(req)

            stopChild()
            bridge.logs = []
            bridge.state = "writing"
            bridge.message = `Writing ${body.files.length} files to ${targetDir}...`

            fs.mkdirSync(targetDir, { recursive: true })
            for (const cleanSub of ["src", "data", "public/assets"]) {
              const p = path.join(targetDir, cleanSub)
              if (fs.existsSync(p)) {
                fs.rmSync(p, { recursive: true, force: true })
              }
            }

            const resolvedRoot = path.resolve(targetDir) + path.sep
            for (const file of body.files) {
              const safeRel = file.path.replace(/^[/\\]+/, "")
              const dest = path.resolve(targetDir, safeRel)
              if (!dest.startsWith(resolvedRoot)) {
                throw new Error(`Invalid file path: ${file.path}`)
              }
              fs.mkdirSync(path.dirname(dest), { recursive: true })
              fs.writeFileSync(dest, Buffer.from(file.base64, "base64"))
            }

            pushLog(`Wrote ${body.files.length} files to ${targetDir}`)

            if (!body.autoStart) {
              bridge.state = "idle"
              bridge.message = `Exported ${body.files.length} files to ${targetDir}`
              res.end(JSON.stringify({ ok: true, targetDir }))
              return
            }

            res.end(JSON.stringify({ ok: true, started: true, targetDir }))

            // Run npm install and start next dev asynchronously so browser can poll /status
            void (async () => {
              try {
                const hasNodeModules = fs.existsSync(
                  path.join(targetDir, "node_modules", "next"),
                )
                if (!hasNodeModules) {
                  bridge.state = "installing"
                  bridge.message = "Running npm install in exported-site..."
                  const code = await runCommandAsync(
                    "npm",
                    ["install"],
                    targetDir,
                    pushLog,
                  )
                  if (code !== 0) {
                    bridge.state = "error"
                    bridge.message = `npm install failed with exit code ${code}`
                    return
                  }
                }

                const port = await findAvailablePort(3000)
                bridge.state = "starting"
                bridge.port = port
                bridge.message = `Starting Next.js dev server on port ${port}...`

                const child = spawn(
                  "npx",
                  ["next", "dev", "--port", String(port)],
                  {
                    cwd: targetDir,
                    shell: process.platform === "win32",
                    env: cleanSpawnEnv(),
                  },
                )
                bridge.child = child

                const handleOutput = (chunk: Buffer) => {
                  const text = chunk.toString()
                  pushLog(text)
                  if (
                    text.includes("Ready in") ||
                    text.includes(`localhost:${port}`)
                  ) {
                    bridge.state = "running"
                    bridge.url = `http://localhost:${port}`
                    bridge.message = `Next.js running at http://localhost:${port}`
                  }
                }

                child.stdout?.on("data", handleOutput)
                child.stderr?.on("data", handleOutput)
                child.on("close", (code) => {
                  if (bridge.child === child) {
                    bridge.child = null
                    bridge.url = null
                    if (bridge.state !== "idle") {
                      bridge.state = code === 0 ? "idle" : "error"
                      bridge.message =
                        code === 0
                          ? "Next.js server stopped."
                          : `Next.js exited with code ${code}`
                    }
                  }
                })
              } catch (err) {
                bridge.state = "error"
                bridge.message =
                  err instanceof Error ? err.message : String(err)
              }
            })()
          } catch (err) {
            bridge.state = "error"
            bridge.message = err instanceof Error ? err.message : String(err)
            res.statusCode = 500
            res.end(JSON.stringify({ ok: false, error: bridge.message }))
          }
          return
        }

        return next()
      })
    },
  }
}
