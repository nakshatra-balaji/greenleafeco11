// Checks an uploaded file's actual contents, not its name or declared type
// (api.md §7.2): a JPEG no larger than 1000 by 1000 pixels, or a PDF, and
// either way no more than 10 MB.

export type EvidenceFileKind = 'jpeg' | 'pdf';

export type FileRejection = 'unsupported' | 'too_large' | 'image_too_large';

export type FileInspection =
  | { ok: true; kind: EvidenceFileKind }
  | { ok: false; reason: FileRejection };

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_IMAGE_SIDE = 1000;

// Frame header markers, which carry the image's size. C4, C8, and CC share
// the range but are other segments.
const FRAME_MARKERS = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);

// Walks the JPEG's segments to its frame header and returns the image's
// size, or null if the file isn't a well-formed JPEG.
function jpegSize(bytes: Uint8Array): { width: number; height: number } | null {
  let offset = 2;

  while (offset + 3 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      return null;
    }

    const marker = bytes[offset + 1];

    if (marker === 0xff) {
      // Padding before a marker.
      offset += 1;
      continue;
    }

    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      // Markers without a length.
      offset += 2;
      continue;
    }

    if (marker === 0xd8 || marker === 0xd9 || marker === 0xda) {
      // Another start, the end, or the image data, all before a frame header.
      return null;
    }

    const length = (bytes[offset + 2] << 8) | bytes[offset + 3];

    if (length < 2) {
      return null;
    }

    if (FRAME_MARKERS.has(marker)) {
      if (length < 7 || offset + 9 > bytes.length) {
        return null;
      }

      const height = (bytes[offset + 5] << 8) | bytes[offset + 6];
      const width = (bytes[offset + 7] << 8) | bytes[offset + 8];
      return width > 0 && height > 0 ? { width, height } : null;
    }

    offset += 2 + length;
  }

  return null;
}

function containsAscii(bytes: Uint8Array, text: string, from: number, to: number): boolean {
  const last = Math.min(to, bytes.length) - text.length;

  for (let start = Math.max(from, 0); start <= last; start += 1) {
    let matches = true;

    for (let index = 0; index < text.length; index += 1) {
      if (bytes[start + index] !== text.charCodeAt(index)) {
        matches = false;
        break;
      }
    }

    if (matches) {
      return true;
    }
  }

  return false;
}

// A PDF starts with its header and ends with an end-of-file marker; PDF
// readers allow some trailing bytes after the marker, so look near the end.
function isPdf(bytes: Uint8Array): boolean {
  return (
    containsAscii(bytes, '%PDF-', 0, 5) &&
    containsAscii(bytes, '%%EOF', bytes.length - 1024, bytes.length)
  );
}

export function inspectEvidenceFile(bytes: Uint8Array): FileInspection {
  if (bytes.length > MAX_FILE_BYTES) {
    return { ok: false, reason: 'too_large' };
  }

  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    const size = jpegSize(bytes);

    if (!size) {
      return { ok: false, reason: 'unsupported' };
    }

    if (size.width > MAX_IMAGE_SIDE || size.height > MAX_IMAGE_SIDE) {
      return { ok: false, reason: 'image_too_large' };
    }

    return { ok: true, kind: 'jpeg' };
  }

  if (isPdf(bytes)) {
    return { ok: true, kind: 'pdf' };
  }

  return { ok: false, reason: 'unsupported' };
}
