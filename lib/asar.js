'use strict';

const fs = require('fs');
const crypto = require('crypto');

const INTEGRITY_BLOCK_SIZE = 4 * 1024 * 1024; // 4 MiB, matches @electron/asar

function computeIntegrity(buf) {
  const hash = crypto.createHash('sha256').update(buf).digest('hex');
  const blocks = [];
  if (buf.length === 0) {
    blocks.push(crypto.createHash('sha256').update(Buffer.alloc(0)).digest('hex'));
  } else {
    for (let offset = 0; offset < buf.length; offset += INTEGRITY_BLOCK_SIZE) {
      const end = Math.min(offset + INTEGRITY_BLOCK_SIZE, buf.length);
      blocks.push(crypto.createHash('sha256').update(buf.subarray(offset, end)).digest('hex'));
    }
  }
  return {
    algorithm: 'SHA256',
    hash,
    blockSize: INTEGRITY_BLOCK_SIZE,
    blocks,
  };
}

/**
 * Reads an ASAR file's header tree and returns metadata + file reader helpers.
 */
function readAsar(asarPath) {
  const raw = fs.readFileSync(asarPath);
  if (raw.length < 16) {
    throw new Error(`Invalid ASAR file (too small): ${asarPath}`);
  }
  const u0 = raw.readUInt32LE(0);
  const headerSize = raw.readUInt32LE(4);
  const jsonLen = raw.readUInt32LE(12);
  if (u0 !== 4 || 16 + jsonLen > raw.length) {
    throw new Error(`Invalid ASAR header in ${asarPath}`);
  }
  const dataStart = 8 + headerSize;
  const headerJson = raw.toString('utf8', 16, 16 + jsonLen);
  const header = JSON.parse(headerJson);

  function getNode(relPath) {
    const parts = relPath.replace(/\\/g, '/').replace(/^\/+/, '').split('/').filter(Boolean);
    let cur = header;
    for (const part of parts) {
      if (!cur || !cur.files || !cur.files[part]) return null;
      cur = cur.files[part];
    }
    return cur;
  }

  function readFileBuffer(relPath) {
    const node = getNode(relPath);
    if (!node) throw new Error(`File not found in ASAR: ${relPath}`);
    if (node.files) throw new Error(`Path is a directory in ASAR: ${relPath}`);
    if (node.unpacked) throw new Error(`File is unpacked (outside ASAR payload): ${relPath}`);
    const offset = dataStart + Number(node.offset);
    return Buffer.from(raw.subarray(offset, offset + node.size));
  }

  function readFileText(relPath) {
    return readFileBuffer(relPath).toString('utf8');
  }

  return {
    raw,
    header,
    dataStart,
    getNode,
    readFileBuffer,
    readFileText,
  };
}

/**
 * Rebuilds an ASAR archive with the provided map of { [relPath]: Buffer | string }
 * replacements, updating all offsets, sizes, and SHA256 integrity hashes cleanly.
 */
function writePatchedAsar(srcAsarPath, dstAsarPath, replacements) {
  const archive = readAsar(srcAsarPath);
  const normalized = new Map();
  for (const [k, v] of Object.entries(replacements)) {
    const normKey = k.replace(/\\/g, '/').replace(/^\/+/, '');
    normalized.set(normKey, Buffer.isBuffer(v) ? v : Buffer.from(String(v), 'utf8'));
  }

  // Deep clone header tree so we don't mutate the original
  const newHeader = JSON.parse(JSON.stringify(archive.header));
  const payloadChunks = [];
  let currentOffset = 0;
  const applied = new Set();

  function walk(node, prefix) {
    if (!node.files) return;
    for (const [name, child] of Object.entries(node.files)) {
      const relPath = prefix ? `${prefix}/${name}` : name;
      if (child.files) {
        walk(child, relPath);
      } else if (child.link !== undefined || child.unpacked) {
        // Symlink or unpacked file: no bytes stored inside ASAR payload
        continue;
      } else {
        let buf;
        if (normalized.has(relPath)) {
          buf = normalized.get(relPath);
          applied.add(relPath);
          child.size = buf.length;
          if (child.integrity) {
            child.integrity = computeIntegrity(buf);
          }
        } else {
          const oldStart = archive.dataStart + Number(child.offset);
          buf = archive.raw.subarray(oldStart, oldStart + child.size);
        }
        child.offset = String(currentOffset);
        payloadChunks.push(buf);
        currentOffset += buf.length;
      }
    }
  }

  walk(newHeader, '');

  for (const key of normalized.keys()) {
    if (!applied.has(key)) {
      throw new Error(`Replacement target not found in ASAR: ${key}`);
    }
  }

  const jsonBuf = Buffer.from(JSON.stringify(newHeader), 'utf8');
  const paddedJsonLen = (jsonBuf.length + 3) & ~3;
  const padLen = paddedJsonLen - jsonBuf.length;
  const u2 = paddedJsonLen + 4;
  const u1 = u2 + 4;

  const prefixHdr = Buffer.alloc(16);
  prefixHdr.writeUInt32LE(4, 0);
  prefixHdr.writeUInt32LE(u1, 4);
  prefixHdr.writeUInt32LE(u2, 8);
  prefixHdr.writeUInt32LE(jsonBuf.length, 12);

  const padding = padLen > 0 ? Buffer.alloc(padLen) : Buffer.alloc(0);

  const outStream = fs.openSync(dstAsarPath, 'w');
  try {
    fs.writeSync(outStream, prefixHdr);
    fs.writeSync(outStream, jsonBuf);
    if (padding.length > 0) fs.writeSync(outStream, padding);
    for (const chunk of payloadChunks) {
      if (chunk.length > 0) fs.writeSync(outStream, chunk);
    }
  } finally {
    fs.closeSync(outStream);
  }

  // Verify readability & integrity of replaced files
  const verify = readAsar(dstAsarPath);
  for (const [key, expectedBuf] of normalized.entries()) {
    const actual = verify.readFileBuffer(key);
    if (!actual.equals(expectedBuf)) {
      throw new Error(`ASAR verification failed for ${key}`);
    }
    const node = verify.getNode(key);
    if (node.integrity) {
      const actualHash = crypto.createHash('sha256').update(actual).digest('hex');
      if (actualHash !== node.integrity.hash) {
        throw new Error(`ASAR SHA256 integrity mismatch for ${key}`);
      }
    }
  }

  return {
    patchedFiles: [...applied],
    totalBytes: 16 + paddedJsonLen + currentOffset,
  };
}

module.exports = {
  readAsar,
  writePatchedAsar,
  computeIntegrity,
};
