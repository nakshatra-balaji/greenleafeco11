import { inspectEvidenceFile, MAX_FILE_BYTES } from './file-check';

const ascii = (text: string) => Array.from(text, (character) => character.charCodeAt(0));

// A JPEG's opening: the start marker and a JFIF header segment.
const JPEG_START = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, ...ascii('JFIF'), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0];

function frameHeader(width: number, height: number, marker = 0xc0) {
  return [
    0xff, marker, 0x00, 0x11, 0x08,
    height >> 8, height & 0xff, width >> 8, width & 0xff,
    0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01,
  ];
}

// Image data, then the end marker.
const JPEG_END = [0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x12, 0x34, 0xff, 0xd9];

function jpeg(width: number, height: number, options: { marker?: number; before?: number[] } = {}) {
  return Uint8Array.from([
    ...JPEG_START,
    ...(options.before ?? []),
    ...frameHeader(width, height, options.marker),
    ...JPEG_END,
  ]);
}

function pdf(body = '1 0 obj << /Type /Catalog >> endobj\n', trailer = 'trailer\n%%EOF\n') {
  return Uint8Array.from(ascii(`%PDF-1.7\n${body}${trailer}`));
}

describe('inspectEvidenceFile', () => {
  it('accepts a JPEG within 1000 × 1000', () => {
    expect(inspectEvidenceFile(jpeg(800, 600))).toEqual({ ok: true, kind: 'jpeg' });
    expect(inspectEvidenceFile(jpeg(1000, 1000))).toEqual({ ok: true, kind: 'jpeg' });
  });

  it.each([
    [1001, 1000],
    [1000, 1001],
    [4032, 3024],
  ])('rejects a %i × %i JPEG', (width, height) => {
    expect(inspectEvidenceFile(jpeg(width, height))).toEqual({
      ok: false,
      reason: 'image_too_large',
    });
  });

  it('reads the size of a progressive JPEG', () => {
    expect(inspectEvidenceFile(jpeg(2000, 500, { marker: 0xc2 }))).toEqual({
      ok: false,
      reason: 'image_too_large',
    });
  });

  it('skips other segments, including any that contain frame-header bytes', () => {
    // An EXIF segment whose contents look like a large frame header, as an
    // embedded thumbnail might.
    const exif = [0xff, 0xe1, 0x00, 0x15, ...frameHeader(5000, 5000)];

    expect(inspectEvidenceFile(jpeg(640, 480, { before: exif }))).toEqual({
      ok: true,
      kind: 'jpeg',
    });
  });

  it('skips padding and segments without a length before the frame header', () => {
    expect(inspectEvidenceFile(jpeg(640, 480, { before: [0xff, 0xff, 0x01] }))).toEqual({
      ok: true,
      kind: 'jpeg',
    });
  });

  it.each([
    ['ends before its frame header', Uint8Array.from(JPEG_START)],
    ['has image data before a frame header', Uint8Array.from([...JPEG_START, ...JPEG_END])],
    ['is cut off inside its frame header', Uint8Array.from([...JPEG_START, ...frameHeader(10, 10).slice(0, 7)])],
    ['has a zero width', jpeg(0, 10)],
    ['has a broken segment length', Uint8Array.from([...JPEG_START, 0xff, 0xe1, 0x00, 0x01, ...frameHeader(10, 10)])],
    ['has bytes between segments', Uint8Array.from([...JPEG_START, 0x00, ...frameHeader(10, 10), ...JPEG_END])],
  ])('rejects a JPEG that %s', (_description, bytes) => {
    expect(inspectEvidenceFile(bytes)).toEqual({ ok: false, reason: 'unsupported' });
  });

  it('accepts a PDF, including one with bytes after its end marker', () => {
    expect(inspectEvidenceFile(pdf())).toEqual({ ok: true, kind: 'pdf' });
    expect(inspectEvidenceFile(pdf(undefined, 'trailer\n%%EOF\n\n\n   \n'))).toEqual({
      ok: true,
      kind: 'pdf',
    });
  });

  it('rejects a PDF that is cut off before its end marker', () => {
    expect(inspectEvidenceFile(pdf('1 0 obj << /Type /Catalog >>', ''))).toEqual({
      ok: false,
      reason: 'unsupported',
    });
  });

  it('rejects a PDF whose end marker is far from the end', () => {
    const bytes = Uint8Array.from([...pdf(), ...ascii('x'.repeat(2000))]);

    expect(inspectEvidenceFile(bytes)).toEqual({ ok: false, reason: 'unsupported' });
  });

  it('rejects a file that only contains a PDF header after other content', () => {
    const bytes = Uint8Array.from([...ascii('<html>'), ...pdf()]);

    expect(inspectEvidenceFile(bytes)).toEqual({ ok: false, reason: 'unsupported' });
  });

  it.each([
    ['a PNG', Uint8Array.from([0x89, ...ascii('PNG\r\n'), 0x1a, 0x0a, 0, 0, 0, 0x0d])],
    ['text', Uint8Array.from(ascii('just some notes'))],
    ['an empty file', new Uint8Array(0)],
  ])('rejects %s, whatever it is named', (_description, bytes) => {
    expect(inspectEvidenceFile(bytes)).toEqual({ ok: false, reason: 'unsupported' });
  });

  it('rejects any file over 10 MB', () => {
    const large = new Uint8Array(MAX_FILE_BYTES + 1);
    large.set(pdf());
    large.set(Uint8Array.from(ascii('%%EOF')), large.length - 5);

    expect(inspectEvidenceFile(large)).toEqual({ ok: false, reason: 'too_large' });

    const atLimit = new Uint8Array(MAX_FILE_BYTES);
    atLimit.set(pdf());
    atLimit.set(Uint8Array.from(ascii('%%EOF')), atLimit.length - 5);

    expect(inspectEvidenceFile(atLimit)).toEqual({ ok: true, kind: 'pdf' });
  });
});
