#!/usr/bin/env node
/**
 * APPS Downloader — generator catalog.json
 *
 * Memeriksa sumber update 20 aplikasi katalog `mikhaylaAPPS`, lalu menulis
 * `catalog.json` yang dibaca TV (GitHub Pages). Dijalankan oleh GitHub Actions,
 * jadi TV tetap dapat update walau PC mati.
 *
 * Pakai:
 *   node update-catalog.mjs [--out catalog.json] [--only id1,id2] [--verbose]
 *
 * Tanpa dependensi (Node 18+ / fetch bawaan).
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const argv = process.argv.slice(2);
const opt = { out: 'catalog.json', only: null, verbose: false };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--out') opt.out = argv[++i];
  else if (a === '--only') opt.only = argv[++i].split(',').map((s) => s.trim());
  else if (a === '--verbose' || a === '-v') opt.verbose = true;
}

const log = (...args) => console.log(...args);
const warn = (...args) => console.warn('WARN', ...args);

// ---------------------------------------------------------------------------
// Konfigurasi 20 aplikasi
// ---------------------------------------------------------------------------
// kind:
//   github_release   -> GitHub Releases terbaru (asset dipilih via assetMatch)
//   github_raw_json  -> satu file JSON berisi versionCode/versionName/apkUrl
//   github_raw_list  -> file APK di root repo, versi tertinggi menang
//   sfile            -> cari di Sfile, verifikasi hash lewat halaman file
//   manual           -> hanya MediaFire (tidak ada sumber otomatis)
const APPS = [
  {
    id: 'adixtream',
    name: 'AdiXtream',
    aliases: ['AdiXtream', 'Adi Xtream'],
    package: 'com.adixtream.app',
    kind: 'sfile',
    query: 'AdiXtream',
    titleMatch: /adi\s*xtream/i,
    // MOD 4.8.5 = 77.75 MiB; rilis resmi 74.5 MiB -> pilih klaster MOD.
    sizeBand: [78_000_000, 82_000_000],
    pin: 'pt0EQAKl0H2',
  },
  {
    id: 'aura-tv',
    name: 'Aura TV',
    aliases: ['Aura TV', 'AuraTV', 'Aura'],
    package: 'com.luthpunk.aurastream',
    kind: 'github_raw_json',
    url: 'https://raw.githubusercontent.com/luthpunk/aura-tv-assets/main/update.json',
  },
  {
    id: 'bone-tv',
    name: 'BONE TV',
    aliases: ['BONE TV', 'BONETV', 'Bone TV'],
    package: '',
    kind: 'sfile',
    query: 'BONE TV',
    titleMatch: /bone\s*tv/i,
    sizeBand: [10_500_000, 12_500_000],
    pin: 'FtnzaVsXX0r',
  },
  {
    id: 'cloudstream',
    name: 'CloudStream',
    aliases: ['CloudStream', 'Cloud Stream'],
    package: 'com.lagradost.cloudstream3',
    kind: 'sfile',
    query: 'CloudStream MOD',
    titleMatch: /cloudstream/i,
    sizeBand: [78_000_000, 82_000_000],
    // MOD Bayu Stecu memakai package sendiri (com.bayustecu.stecustream).
    allowPackageMismatch: true,
    pin: 'tRODxbuEjV6',
  },
  {
    id: 'dopaminetv',
    name: 'DopamineTV',
    aliases: ['DopamineTV', 'Dopamine TV'],
    package: 'com.dopaminetv',
    kind: 'sfile',
    query: 'DopamineTV',
    titleMatch: /dopamine\s*tv/i,
    sizeBand: [17_000_000, 18_500_000],
    pin: 'nToi5dbLjIj',
  },
  {
    id: 'faae-tv',
    name: 'FaaeTV',
    aliases: ['FaaeTV', 'Faae TV'],
    package: 'com.faae.faaetv',
    kind: 'github_release',
    repo: 'Ferarchel28/FaaeTV',
    assetMatch: /\.apk$/i,
  },
  {
    id: 'fctv33',
    name: 'FCTV33 TV',
    aliases: ['FCTV33', 'FCTV33 TV'],
    // com.fctv77.app adalah aplikasi kembar; hanya com.fctv77.tv yang dipakai.
    package: 'com.fctv77.tv',
    kind: 'sfile',
    query: 'FCTV33',
    titleMatch: /fctv\s*33/i,
    sizeBand: [20_000_000, 23_000_000],
    pin: 'r4OZm8bDcJP',
  },
  {
    id: 'gvision',
    name: 'Gvision V3',
    aliases: ['Gvision V3', 'Gvision', 'Gvision TV', 'GVision'],
    package: '',
    kind: 'sfile',
    query: 'Gvision V3',
    titleMatch: /g\s*vision/i,
    sizeBand: [8_500_000, 10_000_000],
    pin: 'hwjkKSODkwl',
  },
  {
    id: 'icn-playtv',
    name: 'iCN PlayTV',
    aliases: ['iCN PlayTV', 'iCNPlayTV', 'ICN PlayTV'],
    package: '',
    kind: 'sfile',
    query: 'iCN PlayTV',
    titleMatch: /icn\s*play\s*tv/i,
    sizeBand: [7_500_000, 9_000_000],
    pin: 'JELONsVxoWi',
  },
  {
    id: 'idlix',
    name: 'IDLIX',
    aliases: ['IDLIX', 'Idlix'],
    package: '',
    kind: 'manual',
    note: 'Belum ada sumber update; unduh manual dari folder mikhaylaAPPS.',
  },
  {
    id: 'ion-tv',
    name: 'ION TV',
    aliases: ['ION TV', 'IONTV'],
    package: 'com.ion.tv',
    kind: 'github_raw_list',
    repo: 'ion-tv/iontv',
    branch: 'main',
    fileMatch: /^ion-tv-(\d+(?:\.\d+)+)\.apk$/i,
  },
  {
    id: 'kltra-tv',
    name: 'KltraTV',
    aliases: ['KltraTV', 'Kltra TV', 'Kltratv'],
    package: 'com.kltra.tv',
    kind: 'sfile',
    query: 'Kltratv',
    titleMatch: /kltra/i,
    sizeBand: [13_000_000, 17_000_000],
    pin: 'ViL6ARkuEd6',
  },
  {
    id: 'kotakawan',
    name: 'KotakAwan',
    aliases: ['KotakAwan', 'Kotak Awan'],
    package: 'com.kotakawan.app',
    kind: 'github_release',
    repo: 'ssemyy-sds/kotakawan',
    assetMatch: /\.apk$/i,
  },
  {
    id: 'mbah-kliwon',
    name: 'MBAH KLIWON KARAOKE TV',
    aliases: ['MBAH KLIWON KARAOKE TV', 'MBAH KLIWON', 'KLIWON'],
    package: '',
    kind: 'manual',
    note: 'Belum ada sumber update; unduh manual dari folder mikhaylaAPPS.',
  },
  {
    id: 'moviebox-tv',
    name: 'MovieBoxTV',
    aliases: ['MovieBoxTV', 'MovieBox TV', 'MovieBox'],
    package: 'com.community.mbox.tv',
    kind: 'sfile',
    query: 'MovieBoxTV',
    titleMatch: /movie\s*box/i,
    sizeBand: [40_000_000, 45_000_000],
    // Pin ke build dengan versionCode lebih tinggi: oRrvc85dcja punya
    // versionCode 50040022 < 50040025 yang terpasang, jadi bukan update.
    pin: 'jkzYQIKKiyn',
  },
  {
    id: 'smarttube',
    name: 'SmartTube',
    aliases: ['SmartTube', 'Smart Tube'],
    package: 'com.teamsmart.videomanager.tv',
    kind: 'github_release',
    repo: 'yuliskov/SmartTube',
    assetMatch: /stable.*universal.*\.apk$/i,
    assetFallback: /universal.*\.apk$/i,
  },
  {
    id: 'tivora',
    name: 'TIVORA',
    aliases: ['TIVORA', 'Tivora V1.3', 'TIVORA V1.3'],
    package: '',
    kind: 'sfile',
    query: 'TIVORA',
    titleMatch: /tivora/i,
    sizeBand: [4_000_000, 5_000_000],
    pin: 'updcXSWJG1c',
  },
  {
    id: 'tyvix',
    name: 'TYVIX',
    aliases: ['TYVIX', 'Tyvix'],
    package: '',
    kind: 'manual',
    note: 'Kandidat Sfile tidak cocok versi/ukuran; unduh manual dari mikhaylaAPPS.',
  },
  {
    id: 'youtube-khusus-tv',
    name: 'YouTube Khusus TV Android (Tanpa Iklan)',
    aliases: [
      'YouTube Khusus TV Android (Tanpa Iklan)',
      'YouTube Khusus TV',
      'YouTube Tanpa Iklan',
      'Youtube Khusus TV',
    ],
    package: '',
    kind: 'sfile',
    query: 'YouTube Khusus TV',
    titleMatch: /youtube\s*khusus\s*tv/i,
    sizeBand: [40_000_000, 44_000_000],
    pin: 'SWwN0fWwFxG',
  },
  {
    id: 'youtube-no-iklan',
    name: 'Youtube No iklan',
    aliases: ['Youtube No iklan', 'YouTube No Iklan', 'TizenTube', 'Youtube No ads'],
    package: 'io.gh.reisxd.tizentube.cobalt',
    kind: 'github_release',
    repo: 'reisxd/TizenTubeCobalt',
    assetMatch: /^cobalt-arm\.apk$/i,
    assetFallback: /^cobalt-arm.*\.apk$/i,
  },
];

// ---------------------------------------------------------------------------
// HTTP util
// ---------------------------------------------------------------------------
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function http(url, init = {}) {
  const headers = Object.assign(
    {
      'User-Agent': UA,
      'Accept-Language': 'en-US,en;q=0.9',
      'Accept-Encoding': 'identity',
    },
    init.headers || {},
  );
  const res = await fetch(url, { ...init, headers, redirect: 'follow' });
  const buf = Buffer.from(await res.arrayBuffer());
  return { res, buf, text: () => buf.toString('utf8') };
}

async function getText(url, headers) {
  const { res, text } = await http(url, { headers });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  return text();
}

async function getJson(url, headers) {
  return JSON.parse(await getText(url, { Accept: 'application/vnd.github+json', ...headers }));
}

async function head(url) {
  try {
    const res = await fetch(url, { method: 'HEAD', headers: { 'User-Agent': UA }, redirect: 'follow' });
    const len = res.headers.get('content-length');
    return { ok: res.ok, status: res.status, size: len ? Number(len) : 0, url: res.url };
  } catch (e) {
    return { ok: false, status: 0, size: 0, url };
  }
}

/** Range GET; mengembalikan Buffer (atau null). */
async function rangeGet(url, start, end, headers) {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': UA,
        Range: `bytes=${start}-${end}`,
        'Accept-Encoding': 'identity',
        ...headers,
      },
      redirect: 'follow',
    });
    if (res.status !== 200 && res.status !== 206) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch (e) {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Baca AndroidManifest (package, versionCode, versionName) lewat Range
// ---------------------------------------------------------------------------
function u16(buf, at) {
  if (at < 0 || at + 2 > buf.length) return 0;
  return buf.readUInt16LE(at);
}
function u32(buf, at) {
  if (at < 0 || at + 4 > buf.length) return 0;
  return buf.readUInt32LE(at);
}

async function apkMeta(url, headers) {
  try {
    const headRes = await head(url);
    const total = headRes.size;
    if (!total || total < 1024) return null;
    const tailLen = Math.min(total, 65536);
    const tail = await rangeGet(url, total - tailLen, total - 1, headers);
    if (!tail) return null;
    let eocd = -1;
    for (let i = tail.length - 22; i >= 0; i--) {
      if (u32(tail, i) === 0x06054b50) {
        eocd = i;
        break;
      }
    }
    if (eocd < 0) return null;
    const cdSize = u32(tail, eocd + 12);
    const cdOffset = u32(tail, eocd + 16);
    if (!cdSize || cdSize > 2 * 1024 * 1024) return null;
    const tailStart = total - tailLen;
    let dir;
    if (cdOffset >= tailStart) {
      dir = tail.subarray(cdOffset - tailStart, cdOffset - tailStart + cdSize);
    } else {
      dir = await rangeGet(url, cdOffset, cdOffset + cdSize - 1, headers);
    }
    if (!dir) return null;
    let at = 0;
    while (at + 46 <= dir.length) {
      if (u32(dir, at) !== 0x02014b50) break;
      const method = u16(dir, at + 10);
      const compressed = u32(dir, at + 20);
      const nameLen = u16(dir, at + 28);
      const extraLen = u16(dir, at + 30);
      const commentLen = u16(dir, at + 32);
      const localOffset = u32(dir, at + 42);
      const name = dir.subarray(at + 46, at + 46 + nameLen).toString('utf8');
      if (name === 'AndroidManifest.xml') {
        const header = await rangeGet(url, localOffset, localOffset + 29, headers);
        if (!header || header.length < 30) return null;
        const localNameLen = u16(header, 26);
        const localExtraLen = u16(header, 28);
        const dataStart = localOffset + 30 + localNameLen + localExtraLen;
        const packed = await rangeGet(url, dataStart, dataStart + compressed - 1, headers);
        if (!packed) return null;
        let xml = packed;
        if (method !== 0) {
          try {
            xml = zlib.inflateRawSync(packed);
          } catch (e) {
            return null;
          }
        }
        const parsed = parseAxml(xml);
        if (parsed) parsed.size = total;
        return parsed;
      }
      at += 46 + nameLen + extraLen + commentLen;
    }
    return null;
  } catch (e) {
    if (opt.verbose) warn('apkMeta', url, e.message);
    return null;
  }
}

function parseAxml(data) {
  if (u16(data, 0) !== 0x0003) return null;
  let offset = u16(data, 2);
  let strings = null;
  while (offset + 8 <= data.length) {
    const type = u16(data, offset);
    const headerSize = u16(data, offset + 2);
    const size = u32(data, offset + 4);
    if (size < 8 || offset + size > data.length) break;
    if (type === 0x0001) {
      strings = readStringPool(data, offset, headerSize);
    } else if (type === 0x0102 && strings) {
      const found = readStartElement(data, offset, headerSize, strings);
      if (found) return found;
    }
    offset += size;
  }
  return null;
}

function readStringPool(data, offset, headerSize) {
  const count = u32(data, offset + 8);
  if (!count || count > 100000) return null;
  const flags = u32(data, offset + 16);
  const stringsStart = u32(data, offset + 20);
  const utf8 = (flags & 0x100) !== 0;
  const out = new Array(count);
  for (let i = 0; i < count; i++) {
    const rel = u32(data, offset + headerSize + i * 4);
    const at = offset + stringsStart + rel;
    if (at < 0 || at >= data.length) {
      out[i] = '';
      continue;
    }
    if (utf8) {
      let p = at;
      let len = data[p] & 0xff;
      if (len & 0x80) {
        len = ((len & 0x7f) << 8) | (data[p + 1] & 0xff);
        p += 2;
      } else p += 1;
      let blen = data[p] & 0xff;
      if (blen & 0x80) {
        blen = ((blen & 0x7f) << 8) | (data[p + 1] & 0xff);
        p += 2;
      } else p += 1;
      out[i] = data.subarray(p, p + blen).toString('utf8');
    } else {
      let p = at;
      let len = u16(data, p);
      p += 2;
      if (len & 0x8000) {
        len = ((len & 0x7fff) << 16) | u16(data, p);
        p += 2;
      }
      out[i] = data.subarray(p, p + len * 2).toString('utf16le');
    }
  }
  return out;
}

function readStartElement(data, offset, headerSize, strings) {
  const attrStart = u16(data, offset + headerSize + 8);
  const attrSize = u16(data, offset + headerSize + 10);
  const attrCount = u16(data, offset + headerSize + 12);
  if (attrSize < 20 || !attrCount) return null;
  const tag = strings[u32(data, offset + headerSize + 4)];
  if (tag !== 'manifest') return null;
  const base = offset + headerSize + attrStart;
  let pkg = '',
    versionCode = -1,
    versionName = '';
  for (let i = 0; i < attrCount; i++) {
    const at = base + i * attrSize;
    if (at + 20 > data.length) break;
    const name = strings[u32(data, at + 4)];
    const rawValue = u32(data, at + 8);
    const dataType = data[at + 15];
    const value = u32(data, at + 16);
    if (name === 'package') pkg = rawValue !== 0xffffffff ? strings[rawValue] : strings[value];
    else if (name === 'versionCode') versionCode = value | 0;
    else if (name === 'versionName')
      versionName = rawValue !== 0xffffffff ? strings[rawValue] : dataType === 3 ? strings[value] : '';
  }
  if (!pkg || versionCode < 0) return null;
  return { package: pkg, versionCode, versionName: versionName || '' };
}

// ---------------------------------------------------------------------------
// Sumber: GitHub
// ---------------------------------------------------------------------------
const GH = 'https://api.github.com';
const ghHeaders = () => {
  const h = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  if (process.env.GITHUB_TOKEN) h.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return h;
};

/**
 * GitHub API anonim dibatasi 60 req/jam, jadi semua jalur API punya fallback
 * HTML (halaman rilis & daftar berkas), yang tidak memakai kuota.
 */
async function latestTagFromHtml(repo) {
  const res = await fetch(`https://github.com/${repo}/releases/latest`, {
    headers: { 'User-Agent': UA },
    redirect: 'follow',
  });
  const finalUrl = res.url || '';
  const m = /\/releases\/tag\/(.+)$/.exec(finalUrl);
  if (m) return decodeURIComponent(m[1]);
  const html = await res.text();
  const at = /\/releases\/tag\/([^"']+)/.exec(html);
  return at ? decodeURIComponent(at[1]) : '';
}

async function assetsFromHtml(repo, tag) {
  const url = `https://github.com/${repo}/releases/expanded_assets/${encodeURIComponent(tag)}`;
  const html = await getText(url);
  const out = [];
  const re = /href="(\/[^"]+\/releases\/download\/[^"]+)"[\s\S]{0,600}?<\/a>[\s\S]{0,400}?<span[^>]*>\s*([\d.]+\s*[KMG]B)\s*<\/span>/g;
  let m;
  while ((m = re.exec(html))) {
    const href = m[1];
    const name = decodeURIComponent(href.split('/').pop());
    out.push({
      name,
      browser_download_url: `https://github.com${href}`,
      size: sizeFromLabel(m[2]),
      digest: '',
    });
  }
  if (!out.length) {
    // Tanpa label ukuran: ambil semua tautan unduhan apa adanya.
    const re2 = /href="(\/[^"]+\/releases\/download\/[^"]+)"/g;
    while ((m = re2.exec(html))) {
      const href = m[1];
      const name = decodeURIComponent(href.split('/').pop());
      if (!out.some((o) => o.name === name)) {
        out.push({
          name,
          browser_download_url: `https://github.com${href}`,
          size: 0,
          digest: '',
        });
      }
    }
  }
  return out;
}

function sizeFromLabel(label) {
  const m = /([\d.]+)\s*([KMG])B/i.exec(label || '');
  if (!m) return 0;
  const n = Number(m[1]);
  const mult = m[2].toUpperCase() === 'G' ? 1024 ** 3 : m[2].toUpperCase() === 'M' ? 1024 ** 2 : 1024;
  return Math.round(n * mult);
}

async function latestRelease(app) {
  try {
    const release = await getJson(`${GH}/repos/${app.repo}/releases/latest`, ghHeaders());
    return {
      tag: release.tag_name,
      published_at: release.published_at || '',
      assets: Array.isArray(release.assets) ? release.assets : [],
    };
  } catch (e) {
    if (opt.verbose) warn('releases API', app.repo, e.message);
    const tag = await latestTagFromHtml(app.repo);
    if (!tag) throw new Error(`rilis ${app.repo} tidak terbaca`);
    return { tag, published_at: '', assets: await assetsFromHtml(app.repo, tag) };
  }
}

async function fromGithubRelease(app) {
  const release = await latestRelease(app);
  const assets = release.assets;
  let asset = assets.find((a) => app.assetMatch && app.assetMatch.test(a.name));
  if (!asset && app.assetFallback) {
    asset = assets.find((a) => app.assetFallback.test(a.name));
  }
  if (!asset) throw new Error(`asset tidak ditemukan di ${app.repo}`);
  const meta = await apkMeta(asset.browser_download_url);
  return {
    version_name: meta?.versionName || release.tag.replace(/^v/i, ''),
    version_code: meta?.versionCode ?? -1,
    package: meta?.package || app.package,
    size: asset.size || meta?.size || 0,
    sha256: (asset.digest || '').replace(/^sha256:/i, ''),
    download_url: asset.browser_download_url,
    source: 'github_release',
    source_url: `https://github.com/${app.repo}/releases/latest`,
    tag: release.tag,
    published_at: release.published_at || '',
  };
}

async function fromGithubRawJson(app) {
  const info = await getJson(app.url);
  const download = info.apkUrl || info.apk_url || '';
  const meta = download ? await apkMeta(download) : null;
  return {
    version_name: info.versionName || meta?.versionName || '',
    version_code: Number(info.versionCode ?? meta?.versionCode ?? -1),
    package: meta?.package || app.package,
    size: Number(info.fileSize || info.size || meta?.size || 0),
    sha256: String(info.sha256 || '').toLowerCase(),
    download_url: download,
    source: 'github_raw_json',
    source_url: app.url,
    published_at: info.updatedAt || info.updated_at || '',
  };
}

async function fromGithubRawList(app) {
  const branch = app.branch || 'main';
  let files = [];
  try {
    const list = await getJson(`${GH}/repos/${app.repo}/contents/?ref=${branch}`, ghHeaders());
    files = (Array.isArray(list) ? list : [])
      .filter((f) => f.type === 'file' && app.fileMatch.test(f.name))
      .map((f) => ({ name: f.name, url: f.download_url, size: f.size, v: f.name.match(app.fileMatch)[1] }));
  } catch (e) {
    if (opt.verbose) warn('contents API', app.repo, e.message);
    // Fallback: baca daftar berkas dari HTML repo (tanpa kuota API).
    const html = await getText(`https://github.com/${app.repo}/tree/${branch}`);
    const re = /"name":"(ion-tv-[^"]+\.apk)"/g;
    let m;
    while ((m = re.exec(html))) {
      const name = m[1];
      const hit = name.match(app.fileMatch);
      if (!hit) continue;
      files.push({
        name,
        url: `https://raw.githubusercontent.com/${app.repo}/${branch}/${name}`,
        size: 0,
        v: hit[1],
      });
    }
    // Dedup (HTML bisa memuat nama yang sama lebih dari sekali).
    files = [...new Map(files.map((f) => [f.name, f])).values()];
  }
  const sorted = files
    .map((f) => ({ ...f, cmp: f.v.split('.').map(Number) }))
    .sort((a, b) => {
      for (let i = 0; i < Math.max(a.cmp.length, b.cmp.length); i++) {
        const d = (b.cmp[i] || 0) - (a.cmp[i] || 0);
        if (d) return d;
      }
      return 0;
    });
  if (!sorted.length) throw new Error(`tidak ada APK di ${app.repo}`);
  const best = sorted[0];
  const meta = await apkMeta(best.url);
  return {
    version_name: meta?.versionName || best.v,
    version_code: meta?.versionCode ?? -1,
    package: meta?.package || app.package,
    size: best.size || meta?.size || 0,
    sha256: '',
    download_url: best.url,
    source: 'github_raw_file',
    source_url: `https://github.com/${app.repo}`,
  };
}

// ---------------------------------------------------------------------------
// Sumber: Sfile
// ---------------------------------------------------------------------------
function parseSizeMiB(text) {
  const m = /([\d.,]+)\s*(MB|GB|KB)/i.exec(text || '');
  if (!m) return 0;
  const n = Number(m[1].replace(',', '.'));
  const unit = m[2].toUpperCase();
  if (unit === 'GB') return Math.round(n * 1024 * 1024 * 1024);
  if (unit === 'KB') return Math.round(n * 1024);
  return Math.round(n * 1024 * 1024); // "MB" Sfile sebenarnya MiB
}

function parseSfileSearch(html) {
  const out = [];
  const re = /<a href="https:\/\/sfile\.co\/([A-Za-z0-9]+)"[^>]*class="search-result-link block[^"]*"[^>]*>([\s\S]*?)<\/a>[\s\S]{0,400}?<p class="mt-1 text-xs[^"]*">\s*([^<]+)<\/p>/g;
  let m;
  while ((m = re.exec(html))) {
    const sizeText = m[3].trim();
    const parts = sizeText.split('•');
    out.push({
      id: m[1],
      title: m[2].replace(/\s+/g, ' ').trim(),
      size: parseSizeMiB(parts[0] || ''),
      uploaded: (parts[1] || '').trim(),
    });
  }
  return out;
}

function versionFromTitle(title) {
  const m = /(\d+(?:\.\d+){1,3})/.exec(title || '');
  if (!m) return null;
  return m[1].split('.').map(Number);
}

function cmpVersion(a, b) {
  if (!a && !b) return 0;
  if (!a) return -1;
  if (!b) return 1;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] || 0) - (b[i] || 0);
    if (d) return d;
  }
  return 0;
}

async function sfileSearchAll(app) {
  const candidates = [];
  const pages = 2;
  for (let page = 1; page <= pages; page++) {
    const url =
      page === 1
        ? `https://sfile.co/search?q=${encodeURIComponent(app.query)}`
        : `https://sfile.co/search?q=${encodeURIComponent(app.query)}&page=${page}`;
    let html;
    try {
      html = await getText(url);
    } catch (e) {
      break;
    }
    const rows = parseSfileSearch(html);
    if (!rows.length) break;
    for (const r of rows) {
      if (!app.titleMatch.test(r.title)) continue;
      if (app.sizeBand && r.size && (r.size < app.sizeBand[0] || r.size > app.sizeBand[1])) continue;
      candidates.push({ ...r, ver: versionFromTitle(r.title) });
    }
    await sleep(600);
  }
  // Yang versinya paling tinggi didahulukan; versionCode tetap diverifikasi
  // nanti lewat AndroidManifest.
  candidates.sort((a, b) => cmpVersion(b.ver, a.ver) || b.size - a.size);
  return candidates;
}

const SFILE_JSONLD = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;

function sfileScriptObjects(html) {
  const out = [];
  let m;
  SFILE_JSONLD.lastIndex = 0;
  while ((m = SFILE_JSONLD.exec(html))) {
    try {
      out.push(JSON.parse(m[1]));
    } catch (e) {
      /* abaikan */
    }
  }
  return out;
}

function findMediaObject(list) {
  for (const o of list) {
    if (!o || typeof o !== 'object') continue;
    if (o['@type'] === 'MediaObject' || o['@type'] === 'VideoObject') return o;
    if (Array.isArray(o['@graph'])) {
      const hit = findMediaObject(o['@graph']);
      if (hit) return hit;
    }
  }
  return null;
}

async function sfileFileInfo(id) {
  const url = `https://sfile.co/${id}`;
  const html = await getText(url);
  const media = findMediaObject(sfileScriptObjects(html));
  let name = media?.name || '';
  let size = Number(media?.contentSize || 0);
  if (typeof media?.contentSize === 'string') size = parseSizeMiB(media.contentSize);
  let version = media?.version ? String(media.version) : '';
  let sha256 = '';
  if (media?.sha256) sha256 = String(media.sha256).toLowerCase();
  if (!sha256) {
    const m = /sha256["'\s:=]+([a-f0-9]{64})/i.exec(html);
    if (m) sha256 = m[1].toLowerCase();
  }
  if (!name) {
    const m = /<title>Download ([^<]+)<\/title>/i.exec(html);
    if (m) name = m[1].trim();
  }
  if (!version) {
    const m = /version["'\s:=]+v?([\d.]+)/i.exec(html);
    if (m) version = m[1];
  }
  // Angka "contentSize" Sfile = MiB walau ditulis MB.
  if (size && size < 1000) size = Math.round(size * 1024 * 1024);
  return { id, url, name, size, version, sha256, html };
}

/** Scrape download page sfile → URL CDN (sama seperti yang dipakai browser). */
async function sfileDirect(id) {
  const cookies = new Map();
  const cookieHeader = () =>
    [...cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  const saveCookies = (res) => {
    const list =
      typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    for (const line of list) {
      const pair = line.split(';')[0];
      const eq = pair.indexOf('=');
      if (eq > 0) cookies.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
    }
  };
  const referer = `https://sfile.co/${id}`;
  const first = await fetch(referer, { headers: { 'User-Agent': UA }, redirect: 'follow' });
  saveCookies(first);
  const html1 = await first.text();
  const dw = /data-dw-url="([^"]+)"/.exec(html1);
  if (!dw) return '';
  const downloadPage = dw[1].replace(/&amp;/g, '&');
  await sleep(400);
  const second = await fetch(downloadPage, {
    headers: { 'User-Agent': UA, Cookie: cookieHeader(), Referer: referer },
    redirect: 'follow',
  });
  saveCookies(second);
  const html2 = await second.text();
  if (html2.includes('Expired Download Link')) return '';
  const unescaped = html2.replace(/\\\//g, '/');
  const cdn = /(https:\/\/download\d+\.sfile\.co\/downloadfile\/[^"']+)/.exec(unescaped);
  if (cdn) return cdn[1].replace(/&amp;/g, '&');
  const direct = /data-direct-download="([^"]+)"/.exec(html2);
  if (direct) {
    let url = direct[1].replace(/&amp;/g, '&');
    const at = url.lastIndexOf('&is=');
    if (at > 0) url = `${url.slice(0, at)}?${url.slice(at + 1)}`;
    return url;
  }
  return '';
}

async function fromSfile(app) {
  // Kandidat: pin (sudah dikurasi manual) di depan, sisanya dari pencarian.
  let found = [];
  if (app.pin) {
    found.push({ id: app.pin, title: app.pin, size: 0, pinned: true });
  }
  try {
    found = found.concat((await sfileSearchAll(app)) || []);
  } catch (e) {
    if (opt.verbose) warn('sfile search', app.id, e.message);
  }
  const seen = new Set();
  const candidates = found
    .filter((c) => {
      if (!c || !c.id || seen.has(c.id)) return false;
      seen.add(c.id);
      return true;
    })
    .slice(0, 5);

  async function inspect(cand) {
    let info;
    try {
      info = await sfileFileInfo(cand.id);
    } catch (e) {
      return null;
    }
    let url = '';
    try {
      url = await sfileDirect(cand.id);
    } catch (e) {
      if (opt.verbose) warn('sfile direct', cand.id, e.message);
    }
    const meta = url ? await apkMeta(url) : null;
    if (opt.verbose) {
      log(
        `     sfile ${cand.id}${cand.pinned ? ' (pin)' : ''} ` +
          `code=${meta?.versionCode ?? '-'} pkg=${meta?.package ?? '-'} ` +
          `size=${fmtSize(meta?.size)} ${info.name}`,
      );
    }
    return { info, meta: meta || null, url };
  }

  // Pin adalah pilihan yang sudah diverifikasi: pakai kalau bisa dibaca,
  // supaya pre-release/kembar dengan versionCode raksasa tidak menang.
  if (candidates.length && candidates[0].pinned) {
    const row = await inspect(candidates[0]);
    if (row && row.meta) return sfileResult(app, row);
    if (row) candidates.fallback = row;
  }

  let best = candidates.fallback || null;
  for (const cand of candidates) {
    if (cand.pinned && best && best.meta) continue;
    if (!cand.pinned) {
      const row = await inspect(cand);
      if (!row) continue;
      const meta = row.meta;
      if (!meta) {
        if (!best) best = row;
        continue;
      }
      // Package harus sama supaya update tidak menjadi aplikasi kembar.
      // Pengecualian hanya untuk mod yang memang punya package sendiri
      // (CloudStream MOD = com.bayustecu.stecustream).
      if (!app.allowPackageMismatch && app.package && meta.package
          && meta.package !== app.package) {
        continue;
      }
      if (!best || !best.meta || meta.versionCode > best.meta.versionCode) {
        best = row;
      }
    }
    await sleep(300);
  }
  if (!best) throw new Error('kandidat Sfile tidak ditemukan');
  return sfileResult(app, best);
}

function sfileResult(app, row) {
  const meta = row.meta;
  return {
    version_name: meta?.versionName || row.info.version || '',
    version_code: meta?.versionCode ?? -1,
    package: meta?.package || app.package,
    size: meta?.size || row.info.size || 0,
    sha256: row.info.sha256 || '',
    // Link CDN Sfile bertanda tangan & cepat kedaluwarsa, jadi TV selalu
    // menyelesaikan ulang dari halaman file (page_url) saat mengunduh.
    download_url: '',
    page_url: row.info.url,
    source: 'sfile',
    source_url: row.info.url,
    upload_name: row.info.name,
    probe_url: row.url,
  };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function buildApp(app) {
  if (app.kind === 'manual') {
    return {
      id: app.id,
      name: app.name,
      aliases: app.aliases,
      package: app.package,
      version_name: '',
      version_code: -1,
      size: 0,
      sha256: '',
      download_url: '',
      page_url: '',
      source: 'mediafire',
      source_url: '',
      manual: true,
      status: 'manual',
      note: app.note || '',
    };
  }
  let data;
  if (app.kind === 'github_release') data = await fromGithubRelease(app);
  else if (app.kind === 'github_raw_json') data = await fromGithubRawJson(app);
  else if (app.kind === 'github_raw_list') data = await fromGithubRawList(app);
  else if (app.kind === 'sfile') data = await fromSfile(app);
  else throw new Error(`kind tidak dikenal: ${app.kind}`);

  const versionCode = Number(data.version_code);
  return {
    id: app.id,
    name: app.name,
    aliases: app.aliases,
    package: data.package || app.package || '',
    version_name: data.version_name || '',
    version_code: Number.isFinite(versionCode) && versionCode > 0 ? versionCode : -1,
    size: Number(data.size) || 0,
    sha256: String(data.sha256 || '').toLowerCase(),
    download_url: data.download_url || '',
    page_url: data.page_url || '',
    source: data.source,
    source_url: data.source_url || '',
    manual: false,
    status: 'ok',
  };
}

async function main() {
  const apps = opt.only ? APPS.filter((a) => opt.only.includes(a.id)) : APPS;
  const results = [];
  for (const app of apps) {
    const started = Date.now();
    try {
      const row = await buildApp(app);
      results.push(row);
      log(
        `ok   ${row.id.padEnd(20)} ${String(row.version_name || '-').padEnd(24)} ` +
          `code=${String(row.version_code).padEnd(10)} ${fmtSize(row.size).padEnd(10)} ` +
          `${row.source} ${((Date.now() - started) / 1000).toFixed(1)}s`,
      );
    } catch (e) {
      warn(`${app.id}: ${e.message}`);
      results.push({
        id: app.id,
        name: app.name,
        aliases: app.aliases,
        package: app.package || '',
        version_name: '',
        version_code: -1,
        size: 0,
        sha256: '',
        download_url: '',
        page_url: '',
        source: 'error',
        source_url: '',
        manual: false,
        status: 'error',
        note: e.message,
      });
    }
    await sleep(1200);
  }

  const doc = {
    schema: 1,
    updated_at: new Date().toISOString(),
    generator: 'apks-downloader/update-catalog',
    catalog_folder: 'mikhaylaAPPS',
    size_unit: 'byte',
    apps: results,
  };
  const outPath = path.resolve(opt.out);
  fs.writeFileSync(outPath, JSON.stringify(doc, null, 2) + '\n', 'utf8');
  const ok = results.filter((r) => r.status === 'ok').length;
  const manual = results.filter((r) => r.status === 'manual').length;
  const bad = results.filter((r) => r.status === 'error').length;
  log(`\n${outPath}: ${results.length} aplikasi (ok=${ok}, manual=${manual}, error=${bad})`);
  if (bad) process.exitCode = 1;
}

function fmtSize(bytes) {
  if (!bytes) return '-';
  return `${(bytes / 1048576).toFixed(1)} MiB`;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
