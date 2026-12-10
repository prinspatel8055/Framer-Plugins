import JSZip from "jszip"

export async function createProjectZipBlob(
  files: Map<string, string | Uint8Array>,
): Promise<Blob> {
  const zip = new JSZip()
  for (const [filePath, content] of files.entries()) {
    zip.file(filePath, content)
  }
  return zip.generateAsync({
    type: "blob",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  })
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

export function uint8ToBase64(bytes: Uint8Array): string {
  let binary = ""
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...slice)
  }
  return btoa(binary)
}

export function stringToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str)
  return uint8ToBase64(bytes)
}
