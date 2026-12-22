import JSZip from 'jszip';

export interface ExtensionFileSpec {
  name: string;
  kind: 'json' | 'text' | 'png';
}

export const REQUIRED_EXTENSION_FILES: readonly ExtensionFileSpec[] = [
  { name: 'manifest.json', kind: 'json' },
  { name: 'background.js', kind: 'text' },
  { name: 'content-bridge.js', kind: 'text' },
  { name: 'blocked.html', kind: 'text' },
  { name: 'blocked.js', kind: 'text' },
  { name: 'popup.html', kind: 'text' },
  { name: 'popup.js', kind: 'text' },
  { name: 'icon16.png', kind: 'png' },
  { name: 'icon48.png', kind: 'png' },
  { name: 'icon128.png', kind: 'png' },
  { name: 'README.md', kind: 'text' },
] as const;

export const EXTENSION_ZIP_FILENAME = 'focusflow-extension.zip';
export const EXTENSION_BASE_URL = '/focusflow-extension';

export interface VerifiedExtensionFile {
  name: string;
  bytes: number;
}

export interface VerifiedExtensionArchive {
  blob: Blob;
  filename: string;
  sizeBytes: number;
  uncompressedBytes: number;
  fileCount: number;
  manifestVersion: string;
  files: VerifiedExtensionFile[];
}

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function hasPngSignature(bytes: Uint8Array): boolean {
  if (bytes.length < PNG_MAGIC.length) return false;
  return PNG_MAGIC.every((val, idx) => bytes[idx] === val);
}

function looksLikeHtmlDocument(bytes: Uint8Array): boolean {
  const preview = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, 128))
    .trimStart()
    .toLowerCase();
  return preview.startsWith('<!doctype html') || preview.startsWith('<html');
}

function collectManifestReferencedFiles(manifest: Record<string, unknown>): string[] {
  const refs = new Set<string>();

  const icons = manifest.icons;
  if (icons && typeof icons === 'object') {
    for (const value of Object.values(icons as Record<string, unknown>)) {
      if (typeof value === 'string' && value.trim()) refs.add(value.trim());
    }
  }

  const background = manifest.background;
  if (background && typeof background === 'object') {
    const sw = (background as Record<string, unknown>).service_worker;
    if (typeof sw === 'string' && sw.trim()) refs.add(sw.trim());
  }

  const contentScripts = manifest.content_scripts;
  if (Array.isArray(contentScripts)) {
    for (const entry of contentScripts) {
      if (entry && typeof entry === 'object') {
        const jsFiles = (entry as Record<string, unknown>).js;
        if (Array.isArray(jsFiles)) {
          for (const file of jsFiles) {
            if (typeof file === 'string' && file.trim()) refs.add(file.trim());
          }
        }
      }
    }
  }

  const webResources = manifest.web_accessible_resources;
  if (Array.isArray(webResources)) {
    for (const entry of webResources) {
      if (entry && typeof entry === 'object') {
        const resources = (entry as Record<string, unknown>).resources;
        if (Array.isArray(resources)) {
          for (const file of resources) {
            if (typeof file === 'string' && file.trim()) refs.add(file.trim());
          }
        }
      }
    }
  }

  const action = manifest.action;
  if (action && typeof action === 'object') {
    const popup = (action as Record<string, unknown>).default_popup;
    if (typeof popup === 'string' && popup.trim()) refs.add(popup.trim());

    const defaultIcon = (action as Record<string, unknown>).default_icon;
    if (defaultIcon && typeof defaultIcon === 'object') {
      for (const value of Object.values(defaultIcon as Record<string, unknown>)) {
        if (typeof value === 'string' && value.trim()) refs.add(value.trim());
      }
    }
  }

  return Array.from(refs);
}

export function formatArchiveBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function fetchExtensionFile(spec: ExtensionFileSpec): Promise<Uint8Array> {
  const url = `${EXTENSION_BASE_URL}/${spec.name}`;
  const response = await fetch(url, { cache: 'no-store' });

  if (!response.ok) {
    throw new Error(`Missing extension file "${spec.name}" (HTTP ${response.status}).`);
  }

  const buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  if (bytes.byteLength === 0) {
    throw new Error(`Extension file "${spec.name}" is empty (0 bytes).`);
  }

  if (spec.kind === 'png') {
    if (!hasPngSignature(bytes)) {
      throw new Error(`Icon file "${spec.name}" is not a valid PNG image.`);
    }
  } else if (!spec.name.endsWith('.html') && looksLikeHtmlDocument(bytes)) {
    throw new Error(
      `Extension file "${spec.name}" returned an HTML page instead of its real source.`
    );
  }

  return bytes;
}

/**
 * Fetches every real Chrome extension source file, packages them with JSZip
 * (manifest.json at archive root, DOS headers for Windows Explorer compatibility),
 * and re-opens the generated Blob with JSZip to verify integrity before returning.
 */
export async function buildVerifiedExtensionZip(): Promise<VerifiedExtensionArchive> {
  const zip = new JSZip();
  const collected = new Map<string, Uint8Array>();
  const verifiedFiles: VerifiedExtensionFile[] = [];
  let uncompressedBytes = 0;

  // Fetch and validate all required files in parallel.
  const results = await Promise.all(
    REQUIRED_EXTENSION_FILES.map(async (spec) => ({
      spec,
      bytes: await fetchExtensionFile(spec),
    }))
  );

  for (const { spec, bytes } of results) {
    collected.set(spec.name, bytes);
    uncompressedBytes += bytes.byteLength;
    verifiedFiles.push({ name: spec.name, bytes: bytes.byteLength });
    // Store at archive root so extracting in Windows yields a folder with manifest.json directly inside.
    zip.file(spec.name, bytes, { binary: true });
  }

  // Validate manifest.json structure and confirm every referenced asset exists.
  const manifestBytes = collected.get('manifest.json');
  if (!manifestBytes) {
    throw new Error('Missing required "manifest.json" file.');
  }

  let manifest: Record<string, unknown>;
  try {
    const decoded = new TextDecoder('utf-8').decode(manifestBytes);
    manifest = JSON.parse(decoded) as Record<string, unknown>;
  } catch {
    throw new Error('"manifest.json" is not valid JSON.');
  }

  if (manifest.manifest_version !== 3) {
    throw new Error('"manifest.json" must declare manifest_version: 3.');
  }

  const missingRefs = collectManifestReferencedFiles(manifest).filter(
    (ref) => !collected.has(ref)
  );
  if (missingRefs.length > 0) {
    throw new Error(
      `manifest.json references missing file(s): ${missingRefs.join(', ')}.`
    );
  }

  // Generate real Windows-compatible ZIP Blob with explicit application/zip MIME type.
  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/zip',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
    platform: 'DOS',
  });

  if (!blob || blob.size === 0) {
    throw new Error('JSZip generated an empty archive (0 bytes).');
  }

  const typedBlob =
    blob.type === 'application/zip'
      ? blob
      : new Blob([blob], { type: 'application/zip' });

  // Re-open and verify every file inside the generated ZIP Blob.
  const verificationZip = await JSZip.loadAsync(typedBlob);
  const rootManifestEntry = verificationZip.file('manifest.json');
  if (!rootManifestEntry) {
    throw new Error('Archive verification failed: manifest.json missing at archive root.');
  }

  for (const spec of REQUIRED_EXTENSION_FILES) {
    const entry = verificationZip.file(spec.name);
    if (!entry) {
      throw new Error(`Archive verification failed: "${spec.name}" missing from ZIP.`);
    }
    const content = await entry.async('uint8array');
    if (content.byteLength === 0) {
      throw new Error(`Archive verification failed: "${spec.name}" is empty inside ZIP.`);
    }
  }

  return {
    blob: typedBlob,
    filename: EXTENSION_ZIP_FILENAME,
    sizeBytes: typedBlob.size,
    uncompressedBytes,
    fileCount: verifiedFiles.length,
    manifestVersion: typeof manifest.version === 'string' ? manifest.version : '2.0.0',
    files: verifiedFiles,
  };
}

/**
 * Triggers a reliable browser download for a verified ZIP Blob.
 * Delays revoking the object URL so Windows/Chrome finishes reading the stream.
 */
export function triggerExtensionZipDownload(archive: VerifiedExtensionArchive): void {
  if (!archive.blob || archive.blob.size === 0) {
    throw new Error('Cannot download an empty ZIP archive.');
  }

  const url = URL.createObjectURL(archive.blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = archive.filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 2000);
}
