import {createHash, timingSafeEqual} from 'node:crypto';
import {TextDecoder} from 'node:util';
import {deflateRawSync, inflateRawSync} from 'node:zlib';

const maxHistoryBytes = 1024 * 1024;
const decoder = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true});
const digest = bytes => createHash('sha256').update(bytes).digest();

// Encoding used only by the in-memory governance review fixture.
export function encodeCanonicalLog(text) {
  if (typeof text !== 'string' || Buffer.byteLength(text) > maxHistoryBytes) {
    throw new TypeError('COMPACTION_HISTORY_SIZE');
  }
  return deflateRawSync(Buffer.from(text, 'utf8')).toString('base64');
}

export function decodeCanonicalLog(image) {
  if (typeof image !== 'string' || !image.length || image.length > 2 * maxHistoryBytes) {
    throw new TypeError('COMPACTION_IMAGE_INVALID');
  }
  const encoded = Buffer.from(image, 'base64');
  if (encoded.toString('base64') !== image) throw new TypeError('COMPACTION_IMAGE_INVALID');
  try {
    const {buffer, engine} = inflateRawSync(encoded, {maxOutputLength: maxHistoryBytes, info: true});
    if (engine.bytesWritten !== encoded.length) throw new TypeError('COMPACTION_IMAGE_INVALID');
    return decoder.decode(buffer);
  } catch {
    throw new TypeError('COMPACTION_IMAGE_INVALID');
  }
}

export function captureCompactionReview(canonicalText) {
  const expected = digest(canonicalText);
  return image => timingSafeEqual(expected, digest(decodeCanonicalLog(image)));
}
