/* Pure-JS Uncompressed ZIP Archive Builder (CRC32 + Store Method 0)
   Generates 100% standard .zip files directly in the browser with zero external CDN risk.
*/
(function (global) {
  'use strict';

  const CRC_TABLE = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    CRC_TABLE[n] = c >>> 0;
  }

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function encodeUtf8(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    const arr = [];
    const s = unescape(encodeURIComponent(str));
    for (let i = 0; i < s.length; i++) arr.push(s.charCodeAt(i));
    return new Uint8Array(arr);
  }

  function createZipBlob(files) {
    // files: Array<{ name: string, content: string | Uint8Array }>
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const f of files) {
      const nameBytes = encodeUtf8(f.name);
      const dataBytes = (f.content instanceof Uint8Array) ? f.content : encodeUtf8(String(f.content ?? ''));
      const crc = crc32(dataBytes);
      const len = dataBytes.length;

      // Local File Header (30 bytes + name)
      const lh = new ArrayBuffer(30);
      const lv = new DataView(lh);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);       // version needed
      lv.setUint16(6, 0x0800, true);   // UTF-8 flag
      lv.setUint16(8, 0, true);        // store (no compression)
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0x5990, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, len, true);
      lv.setUint32(22, len, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);

      localParts.push(new Uint8Array(lh), nameBytes, dataBytes);

      // Central Directory Header (46 bytes + name)
      const ch = new ArrayBuffer(46);
      const cv = new DataView(ch);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0x5990, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, len, true);
      cv.setUint32(24, len, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);

      centralParts.push(new Uint8Array(ch), nameBytes);
      offset += 30 + nameBytes.length + len;
    }

    const centralStart = offset;
    let centralSize = 0;
    for (const p of centralParts) centralSize += p.length;

    // End of Central Directory Record (22 bytes)
    const eocd = new ArrayBuffer(22);
    const ev = new DataView(eocd);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, centralStart, true);
    ev.setUint16(20, 0, true);

    const parts = [...localParts, ...centralParts, new Uint8Array(eocd)];
    if (typeof Blob !== 'undefined') return new Blob(parts, { type: 'application/zip' });
    // Fallback Uint8Array (for non-DOM test environments like JavaScriptCore)
    const totalLen = parts.reduce((s, a) => s + a.length, 0);
    const merged = new Uint8Array(totalLen);
    let pos = 0;
    for (const a of parts) { merged.set(a, pos); pos += a.length; }
    return merged;
  }

  function downloadFile(filename, content, mime) {
    const blob = (content instanceof Blob) ? content : new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function downloadBlob(filename, blob) {
    return downloadFile(filename, blob, 'application/zip');
  }

  global.DecisionZip = { createZipBlob, downloadFile, downloadBlob };
})(window);
