import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  onSnapshot,
  writeBatch
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-storage.js";
import {
  getDatabase,
  ref as databaseRef,
  set,
  remove,
  get
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

const appEnv = (typeof window !== "undefined" && window.__APP_ENV__) ? window.__APP_ENV__ : {};
const firebaseConfig = {
  apiKey: appEnv.FIREBASE_API_KEY || "AIzaSyB0ZL4r72-G6XCapKvjA-cbOWJbjC9dNuI",
  authDomain: appEnv.FIREBASE_AUTH_DOMAIN || "sni-org-in.firebaseapp.com",
  projectId: appEnv.FIREBASE_PROJECT_ID || "sni-org-in",
  storageBucket: appEnv.FIREBASE_STORAGE_BUCKET || "sni-org-in.firebasestorage.app",
  messagingSenderId: appEnv.FIREBASE_MESSAGING_SENDER_ID || "717850324141",
  appId: appEnv.FIREBASE_APP_ID || "1:717850324141:web:17280789950030ea386a24"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);
const rtdb = getDatabase(app);

const WALLPAPERS = [
  { id: "aurora", name: "Aurora", url: "wallpapers/aurora.svg" },
  { id: "ocean", name: "Ocean", url: "wallpapers/ocean.svg" },
  { id: "sunset", name: "Sunset", url: "wallpapers/sunset.svg" },
  { id: "forest", name: "Forest", url: "wallpapers/forest.svg" },
  { id: "lavender", name: "Lavender", url: "wallpapers/lavender.svg" },
  { id: "midnight", name: "Midnight", url: "wallpapers/midnight.svg" },
  { id: "coral", name: "Coral", url: "wallpapers/coral.svg" }
];

const state = {
  user: null,
  localMode: false,
  dataBound: false,
  unsubs: [],
  items: [],
  folders: [],
  prefs: { theme: null, wallpaperId: "aurora", wallpaperData: null, view: "grid" },
  view: "grid",
  folderId: null,
  search: "",
  status: "all",
  mediaFilter: "all",
  sort: "date-asc",
  includeSubfolders: true,
  expandedFolders: new Set(),
  authMode: "signin",
  draft: { itemId: null, media: [], links: [], youtube: [] },
  draftFolderId: null,
  draftMoveId: null,
  detail: null,
  detailResolved: null,
  detailTabs: [],
  detailTab: 0,
  confirmAction: null,
  originalMedia: []
};

const mediaUrlCache = new Map();

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const calendarIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 2v4M16 2v4M3 10h18" stroke-linecap="round"/></svg>';
const playIcon = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m8 5 11 7-11 7V5Z"/></svg>';
const linkIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.2 1.2" stroke-linecap="round"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.2-1.2" stroke-linecap="round"/></svg>';
const imageIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="14" rx="3"/><circle cx="8.5" cy="10" r="1.5"/><path d="m4 17 5-4 4 3 3-2 5 4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const videoIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="6" width="14" height="12" rx="3"/><path d="m17 10 4-2v8l-4-2" stroke-linejoin="round"/></svg>';
const folderIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" stroke-linejoin="round"/></svg>';
const pencilIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h4l10-10-4-4L4 16v4Z" stroke-linejoin="round"/><path d="m14 6 4 4" stroke-linecap="round"/></svg>';
const trashIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13M10 11v6M14 11v6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const xIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6 6 18" stroke-linecap="round"/></svg>';
const uploadIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 16V4m0 0L8 8m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const uploadCloudIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 16V4m0 0L8 8m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"'`]/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
    "`": "&#96;"
  }[ch]));
}

const ALLOWED_IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"]);
const ALLOWED_VIDEO_MIME_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime"]);
const ALLOWED_IMAGE_EXTS = new Set(["jpg", "jpeg", "png", "webp", "gif"]);
const ALLOWED_VIDEO_EXTS = new Set(["mp4", "webm", "mov"]);
const BLOCKED_UPLOAD_EXTS = new Set(["svg", "html", "htm", "js", "mjs", "cjs", "php", "sh", "bash", "exe", "bat", "cmd", "ps1", "vbs", "jar", "msi"]);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const MAX_WALLPAPER_BYTES = 5 * 1024 * 1024;
const rateBuckets = new Map();

function checkRateLimit(bucket, maxCalls, windowMs) {
  const now = Date.now();
  const entries = (rateBuckets.get(bucket) || []).filter((ts) => now - ts < windowMs);
  if (entries.length >= maxCalls) return false;
  entries.push(now);
  rateBuckets.set(bucket, entries);
  return true;
}

function sanitizeFilename(name) {
  const base = String(name || "file")
    .replace(/[/\\]/g, "_")
    .replace(/\.\.+/g, ".")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 100);
  return base || "upload";
}

function validateUploadFile(file, kind = "media") {
  if (!file || typeof file.name !== "string") {
    return { ok: false, error: "Invalid file selected." };
  }
  const safeName = sanitizeFilename(file.name);
  const ext = (safeName.split(".").pop() || "").toLowerCase();
  const mime = String(file.type || "").toLowerCase();

  if (BLOCKED_UPLOAD_EXTS.has(ext) || mime === "image/svg+xml" || mime.includes("html") || mime.includes("javascript")) {
    return { ok: false, error: "This file type is blocked for security reasons." };
  }

  if (kind === "wallpaper") {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(mime) || !ALLOWED_IMAGE_EXTS.has(ext)) {
      return { ok: false, error: "Only JPG, PNG, WebP, or GIF images are allowed." };
    }
    if (file.size <= 0 || file.size > MAX_WALLPAPER_BYTES) {
      return { ok: false, error: "Wallpaper image must be under 5 MB." };
    }
    return { ok: true, isImage: true, ext: ext === "jpg" ? "jpeg" : ext, safeName };
  }

  const isImg = ALLOWED_IMAGE_MIME_TYPES.has(mime) && ALLOWED_IMAGE_EXTS.has(ext);
  const isVid = ALLOWED_VIDEO_MIME_TYPES.has(mime) && ALLOWED_VIDEO_EXTS.has(ext);
  if (!isImg && !isVid) {
    return { ok: false, error: "Unsupported file format. Allowed: JPG, PNG, WebP, GIF, MP4, WebM, MOV." };
  }
  if (isImg && (file.size <= 0 || file.size > MAX_IMAGE_BYTES)) {
    return { ok: false, error: "Images must be under 10 MB." };
  }
  if (isVid && (file.size <= 0 || file.size > MAX_VIDEO_BYTES)) {
    return { ok: false, error: "Videos must be under 100 MB." };
  }
  return { ok: true, isImage: isImg, ext: isImg ? (ext === "jpg" ? "jpeg" : ext) : ext, safeName };
}

function isSafeHttpUrl(value) {
  try {
    const parsed = new URL(String(value || "").trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch (e) {
    return false;
  }
}

function isSafeMediaUrl(value) {
  const s = String(value || "").trim();
  if (!s) return false;
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(s)) return true;
  if (/^data:video\/(mp4|webm);base64,[a-zA-Z0-9+/=]+$/i.test(s)) return true;
  return isSafeHttpUrl(s);
}

function isSafeImageDataUrl(value) {
  return /^data:image\/(jpeg|jpg|png|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(String(value || "").trim());
}

function uid() {
  if (window.crypto && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function defaultPrefs() {
  return { theme: null, wallpaperId: "aurora", wallpaperData: null, view: "grid" };
}

function defaultDateTimeLocal(daysAhead = 1) {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  date.setHours(9, 0, 0, 0);
  return toLocalInputValue(date.toISOString());
}

function toLocalInputValue(iso) {
  const date = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.minutes)}`;
}

function formatDate(iso) {
  try {
    return new Intl.DateTimeFormat(undefined, { day: "2-digit", month: "short", year: "numeric" }).format(new Date(iso));
  } catch (error) {
    return "—";
  }
}

function formatTime(iso) {
  try {
    return new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  } catch (error) {
    return "—";
  }
}

function formatDateTime(iso) {
  return `${formatDate(iso)} · ${formatTime(iso)}`;
}

function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return "";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${value.toFixed(value >= 10 || index === 0 ? 0 : 1)} ${units[index]}`;
}

function normalizeUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  let candidate = "";
  if (/^https?:\/\//i.test(raw)) candidate = raw;
  else if (/^[\w-]+(\.[\w-]+)+([/?#].*)?$/i.test(raw)) candidate = `https://${raw}`;
  else return "";
  try {
    const parsed = new URL(candidate);
    return (parsed.protocol === "https:" || parsed.protocol === "http:") ? parsed.href : "";
  } catch (e) {
    return "";
  }
}

function parseYouTubeId(value) {
  const raw = String(value || "").trim();
  const patterns = [
    /(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/i,
    /^([\w-]{11})$/
  ];
  for (const pattern of patterns) {
    const match = raw.match(pattern);
    if (match) return match[1];
  }
  return null;
}

function getFolderById(folderId) {
  if (!folderId) return null;
  return state.folders.find((folder) => folder.id === folderId) || null;
}

function getFolderName(folderId) {
  return getFolderById(folderId)?.name || "My dates";
}

function getDescendantFolderIds(folderId) {
  const ids = new Set([folderId]);
  const walk = (id) => {
    state.folders
      .filter((folder) => folder.parentId === id)
      .forEach((child) => {
        if (!ids.has(child.id)) {
          ids.add(child.id);
          walk(child.id);
        }
      });
  };
  if (folderId) walk(folderId);
  return Array.from(ids);
}

function buildFolderTree(folders) {
  const map = new Map();
  folders.forEach((folder) => map.set(folder.id, { ...folder, children: [] }));
  const roots = [];
  map.forEach((folder) => {
    if (folder.parentId && map.has(folder.parentId)) map.get(folder.parentId).children.push(folder);
    else roots.push(folder);
  });
  return roots;
}

function folderItemCount(folderId) {
  const ids = getDescendantFolderIds(folderId);
  return state.items.filter((item) => ids.includes(item.folderId)).length;
}

function getFolderPath(folderId) {
  if (!folderId) return [];
  const folder = getFolderById(folderId);
  if (!folder) return [];
  const path = [folder.name];
  const seen = new Set([folder.id]);
  let parentId = folder.parentId;
  while (parentId && !seen.has(parentId)) {
    const parent = getFolderById(parentId);
    if (!parent) break;
    path.unshift(parent.name);
    seen.add(parent.id);
    parentId = parent.parentId;
  }
  return path;
}

function isPast(dateTime) {
  return new Date(dateTime).getTime() < Date.now();
}

function isToday(dateTime) {
  const date = new Date(dateTime);
  const now = new Date();
  return date.getFullYear() === now.getFullYear()
    && date.getMonth() === now.getMonth()
    && date.getDate() === now.getDate();
}

function countdownParts(target) {
  const diff = new Date(target).getTime() - Date.now();
  const future = diff >= 0;
  const totalSeconds = Math.floor(Math.abs(diff) / 1000);
  return {
    diff,
    future,
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor(totalSeconds / 3600) % 24,
    minutes: Math.floor(totalSeconds / 60) % 60,
    seconds: totalSeconds % 60
  };
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

function countdownHTML(target, full = false) {
  const parts = countdownParts(target);
  if (Number.isNaN(parts.diff)) return "Invalid date";
  if (Math.abs(parts.diff) < 1000) return '<span class="cd-units">Now</span>';
  const units = full
    ? [`${parts.days} Days`, `${parts.hours} Hours`, `${parts.minutes} Minutes`, `${parts.seconds} Seconds`]
    : [`${parts.days}d`, `${pad2(parts.hours)}h`, `${pad2(parts.minutes)}m`, `${pad2(parts.seconds)}s`];
  const separator = full ? ", " : " ";
  return `<span class="cd-units">${units.join(separator)}</span> <span class="cd-state">${parts.future ? "left" : "ago"}</span>`;
}

function getCover(item) {
  const media = item.media || [];
  const image = media.find((mediaItem) => mediaItem.type === "image");
  if (image) return { kind: "image", url: image.url, thumbnail: image.thumbnail };
  const video = media.find((mediaItem) => mediaItem.type === "video");
  if (video) return { kind: "video", url: video.url, thumbnail: video.thumbnail };
  const youtube = (item.youtube || [])[0];
  if (youtube) return { kind: "youtube", videoId: youtube.videoId };
  return { kind: "placeholder" };
}

function coverMarkup(cover) {
  if (cover.kind === "image" && isSafeMediaUrl(cover.url)) {
    return `<img src="${escapeHtml(cover.url)}" alt="" loading="lazy">`;
  }
  if (cover.kind === "video") {
    if (cover.thumbnail && isSafeMediaUrl(cover.thumbnail)) return `<img src="${escapeHtml(cover.thumbnail)}" alt="" loading="lazy">`;
    return `<div class="cover-play">${playIcon}</div>`;
  }
  if (cover.kind === "youtube") {
    return `<img src="https://i.ytimg.com/vi/${encodeURIComponent(cover.videoId)}/hqdefault.jpg" alt="" loading="lazy">`;
  }
  return `<div class="cover-play">${calendarIcon}</div>`;
}

function mediaSummary(item) {
  const media = item.media || [];
  const images = media.filter((mediaItem) => mediaItem.type === "image").length;
  const videos = media.filter((mediaItem) => mediaItem.type === "video").length;
  const youtube = (item.youtube || []).length;
  const links = (item.links || []).length;
  const summary = [];
  if (images) summary.push({ label: `Photos ${images}`, icon: imageIcon });
  if (videos) summary.push({ label: `Videos ${videos}`, icon: videoIcon });
  if (youtube) summary.push({ label: `YouTube ${youtube}`, icon: playIcon });
  if (links) summary.push({ label: `Links ${links}`, icon: linkIcon });
  return summary;
}

function mediaLabelFor(item, cover) {
  if (cover.kind === "image") return "Photo";
  if (cover.kind === "video") return "Video";
  if (cover.kind === "youtube") return "YouTube";
  if ((item.links || []).length) return "Link";
  return "No media";
}

function renderCard(item) {
  const folder = getFolderById(item.folderId);
  const cover = getCover(item);
  const summary = mediaSummary(item);
  return `
    <article class="item-card" data-action="open-detail" data-id="${item.id}">
      <div class="item-cover">
        ${coverMarkup(cover)}
        <span class="cover-badge">${escapeHtml(mediaLabelFor(item, cover))}</span>
      </div>
      <div class="item-body">
        <h3 class="item-title">${escapeHtml(item.title)}</h3>
        <div class="item-meta-row">
          <span class="chip-small folder-chip">${folderIcon} ${escapeHtml(getFolderName(item.folderId))}</span>
          ${summary.slice(0, 3).map((entry) => `<span class="chip-small">${entry.icon} ${escapeHtml(entry.label)}</span>`).join("")}
        </div>
        <div class="item-countdown ${isPast(item.dateTime) ? "past" : ""}" data-countdown-target="${escapeHtml(item.dateTime)}" data-countdown-full="false">${countdownHTML(item.dateTime, false)}</div>
        <div class="item-footer">
          <span class="item-date">${escapeHtml(formatDateTime(item.dateTime))}</span>
          <div class="quick-actions">
            <button type="button" class="icon-btn" data-action="edit-item" data-id="${item.id}" aria-label="Edit event">${pencilIcon}</button>
            <button type="button" class="icon-btn danger" data-action="delete-item" data-id="${item.id}" aria-label="Delete event">${trashIcon}</button>
          </div>
        </div>
      </div>
    </article>`;
}

function renderRow(item) {
  const cover = getCover(item);
  return `
    <div class="item-row" data-action="open-detail" data-id="${item.id}">
      <div class="row-cover">${coverMarkup(cover)}</div>
      <div class="row-main">
        <div class="row-title">${escapeHtml(item.title)}</div>
        <div class="row-details">${escapeHtml(item.details || "No details added.")}</div>
      </div>
      <div class="row-date">
        <div class="date-line">${escapeHtml(formatDate(item.dateTime))}</div>
        <div class="countdown-line" data-countdown-target="${escapeHtml(item.dateTime)}" data-countdown-full="false">${countdownHTML(item.dateTime, false)}</div>
      </div>
      <div class="row-folder">
        <span class="chip-small folder-chip">${folderIcon} ${escapeHtml(getFolderName(item.folderId))}</span>
      </div>
      <div class="row-actions">
        <button type="button" class="icon-btn" data-action="edit-item" data-id="${item.id}" aria-label="Edit event">${pencilIcon}</button>
        <button type="button" class="icon-btn danger" data-action="delete-item" data-id="${item.id}" aria-label="Delete event">${trashIcon}</button>
      </div>
    </div>`;
}

function renderTableItem(item) {
  const cover = getCover(item);
  const summary = mediaSummary(item);
  return `
    <tr>
      <td><div class="table-cover">${coverMarkup(cover)}</div></td>
      <td>
        <div class="table-title">${escapeHtml(item.title)}</div>
        <div class="table-details">${escapeHtml(item.details || "No details added.")}</div>
      </td>
      <td><span class="chip-small folder-chip">${folderIcon} ${escapeHtml(getFolderName(item.folderId))}</span></td>
      <td>
        <div class="table-date">${escapeHtml(formatDate(item.dateTime))}</div>
        <div class="table-countdown" data-countdown-target="${escapeHtml(item.dateTime)}" data-countdown-full="false">${countdownHTML(item.dateTime, false)}</div>
      </td>
      <td><div class="table-meta">${summary.map((entry) => `<span class="chip-small">${entry.icon} ${escapeHtml(entry.label)}</span>`).join("")}</div></td>
      <td>
        <button type="button" class="icon-btn" data-action="edit-item" data-id="${item.id}" aria-label="Edit event">${pencilIcon}</button>
        <button type="button" class="icon-btn danger" data-action="delete-item" data-id="${item.id}" aria-label="Delete event">${trashIcon}</button>
      </td>
    </tr>`;
}

function getVisibleItems() {
  const query = state.search.trim().toLowerCase();
  let folderIds = null;
  if (state.folderId) {
    folderIds = state.includeSubfolders ? getDescendantFolderIds(state.folderId) : [state.folderId];
  }
  const list = state.items.filter((item) => {
    if (folderIds && !folderIds.includes(item.folderId)) return false;
    if (query) {
      const folderName = getFolderName(item.folderId).toLowerCase();
      const mediaNames = (item.media || []).map((mediaItem) => mediaItem.name || "").join(" ").toLowerCase();
      const haystack = `${item.title} ${item.details || ""} ${folderName} ${mediaNames}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    if (state.status === "upcoming" && isPast(item.dateTime)) return false;
    if (state.status === "past" && !isPast(item.dateTime)) return false;
    if (state.status === "today" && !isToday(item.dateTime)) return false;
    if (state.mediaFilter !== "all" && !matchesMedia(item, state.mediaFilter)) return false;
    return true;
  });
  if (state.sort === "date-asc") list.sort((a, b) => new Date(a.dateTime) - new Date(b.dateTime));
  else if (state.sort === "date-desc") list.sort((a, b) => new Date(b.dateTime) - new Date(a.dateTime));
  else if (state.sort === "title-asc") list.sort((a, b) => a.title.localeCompare(b.title));
  else if (state.sort === "title-desc") list.sort((a, b) => b.title.localeCompare(a.title));
  else if (state.sort === "updated-desc") list.sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
  return list;
}

function matchesMedia(item, filter) {
  const media = item.media || [];
  if (filter === "image") return media.some((mediaItem) => mediaItem.type === "image");
  if (filter === "video") return media.some((mediaItem) => mediaItem.type === "video");
  if (filter === "youtube") return (item.youtube || []).length > 0;
  if (filter === "link") return (item.links || []).length > 0;
  return true;
}

function hasActiveFilters() {
  return Boolean(state.search.trim()) || state.status !== "all" || state.mediaFilter !== "all" || state.sort !== "date-asc";
}

function emptyState(title, text, actionHtml = "") {
  return `
    <div class="empty-state">
      <div class="empty-icon">${calendarIcon}</div>
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(text)}</p>
      ${actionHtml}
    </div>`;
}

function renderContent() {
  const items = getVisibleItems();
  const folder = state.folderId ? getFolderById(state.folderId) : null;
  $("#contentTitle").textContent = folder ? folder.name : "All items";
  const upcoming = items.filter((item) => !isPast(item.dateTime)).length;
  $("#contentSubtitle").textContent = items.length
    ? `${items.length} item${items.length === 1 ? "" : "s"} · ${upcoming} upcoming`
    : "Nothing here yet.";
  $("#clearFilters").classList.toggle("hidden", !hasActiveFilters());
  $$("#statusChips .chip").forEach((chip) => chip.classList.toggle("active", chip.dataset.status === state.status));
  $("#mediaFilter").value = state.mediaFilter;
  $("#sortSelect").value = state.sort;
  $("#includeSubfolders").checked = state.includeSubfolders;
  const container = $("#itemsContainer");

  if (!state.items.length) {
    container.innerHTML = emptyState(
      "No events yet",
      state.folderId && getFolderById(state.folderId)
        ? "This folder is empty. Create your first event to start counting."
        : "Add a title, date, photos, videos, or links. Future dates count down and past dates count up.",
      `<button type="button" class="btn btn-primary" data-action="new-item">${calendarIcon} New event</button>`
    );
    return;
  }

  if (!items.length) {
    container.innerHTML = emptyState(
      "No matching events",
      "Try a different search, status, or media filter.",
      `<button type="button" class="btn btn-ghost" data-action="clear-filters">Clear filters</button>`
    );
    return;
  }

  if (state.view === "list") {
    container.innerHTML = `<div class="items-list">${items.map(renderRow).join("")}</div>`;
  } else if (state.view === "table") {
    container.innerHTML = `
      <div class="items-table-wrap">
        <table class="items-table">
          <thead>
            <tr>
              <th></th>
              <th>Title</th>
              <th>Folder</th>
              <th>Date &amp; time</th>
              <th>Media</th>
              <th></th>
            </tr>
          </thead>
          <tbody>${items.map(renderTableItem).join("")}</tbody>
        </table>
      </div>`;
  } else {
    container.innerHTML = `<div class="items-grid">${items.map(renderCard).join("")}</div>`;
  }
}

function renderFolderNode(folder, depth) {
  const active = state.folderId === folder.id ? " active" : "";
  const expanded = state.expandedFolders.has(folder.id);
  const hasChildren = folder.children && folder.children.length > 0;
  const children = expanded ? folder.children.map((child) => renderFolderNode(child, depth + 1)).join("") : "";
  return `
    <div class="folder-node">
      <div class="folder-row${active}" style="--depth:${depth}">
        <button type="button" class="folder-toggle ${hasChildren ? "" : "no-children"}" data-action="toggle-folder" data-id="${folder.id}" aria-label="${expanded ? "Collapse" : "Expand"} ${escapeHtml(folder.name)}">${expanded ? "▾" : "▸"}</button>
        <button type="button" class="folder-link" data-action="select-folder" data-id="${folder.id}">${escapeHtml(folder.name)}</button>
        <span class="folder-count">${folderItemCount(folder.id)}</span>
        <button type="button" class="folder-more" data-action="edit-folder" data-id="${folder.id}" aria-label="Edit folder">⋮</button>
      </div>
      ${children}
    </div>`;
}

function renderSidebar() {
  const tree = buildFolderTree(state.folders);
  $("#folderTree").innerHTML = tree.map((folder) => renderFolderNode(folder, 0)).join("");
  $("#allCount").textContent = state.items.length;
}

function updateCrumb() {
  const path = state.folderId ? getFolderPath(state.folderId) : [];
  $("#crumbCurrent").textContent = path.length ? path[path.length - 1] : "All items";
  $("#crumbSeparator").classList.toggle("hidden", path.length <= 1);
}

function renderAll() {
  renderSidebar();
  renderContent();
  updateCrumb();
  $$(".view-switch button").forEach((button) => button.classList.toggle("active", button.dataset.view === state.view));
  const searchInput = $("#searchInput");
  if (document.activeElement !== searchInput) searchInput.value = state.search;
  $("#mediaFilter").value = state.mediaFilter;
  $("#sortSelect").value = state.sort;
  $("#includeSubfolders").checked = state.includeSubfolders;
}

function tickCountdowns() {
  $$("[data-countdown-target]").forEach((element) => {
    element.innerHTML = countdownHTML(element.dataset.countdownTarget, element.dataset.countdownFull === "true");
  });
}

setInterval(tickCountdowns, 1000);

function localKey() {
  return `countdown_${state.user?.uid || "guest"}_v1`;
}

function loadLocal() {
  try {
    const raw = localStorage.getItem(localKey());
    if (raw) {
      const parsed = JSON.parse(raw);
      return { items: parsed.items || [], folders: parsed.folders || [], prefs: parsed.prefs || {} };
    }
  } catch (error) {
    return { items: [], folders: [], prefs: {} };
  }
  return { items: [], folders: [], prefs: {} };
}

function saveLocal(data) {
  localStorage.setItem(localKey(), JSON.stringify(data));
}

function persistLocal() {
  const data = loadLocal();
  data.items = state.items;
  data.folders = state.folders;
  data.prefs = { ...data.prefs, ...state.prefs };
  saveLocal(data);
}

function loadLocalIntoState() {
  const data = loadLocal();
  state.items = data.items;
  state.folders = data.folders;
  state.prefs = { ...defaultPrefs(), ...(data.prefs || {}) };
  state.view = state.prefs.view || "grid";
  state.prefs.view = state.view;
  if (state.expandedFolders.size === 0) state.folders.forEach((folder) => state.expandedFolders.add(folder.id));
  applyTheme();
  applyWallpaper();
}

function savePrefs(patch) {
  state.prefs = { ...state.prefs, ...patch };
  if (patch.theme) applyTheme();
  if ("wallpaperId" in patch || "wallpaperData" in patch) applyWallpaper();
  if (!state.user) return;
  if (state.user.isLocal || state.localMode) {
    const data = loadLocal();
    data.prefs = { ...data.prefs, ...patch };
    saveLocal(data);
    return;
  }
  setDoc(doc(db, "users", state.user.uid, "settings", "prefs"), patch, { merge: true }).catch(() => {
    const data = loadLocal();
    data.prefs = { ...data.prefs, ...patch };
    saveLocal(data);
    if (patch.theme || "wallpaperId" in patch || "wallpaperData" in patch) {
      toast("Could not save to cloud. Preference kept on this device.", "error");
    }
  });
}

async function loadPrefs() {
  if (state.user.isLocal || state.localMode) {
    loadLocalIntoState();
    return;
  }
  try {
    const snapshot = await getDoc(doc(db, "users", state.user.uid, "settings", "prefs"));
    if (snapshot.exists()) {
      state.prefs = { ...defaultPrefs(), ...snapshot.data() };
    } else {
      const data = loadLocal();
      state.prefs = { ...defaultPrefs(), ...(data.prefs || {}) };
    }
  } catch (error) {
    const data = loadLocal();
    state.prefs = { ...defaultPrefs(), ...(data.prefs || {}) };
    state.localMode = true;
    loadLocalIntoState();
    return;
  }
  state.view = state.prefs.view || "grid";
  state.prefs.view = state.view;
  applyTheme();
  applyWallpaper();
}

function applyTheme() {
  const theme = state.prefs.theme
    || localStorage.getItem("countdown-theme")
    || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("countdown-theme", theme);
}

function toggleTheme() {
  const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("countdown-theme", next);
  if (state.user) savePrefs({ theme: next });
}

function applyWallpaper() {
  const element = $("#wallpaper");
  if (!element) return;
  if (state.prefs.wallpaperData && isSafeImageDataUrl(state.prefs.wallpaperData)) {
    element.style.backgroundImage = `url("${state.prefs.wallpaperData}")`;
    element.classList.add("has-image");
  } else {
    const wallpaper = WALLPAPERS.find((entry) => entry.id === state.prefs.wallpaperId) || WALLPAPERS[0];
    element.style.backgroundImage = `url("${wallpaper.url}")`;
    element.classList.remove("has-image");
  }
}

function applyUserIdentity() {
  const name = state.user.displayName || (state.user.email ? state.user.email.split("@")[0] : "User");
  const email = state.user.email || "";
  const initials = name.split(/\s+/).map((part) => part[0]).filter(Boolean).slice(0, 2).join("").toUpperCase() || "U";
  $("#sidebarName").textContent = name;
  $("#sidebarEmail").textContent = email || "Local user";
  $("#sidebarAvatar").textContent = initials;
  $("#topAvatar").textContent = initials;
  $("#accountName").textContent = name;
  $("#accountEmail").textContent = email;
}

function showApp() {
  $("#loginView").classList.add("hidden");
  $("#appView").classList.remove("hidden");
  $("#accountMenu").classList.add("hidden");
  closeSidebar();
}

function showLogin() {
  $("#appView").classList.add("hidden");
  $("#loginView").classList.remove("hidden");
  $("#accountMenu").classList.add("hidden");
  closeSidebar();
}

function subscribeData() {
  if (!state.user || state.localMode) return;
  const base = `users/${state.user.uid}`;
  const unsubs = [
    onSnapshot(collection(db, base, "items"), (snapshot) => {
      state.items = snapshot.docs.map((documentSnapshot) => ({ id: documentSnapshot.id, ...documentSnapshot.data() }));
      renderAll();
    }, handleDataError),
    onSnapshot(collection(db, base, "folders"), (snapshot) => {
      state.folders = snapshot.docs.map((documentSnapshot) => {
        const data = documentSnapshot.data();
        return {
          id: documentSnapshot.id,
          name: data.name || "Folder",
          parentId: data.parentId || null,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt
        };
      });
      if (state.expandedFolders.size === 0) state.folders.forEach((folder) => state.expandedFolders.add(folder.id));
      renderAll();
    }, handleDataError)
  ];
  state.unsubs = unsubs;
  state.dataBound = true;
}

function handleDataError() {
  if (state.localMode) return;
  state.localMode = true;
  state.unsubs.forEach((unsub) => unsub());
  state.unsubs = [];
  state.dataBound = false;
  const data = loadLocal();
  state.items = data.items;
  state.folders = data.folders;
  if (!state.prefs.theme) applyTheme();
  renderAll();
  toast("Cloud sync is unavailable. Showing local data for this browser.", "error");
}

async function handleGoogleSignIn() {
  clearAuthAlert();
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (error) {
    showAuthAlert(mapAuthError(error), "error");
  }
}

function setAuthMode(mode) {
  state.authMode = mode;
  $$(".auth-tab").forEach((button) => button.classList.toggle("active", button.dataset.authTab === mode));
  $("#authHeading").textContent = mode === "signin" ? "Welcome back" : "Create your account";
  $("#authSubtext").textContent = mode === "signin" ? "Sign in to see your countdowns." : "Start counting down to what matters.";
  $("#emailSubmit .btn-label").textContent = mode === "signin" ? "Sign in" : "Create account";
  $("#passwordInput").autocomplete = mode === "signin" ? "current-password" : "new-password";
  $("#confirmField").classList.toggle("hidden", mode !== "signup");
  $("#confirmPassword").required = mode === "signup";
  $("[data-auth-footnote]").textContent = mode === "signin"
    ? "New to Countdown? Create a free account to get started."
    : "Already have an account? Sign in below.";
  clearAuthAlert();
}

function clearAuthAlert() {
  const alert = $("#authAlert");
  alert.classList.add("hidden");
  alert.className = "alert hidden";
  alert.textContent = "";
}

function showAuthAlert(message, type = "error") {
  const alert = $("#authAlert");
  alert.textContent = message;
  alert.className = `alert ${type}`;
}

function setEmailLoading(loading) {
  const button = $("#emailSubmit");
  button.disabled = loading;
  $("#emailSubmit .btn-label").classList.toggle("hidden", loading);
  $("#emailSubmit .spinner").classList.toggle("hidden", !loading);
}

function mapAuthError(error) {
  const code = error?.code || "";
  const messages = {
    "auth/invalid-email": "That email address does not look valid.",
    "auth/missing-password": "Please enter your password.",
    "auth/weak-password": "Use a password with at least 6 characters.",
    "auth/email-already-in-use": "An account with this email already exists. Try signing in.",
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/wrong-password": "Incorrect password. Please try again.",
    "auth/user-not-found": "No account found with that email. Try creating one.",
    "auth/too-many-requests": "Too many attempts. Please wait a few minutes and try again.",
    "auth/network-request-failed": "Network error. Check your connection and try again.",
    "auth/operation-not-allowed": "Email/password sign-in is not enabled for this Firebase project.",
    "auth/unauthorized-domain": "Add this domain to Firebase Auth authorized domains.",
    "auth/popup-blocked": "Popup blocked. Allow popups for this site and try again.",
    "auth/popup-closed-by-user": "Google sign-in was cancelled.",
    "auth/account-exists-with-different-credential": "This email is already used with another sign-in method.",
    "auth/requires-recent-login": "Please sign in again to continue."
  };
  return messages[code] || "Sign-in failed. Please try again.";
}

async function handleEmailSubmit(event) {
  event.preventDefault();
  clearAuthAlert();
  if (!checkRateLimit("countdown_auth", 6, 60000)) {
    showAuthAlert("Too many sign-in attempts. Please wait a minute and try again.", "error");
    return;
  }
  const email = $("#emailInput").value.trim();
  const password = $("#passwordInput").value;
  const confirm = $("#confirmPassword").value;
  if (!email || !password) {
    showAuthAlert("Please enter your email and password.", "error");
    return;
  }
  if (state.authMode === "signup") {
    if (password.length < 6) {
      showAuthAlert("Password must be at least 6 characters.", "error");
      return;
    }
    if (password !== confirm) {
      showAuthAlert("Passwords do not match.", "error");
      return;
    }
  }
  setEmailLoading(true);
  try {
    if (state.authMode === "signup") await createUserWithEmailAndPassword(auth, email, password);
    else await signInWithEmailAndPassword(auth, email, password);
  } catch (error) {
    showAuthAlert(mapAuthError(error), "error");
    setEmailLoading(false);
  }
}

async function handleResetPassword() {
  if (!checkRateLimit("countdown_reset", 3, 120000)) {
    showAuthAlert("Please wait a couple of minutes before requesting another reset email.", "error");
    return;
  }
  const email = $("#emailInput").value.trim();
  if (!email) {
    showAuthAlert("Enter your email address first, then choose Forgot password?", "error");
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    showAuthAlert("Password reset email sent. Check your inbox.", "success");
  } catch (error) {
    showAuthAlert(mapAuthError(error), "error");
  }
}

async function handleLogout() {
  if (state.user?.isLocal) {
    state.user = null;
    state.items = [];
    state.folders = [];
    state.localMode = false;
    state.dataBound = false;
    showLogin();
    return;
  }
  await signOut(auth);
}

function startLocalDemo() {
  const demoUid = "local-demo";
  state.user = { uid: demoUid, email: "demo@countdown.local", displayName: "Local Demo", isLocal: true };
  state.localMode = true;
  if (!localStorage.getItem(`countdown_${demoUid}_v1`)) seedDemoData(demoUid);
  loadLocalIntoState();
  showApp();
  applyUserIdentity();
  renderAll();
  toast("Local demo ready. Changes stay in this browser.");
}

function seedDemoData(demoUid) {
  const now = Date.now();
  const events = { id: uid(), name: "Events", parentId: null, createdAt: now, updatedAt: now };
  const personal = { id: uid(), name: "Personal", parentId: null, createdAt: now, updatedAt: now };
  const birthdays = { id: uid(), name: "Birthdays", parentId: personal.id, createdAt: now, updatedAt: now };
  const items = [
    {
      id: uid(),
      title: "Wedding day",
      details: "The big day.\n\nSee you there!",
      dateTime: new Date(now + 2 * 86400000 + 6 * 3600000).toISOString(),
      folderId: events.id,
      media: [],
      links: [{ url: "https://example.com/wedding", title: "Wedding site" }],
      youtube: [],
      createdAt: now,
      updatedAt: now
    },
    {
      id: uid(),
      title: "Movie night",
      details: "Pick a movie and bring snacks.",
      dateTime: new Date(now + 36 * 3600000).toISOString(),
      folderId: events.id,
      media: [],
      links: [],
      youtube: [{ videoId: "aqz-KE-bpKQ", url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ" }],
      createdAt: now,
      updatedAt: now
    },
    {
      id: uid(),
      title: "Birthday memories",
      details: "Past celebration.",
      dateTime: new Date(now - 45 * 86400000).toISOString(),
      folderId: birthdays.id,
      media: [],
      links: [],
      youtube: [],
      createdAt: now,
      updatedAt: now
    }
  ];
  localStorage.setItem(`countdown_${demoUid}_v1`, JSON.stringify({ items, folders: [events, personal, birthdays], prefs: { theme: null, wallpaperId: "aurora", wallpaperData: null, view: "grid" } }));
}

function saveItemRecord(id, data, existing) {
  if (state.user.isLocal || state.localMode) {
    if (existing) Object.assign(existing, data);
    else state.items.push(data);
    persistLocal();
    return Promise.resolve();
  }
  const itemRef = doc(db, "users", state.user.uid, "items", id);
  return existing ? updateDoc(itemRef, data) : setDoc(itemRef, data);
}

function deleteItemRecord(id) {
  if (state.user.isLocal || state.localMode) {
    state.items = state.items.filter((item) => item.id !== id);
    persistLocal();
    return Promise.resolve();
  }
  return deleteDoc(doc(db, "users", state.user.uid, "items", id));
}

function saveFolderRecord(folder, existing) {
  if (state.user.isLocal || state.localMode) {
    if (existing) Object.assign(existing, folder);
    else state.folders.push(folder);
    persistLocal();
    return Promise.resolve();
  }
  const folderRef = doc(db, "users", state.user.uid, "folders", folder.id);
  return existing ? updateDoc(folderRef, folder) : setDoc(folderRef, folder);
}

function deleteFolderRecord(folderId, parentId) {
  const ids = getDescendantFolderIds(folderId);
  const affected = state.items.filter((item) => ids.includes(item.folderId));
  if (state.user.isLocal || state.localMode) {
    state.items.forEach((item) => {
      if (ids.includes(item.folderId)) item.folderId = parentId;
    });
    state.folders = state.folders.filter((folder) => !ids.includes(folder.id));
    persistLocal();
    return Promise.resolve();
  }
  const ops = [];
  ids.forEach((id) => ops.push((batch) => batch.delete(doc(db, "users", state.user.uid, "folders", id))));
  affected.forEach((item) => ops.push((batch) => batch.update(doc(db, "users", state.user.uid, "items", item.id), { folderId: parentId, updatedAt: Date.now() })));
  return runInBatches(ops);
}

async function runInBatches(operations) {
  for (let index = 0; index < operations.length; index += 400) {
    const batch = writeBatch(db);
    operations.slice(index, index + 400).forEach((operation) => operation(batch));
    await batch.commit();
  }
}

function getItemById(id) {
  return state.items.find((item) => item.id === id) || null;
}

function openItemModal(item = null) {
  state.originalMedia = item && item.media ? [...item.media] : [];
  state.draft = {
    itemId: item ? item.id : null,
    media: item && item.media ? [...item.media] : [],
    links: item && item.links ? [...item.links] : [],
    youtube: item && item.youtube ? [...item.youtube] : []
  };
  const folderId = item && item.folderId
    ? item.folderId
    : (state.folderId && state.folderId !== "root" ? state.folderId : "root");
  const dateValue = item ? toLocalInputValue(item.dateTime) : defaultDateTimeLocal(1);
  $("#modalRoot").innerHTML = `
    <div class="modal-backdrop" data-action="close-modal"></div>
    <div class="modal modal-wide" role="dialog" aria-modal="true" aria-labelledby="itemModalTitle">
      <div class="modal-header">
        <div>
          <h3 id="itemModalTitle">${item ? "Edit event" : "New event"}</h3>
          <p>${item ? "Update this date and its media." : "Add a title, date, and anything you want to remember."}</p>
        </div>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">${xIcon}</button>
      </div>
      <form id="itemForm" class="modal-body">
        <label class="field">
          <span>Title</span>
          <input class="input" id="itemTitle" type="text" placeholder="e.g. Wedding day" value="${escapeHtml(item ? item.title : "")}" required>
        </label>
        <label class="field">
          <span>Details</span>
          <textarea class="textarea" id="itemDetails" placeholder="Add notes, schedule, or anything else">${escapeHtml(item ? item.details || "" : "")}</textarea>
        </label>
        <div class="form-row">
          <label class="field">
            <span>Date &amp; time</span>
            <input class="input" id="itemDate" type="datetime-local" value="${dateValue}" required>
          </label>
          <label class="field">
            <span>Folder</span>
            <select class="select" id="itemFolder">${buildFolderOptions(folderId)}</select>
          </label>
        </div>
        <div class="field">
          <span>Media, links &amp; YouTube</span>
          <div class="media-dropzone" id="dropzone" tabindex="0" role="button" aria-label="Add photos or videos">
            ${uploadIcon}
            <strong>Drop photos or videos here</strong>
            <span>or click to browse · images up to 10 MB, video up to 100 MB</span>
          </div>
          <input type="file" id="mediaInput" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" multiple class="hidden">
          <div id="mediaList" class="media-list" style="margin-top:10px"></div>
          <div class="link-add-row" style="margin-top:10px">
            <input class="input" id="linkUrl" type="url" placeholder="Add a link (https://...)">
            <button type="button" class="btn btn-ghost btn-sm" data-action="add-link">Add link</button>
          </div>
          <div id="linkList" class="link-list" style="margin-top:8px"></div>
          <div class="youtube-add-row" style="margin-top:10px">
            <input class="input" id="ytUrl" type="url" placeholder="Paste any YouTube link">
            <button type="button" class="btn btn-ghost btn-sm" data-action="add-youtube">YouTube</button>
          </div>
          <div id="youtubeList" class="youtube-list" style="margin-top:8px"></div>
        </div>
        <div class="form-error" id="itemFormError"></div>
      </form>
      <div class="modal-footer">
        <button type="button" class="btn btn-ghost" data-action="close-modal">Cancel</button>
        <button type="submit" form="itemForm" class="btn btn-primary">${item ? "Save changes" : "Create event"}</button>
      </div>
    </div>`;
  $("#modalRoot").classList.remove("hidden");
  renderDraftLists();
  const dropzone = $("#dropzone");
  dropzone.addEventListener("click", () => $("#mediaInput").click());
  dropzone.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      $("#mediaInput").click();
    }
  });
  $("#mediaInput").addEventListener("change", (event) => {
    handleFiles(event.target.files);
    event.target.value = "";
  });
  ["dragenter", "dragover"].forEach((eventName) => {
    dropzone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropzone.classList.add("dragover");
    });
  });
  ["dragleave", "drop"].forEach((eventName) => {
    dropzone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropzone.classList.remove("dragover");
    });
  });
  dropzone.addEventListener("drop", (event) => handleFiles(event.dataTransfer.files));
  $("#itemTitle").focus();
}

function buildFolderOptions(selectedId, excludeId = null) {
  const excluded = new Set(excludeId ? getDescendantFolderIds(excludeId) : []);
  const options = ['<option value="root">My dates (root)</option>'];
  const walk = (folder, depth) => {
    if (excluded.has(folder.id)) return;
    const indent = depth ? "&nbsp;&nbsp;&nbsp;".repeat(depth) : "";
    options.push(`<option value="${folder.id}"${folder.id === selectedId ? " selected" : ""}>${indent}${escapeHtml(folder.name)}</option>`);
    (folder.children || []).forEach((child) => walk(child, depth + 1));
  };
  buildFolderTree(state.folders).forEach((folder) => walk(folder, 0));
  return options.join("");
}

function renderDraftLists() {
  const mediaList = $("#mediaList");
  const linkList = $("#linkList");
  const youtubeList = $("#youtubeList");
  if (!mediaList) return;
  mediaList.innerHTML = state.draft.media.map((media, index) => `
    <div class="media-item">
      <div class="media-thumb">
        ${media.url && isSafeMediaUrl(media.url)
          ? (media.type === "image"
            ? `<img src="${escapeHtml(media.url)}" alt="">`
            : `<video src="${escapeHtml(media.url)}" muted preload="metadata"></video>`)
          : `<div style="display:grid;place-items:center;height:100%;color:var(--primary-600)">${videoIcon}</div>`}
      </div>
      <div class="media-item-meta">
        <strong>${escapeHtml(media.name || "Media")}</strong>
        <span>${media.type === "image" ? "Photo" : "Video"} · ${formatBytes(media.size)}${media.rtdbPath ? " · Cloud" : ""}</span>
      </div>
      <button type="button" class="icon-btn danger" data-action="remove-draft-media" data-index="${index}" aria-label="Remove media">${trashIcon}</button>
    </div>`).join("");
  linkList.innerHTML = state.draft.links.map((link, index) => `
    <div class="media-item">
      <div class="media-thumb"><div style="display:grid;place-items:center;height:100%;color:var(--primary-600)">${linkIcon}</div></div>
      <div class="media-item-meta">
        <strong>${escapeHtml(link.title || link.url)}</strong>
        <span>${escapeHtml(link.url)}</span>
      </div>
      <button type="button" class="icon-btn danger" data-action="remove-draft-link" data-index="${index}" aria-label="Remove link">${trashIcon}</button>
    </div>`).join("");
  youtubeList.innerHTML = state.draft.youtube.map((video, index) => `
    <div class="media-item">
      <div class="media-thumb"><img src="https://i.ytimg.com/vi/${encodeURIComponent(video.videoId)}/mqdefault.jpg" alt=""></div>
      <div class="media-item-meta">
        <strong>YouTube video ${index + 1}</strong>
        <span>${escapeHtml(video.url)}</span>
      </div>
      <button type="button" class="icon-btn danger" data-action="remove-draft-youtube" data-index="${index}" aria-label="Remove YouTube video">${trashIcon}</button>
    </div>`).join("");
}

async function handleFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  if (!checkRateLimit("countdown_upload", 10, 60000)) {
    toast("Too many uploads. Please wait a minute and try again.", "error");
    return;
  }
  for (const file of files) {
    const check = validateUploadFile(file, "media");
    if (!check.ok) {
      toast(check.error, "error");
      continue;
    }
    try {
      const media = await uploadMediaFile(file, check);
      state.draft.media.push(media);
      renderDraftLists();
    } catch (error) {
      toast(error.message || "Upload failed. Please try again.", "error");
    }
  }
}

async function uploadMediaFile(file, validated) {
  const check = validated || validateUploadFile(file, "media");
  if (!check.ok) throw new Error(check.error);
  const isImage = check.isImage;
  const safeName = check.safeName;
  let blob = file;
  if (isImage) blob = await compressImage(file);
  if (state.user.isLocal || state.localMode) {
    if (isImage) {
      const dataUrl = await blobToDataURL(blob);
      return { type: "image", url: dataUrl, name: safeName, size: blob.size, contentType: blob.type, local: true };
    }
    if (file.size <= 4 * 1024 * 1024) {
      const dataUrl = await blobToDataURL(file);
      return { type: "video", url: dataUrl, name: safeName, size: file.size, contentType: file.type, local: true };
    }
    throw new Error("Local video is too large (max 4 MB). Use a YouTube link or sign in for cloud sync.");
  }
  const extension = check.ext;
  const path = `users/${state.user.uid}/media/${Date.now()}-${uid()}.${extension}`;
  try {
    const snapshot = await uploadBytes(ref(storage, path), blob, { contentType: blob.type });
    const url = await getDownloadURL(snapshot.ref);
    return { type: isImage ? "image" : "video", url, name: safeName, size: blob.size, contentType: blob.type };
  } catch (error) {
    if (isImage) {
      const dataUrl = await imageDataURLUnderLimit(file, 900000);
      if (!dataUrl) throw new Error("Image is too large to save without Firebase Storage. Try a smaller image or enable Firebase Storage.");
      return { type: "image", url: dataUrl, name: safeName, size: Math.round(dataUrl.length * 0.75), contentType: "image/jpeg", fallback: true };
    }
    if (file.size <= 7 * 1024 * 1024) {
      try {
        const dataUrl = await blobToDataURL(file);
        const mediaId = uid();
        const rtdbPath = `users/${state.user.uid}/media/${mediaId}`;
        await set(databaseRef(rtdb, rtdbPath), dataUrl);
        return { type: "video", rtdbPath, name: safeName, size: file.size, contentType: file.type, rtdb: true };
      } catch (rtdbError) {
        throw new Error("Video upload is unavailable. Enable Firebase Storage or add a YouTube/video link.");
      }
    }
    throw new Error("Video is too large for fallback storage (max 7 MB). Enable Firebase Storage or add a YouTube/video link.");
  }
}

async function imageDataURLUnderLimit(file, limit) {
  const attempts = [
    { maxSize: 1800, quality: 0.8 },
    { maxSize: 1400, quality: 0.7 },
    { maxSize: 1100, quality: 0.6 }
  ];
  for (const attempt of attempts) {
    const dataUrl = await compressImageToDataURL(file, attempt.maxSize, attempt.quality);
    if (dataUrl.length <= limit) return dataUrl;
  }
  return null;
}

async function resolveMediaUrl(media) {
  if (!media) return null;
  if (media.url) return media.url;
  if (!media.rtdbPath) return null;
  if (mediaUrlCache.has(media.rtdbPath)) return mediaUrlCache.get(media.rtdbPath);
  try {
    const snapshot = await get(databaseRef(rtdb, media.rtdbPath));
    const value = snapshot.val();
    if (typeof value === "string" && isSafeMediaUrl(value)) {
      mediaUrlCache.set(media.rtdbPath, value);
      return value;
    }
  } catch (error) {
  }
  return null;
}

async function resolveItemMedia(item) {
  const media = await Promise.all((item.media || []).map(async (media) => {
    if (media.url) return media;
    const url = await resolveMediaUrl(media);
    return url ? { ...media, url } : media;
  }));
  return { ...item, media };
}

function mediaKey(media) {
  return media.rtdbPath || media.url || `${media.name}-${media.size}`;
}

async function removeRtdbMedia(item) {
  for (const media of item.media || []) {
    if (media.rtdbPath) {
      try {
        await remove(databaseRef(rtdb, media.rtdbPath));
      } catch (error) {
      }
    }
  }
}

function compressImage(file, maxSize = 2000, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Could not process that image."));
      }, file.type || "image/jpeg", quality);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read that image."));
    };
    image.src = url;
  });
}

function compressImageToDataURL(file, maxSize = 1800, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read that image."));
    };
    image.src = url;
  });
}

function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not process that image."));
    reader.readAsDataURL(blob);
  });
}

function addDraftLink() {
  const input = $("#linkUrl");
  if (!input) return;
  const url = normalizeUrl(input.value);
  if (!url) {
    toast("Enter a valid URL, for example example.com", "error");
    return;
  }
  if (state.draft.links.some((link) => link.url === url)) {
    toast("That link is already added.", "error");
    return;
  }
  state.draft.links.push({ url, title: "" });
  input.value = "";
  renderDraftLists();
}

function addDraftYouTube() {
  const input = $("#ytUrl");
  if (!input) return;
  const videoId = parseYouTubeId(input.value);
  if (!videoId) {
    toast("That does not look like a YouTube link.", "error");
    return;
  }
  if (state.draft.youtube.some((video) => video.videoId === videoId)) {
    toast("That YouTube video is already added.", "error");
    return;
  }
  state.draft.youtube.push({ videoId, url: normalizeUrl(input.value) || `https://youtu.be/${videoId}` });
  input.value = "";
  renderDraftLists();
}

function removeDraftMedia(index) {
  state.draft.media.splice(Number(index), 1);
  renderDraftLists();
}

function removeDraftLink(index) {
  state.draft.links.splice(Number(index), 1);
  renderDraftLists();
}

function removeDraftYouTube(index) {
  state.draft.youtube.splice(Number(index), 1);
  renderDraftLists();
}

async function saveItemFromForm() {
  const errorElement = $("#itemFormError");
  errorElement.textContent = "";
  const title = $("#itemTitle").value.trim();
  const details = $("#itemDetails").value.trim();
  const dateValue = $("#itemDate").value;
  const folderId = $("#itemFolder").value;
  if (!title) {
    errorElement.textContent = "Please add a title.";
    return;
  }
  if (!dateValue) {
    errorElement.textContent = "Please choose a date and time.";
    return;
  }
  const existing = state.draft.itemId ? getItemById(state.draft.itemId) : null;
  const id = state.draft.itemId || uid();
  const data = {
    id,
    title,
    details,
    dateTime: new Date(dateValue).toISOString(),
    folderId: folderId === "root" ? null : folderId,
    media: state.draft.media,
    links: state.draft.links,
    youtube: state.draft.youtube,
    updatedAt: Date.now()
  };
  if (existing) data.createdAt = existing.createdAt || Date.now();
  else data.createdAt = Date.now();
  if (JSON.stringify(data).length > 950000) {
    errorElement.textContent = "This event is too large to save. Remove some media or use smaller files.";
    return;
  }
  try {
    await saveItemRecord(id, data, existing);
    const removed = (state.originalMedia || []).filter((old) => !state.draft.media.some((next) => mediaKey(old) === mediaKey(next)));
    for (const old of removed) {
      if (old.rtdbPath) {
        try { await remove(databaseRef(rtdb, old.rtdbPath)); } catch (error) {}
      }
    }
    closeModal();
    toast(existing ? "Event updated" : "Event created");
    renderAll();
  } catch (error) {
    const newRtdb = state.draft.media.filter((media) => media.rtdbPath && !state.originalMedia.some((old) => mediaKey(old) === mediaKey(media)));
    for (const media of newRtdb) {
      try { await remove(databaseRef(rtdb, media.rtdbPath)); } catch (cleanupError) {}
    }
    errorElement.textContent = "Could not save this event. Please try again.";
  }
}

function openFolderModal(folder = null) {
  state.draftFolderId = folder ? folder.id : null;
  const isNew = !folder;
  const selectedParent = isNew
    ? (state.folderId && state.folderId !== "root" ? state.folderId : null)
    : (folder.parentId || null);
  $("#modalRoot").innerHTML = `
    <div class="modal-backdrop" data-action="close-modal"></div>
    <div class="modal modal-medium" role="dialog" aria-modal="true" aria-labelledby="folderModalTitle">
      <div class="modal-header">
        <div>
          <h3 id="folderModalTitle">${isNew ? "New folder" : "Edit folder"}</h3>
          <p>${isNew ? "Create a folder, or nest it inside another folder." : "Rename the folder or move it."}</p>
        </div>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">${xIcon}</button>
      </div>
      <form id="folderForm" class="modal-body">
        <label class="field">
          <span>Folder name</span>
          <input class="input" id="folderName" type="text" placeholder="e.g. Travel" value="${escapeHtml(folder ? folder.name : "")}" required>
        </label>
        <label class="field">
          <span>Parent folder</span>
          <select class="select" id="folderParent">${buildFolderOptions(selectedParent, folder ? folder.id : null)}</select>
        </label>
        <div class="form-error" id="folderFormError"></div>
      </form>
      <div class="modal-footer">
        ${isNew ? "" : '<span class="spacer"></span><button type="button" class="btn btn-ghost danger-text" data-action="delete-folder" data-id="' + folder.id + '">Delete</button>'}
        <button type="button" class="btn btn-ghost" data-action="close-modal">Cancel</button>
        <button type="submit" form="folderForm" class="btn btn-primary">${isNew ? "Create folder" : "Save changes"}</button>
      </div>
    </div>`;
  $("#modalRoot").classList.remove("hidden");
  $("#folderName").focus();
}

async function saveFolderFromForm() {
  const errorElement = $("#folderFormError");
  errorElement.textContent = "";
  const name = $("#folderName").value.trim();
  const parentId = $("#folderParent").value || null;
  if (!name) {
    errorElement.textContent = "Please enter a folder name.";
    return;
  }
  const existing = state.draftFolderId ? getFolderById(state.draftFolderId) : null;
  if (existing && parentId && (parentId === existing.id || getDescendantFolderIds(existing.id).includes(parentId))) {
    errorElement.textContent = "A folder cannot be placed inside itself.";
    return;
  }
  const folder = {
    id: existing ? existing.id : uid(),
    name,
    parentId,
    createdAt: existing ? existing.createdAt : Date.now(),
    updatedAt: Date.now()
  };
  try {
    await saveFolderRecord(folder, existing);
    if (!existing && parentId) state.expandedFolders.add(parentId);
    closeModal();
    toast(existing ? "Folder updated" : "Folder created");
    renderAll();
  } catch (error) {
    errorElement.textContent = "Could not save folder. Please try again.";
  }
}

function askConfirm(title, message, confirmLabel, action, danger = true) {
  state.confirmAction = action;
  $("#modalRoot").innerHTML = `
    <div class="modal-backdrop" data-action="close-modal"></div>
    <div class="modal modal-medium" role="dialog" aria-modal="true" aria-labelledby="confirmTitle">
      <div class="modal-header">
        <div><h3 id="confirmTitle">${escapeHtml(title)}</h3></div>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">${xIcon}</button>
      </div>
      <div class="modal-body">
        <p style="font-size:13px;line-height:1.6;color:var(--text-2)">${escapeHtml(message)}</p>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-ghost" data-action="close-modal">Cancel</button>
        <button type="button" class="btn ${danger ? "btn-danger" : "btn-primary"}" data-action="confirm-action">${escapeHtml(confirmLabel)}</button>
      </div>
    </div>`;
  $("#modalRoot").classList.remove("hidden");
}

function deleteItem(id) {
  const item = getItemById(id);
  if (!item) return;
  askConfirm(
    "Delete event?",
    `"${item.title}" will be permanently deleted.`,
    "Delete",
    async () => {
      try {
        await deleteItemRecord(id);
        await removeRtdbMedia(item);
        closeModal();
        toast("Event deleted");
        renderAll();
      } catch (error) {
        toast("Could not delete this event.", "error");
      }
    }
  );
}

function deleteFolder(id) {
  const folder = getFolderById(id);
  if (!folder) return;
  const ids = getDescendantFolderIds(id);
  const parentId = folder.parentId || null;
  const affected = state.items.filter((item) => ids.includes(item.folderId));
  askConfirm(
    "Delete folder?",
    `${affected.length} item${affected.length === 1 ? "" : "s"} will be moved to ${parentId ? "the parent folder" : "My dates"}. ${ids.length} folder${ids.length === 1 ? "" : "s"} will be deleted.`,
    "Delete",
    async () => {
      try {
        await deleteFolderRecord(id, parentId);
        closeModal();
        toast("Folder deleted");
        renderAll();
      } catch (error) {
        toast("Could not delete this folder.", "error");
      }
    }
  );
}

async function openDetailModal(item) {
  if (!item) return;
  const resolved = await resolveItemMedia(item);
  state.detail = item;
  state.detailResolved = resolved;
  state.detailTabs = [
    ...(item.media || []).map((mediaItem, index) => ({ kind: "media", index })),
    ...(item.youtube || []).map((video, index) => ({ kind: "youtube", index }))
  ];
  state.detailTab = 0;
  const folder = getFolderById(item.folderId);
  $("#modalRoot").innerHTML = `
    <div class="modal-backdrop" data-action="close-modal"></div>
    <div class="modal modal-wide" role="dialog" aria-modal="true" aria-labelledby="detailTitle">
      <div class="modal-header">
        <div>
          <h3>Event details</h3>
          <p>Click a thumbnail to switch media.</p>
        </div>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">${xIcon}</button>
      </div>
      <div class="modal-body">
        <div class="detail-grid">
          <div>
            <div id="detailStage" class="detail-stage"></div>
            <div id="detailThumbs" class="detail-thumbs"></div>
          </div>
          <div class="detail-info">
            <div class="detail-meta">
              <span class="chip-small folder-chip">${folderIcon} ${escapeHtml(getFolderName(item.folderId))}</span>
              <span class="pill">${escapeHtml(formatDate(item.dateTime))}</span>
              <span class="pill">${escapeHtml(formatTime(item.dateTime))}</span>
            </div>
            <h2 id="detailTitle">${escapeHtml(item.title)}</h2>
            <div id="detailCountdown" class="detail-countdown ${isPast(item.dateTime) ? "past" : ""}" data-countdown-target="${escapeHtml(item.dateTime)}" data-countdown-full="true"></div>
            <div class="details-text">${item.details ? escapeHtml(item.details).replace(/\n/g, "<br>") : '<span style="color:var(--muted)">No details added.</span>'}</div>
            <div class="detail-section-title">Links</div>
            <div id="detailLinks" class="detail-links">${renderDetailLinks(item)}</div>
            <div class="detail-section-title">YouTube</div>
            <div id="detailVideos" class="detail-videos">${renderDetailVideos(item)}</div>
            <div class="detail-actions">
              <button type="button" class="btn btn-primary" data-action="edit-item" data-id="${item.id}">Edit</button>
              <button type="button" class="btn btn-ghost" data-action="move-item" data-id="${item.id}">Move</button>
              <button type="button" class="btn btn-danger" data-action="delete-item" data-id="${item.id}">Delete</button>
            </div>
          </div>
        </div>
      </div>
    </div>`;
  $("#modalRoot").classList.remove("hidden");
  updateDetailTabs();
}

function renderDetailLinks(item) {
  if (!(item.links || []).length) return '<p style="color:var(--muted);font-size:12px">No links added.</p>';
  return item.links
    .filter((link) => isSafeHttpUrl(link?.url))
    .map((link) => `
    <a class="detail-link" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">
      ${linkIcon}
      <span>${escapeHtml(link.title || link.url)}</span>
    </a>`).join("") || '<p style="color:var(--muted);font-size:12px">No valid links.</p>';
}

function renderDetailVideos(item) {
  if (!(item.youtube || []).length) return '<p style="color:var(--muted);font-size:12px">No YouTube videos added.</p>';
  return item.youtube.map((video) => `
    <div class="detail-video">
      <div class="video-label">YouTube · ${escapeHtml(video.url)}</div>
      <iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.videoId)}" title="YouTube video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
    </div>`).join("");
}

function updateDetailTabs() {
  const item = state.detailResolved || state.detail;
  const tab = item && state.detailTabs[state.detailTab];
  const stage = $("#detailStage");
  if (stage) {
    stage.innerHTML = tab ? detailStageHTML(tab) : '<div class="stage-placeholder">No media yet. Add photos, videos, or a YouTube link.</div>';
  }
  const thumbs = $("#detailThumbs");
  if (thumbs) {
    thumbs.innerHTML = state.detailTabs.map((entry, index) => `
      <button type="button" class="detail-thumb ${index === state.detailTab ? "active" : ""}" data-action="detail-tab" data-index="${index}" aria-label="Show media ${index + 1}">${detailThumbHTML(entry)}</button>`).join("");
  }
  const countdown = $("#detailCountdown");
  if (countdown) countdown.innerHTML = countdownHTML(item.dateTime, true);
}

function detailStageHTML(tab) {
  const item = state.detailResolved || state.detail;
  if (tab.kind === "media") {
    const media = item.media[tab.index];
    if (!media || !isSafeMediaUrl(media.url)) return '<div class="stage-placeholder">Media preview unavailable.</div>';
    if (media.type === "image") return `<img src="${escapeHtml(media.url)}" alt="${escapeHtml(media.name || "Photo")}">`;
    return `<video src="${escapeHtml(media.url)}" controls playsinline></video>`;
  }
  return `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(item.youtube[tab.index].videoId)}" title="YouTube video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
}

function detailThumbHTML(tab) {
  const item = state.detailResolved || state.detail;
  if (tab.kind === "media") {
    const media = item.media[tab.index];
    if (!media || !isSafeMediaUrl(media.url)) return `<div style="display:grid;place-items:center;height:100%;color:var(--primary-600)">${videoIcon}</div>`;
    if (media.type === "image") return `<img src="${escapeHtml(media.url)}" alt="">`;
    return `<video src="${escapeHtml(media.url)}" muted preload="metadata"></video>`;
  }
  return `<img src="https://i.ytimg.com/vi/${encodeURIComponent(item.youtube[tab.index].videoId)}/mqdefault.jpg" alt="">`;
}

function openMoveModal(item) {
  if (!item) return;
  state.draftMoveId = item.id;
  $("#modalRoot").innerHTML = `
    <div class="modal-backdrop" data-action="close-modal"></div>
    <div class="modal modal-medium" role="dialog" aria-modal="true" aria-labelledby="moveModalTitle">
      <div class="modal-header">
        <div><h3 id="moveModalTitle">Move event</h3><p>Choose a folder for this event.</p></div>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">${xIcon}</button>
      </div>
      <form id="moveForm" class="modal-body">
        <label class="field">
          <span>Folder</span>
          <select class="select" id="moveFolder">${buildFolderOptions(item.folderId || "root")}</select>
        </label>
        <div class="form-error" id="moveFormError"></div>
      </form>
      <div class="modal-footer">
        <button type="button" class="btn btn-ghost" data-action="close-modal">Cancel</button>
        <button type="submit" form="moveForm" class="btn btn-primary">Move</button>
      </div>
    </div>`;
  $("#modalRoot").classList.remove("hidden");
}

async function saveMoveFromForm() {
  const errorElement = $("#moveFormError");
  errorElement.textContent = "";
  const itemId = state.draftMoveId;
  const folderId = $("#moveFolder").value;
  const folderValue = folderId === "root" ? null : folderId;
  const item = getItemById(itemId);
  if (!item) {
    errorElement.textContent = "Event no longer exists.";
    return;
  }
  try {
    if (state.user.isLocal || state.localMode) {
      item.folderId = folderValue;
      persistLocal();
    } else {
      await updateDoc(doc(db, "users", state.user.uid, "items", itemId), { folderId: folderValue, updatedAt: Date.now() });
    }
    closeModal();
    toast("Event moved");
    renderAll();
  } catch (error) {
    errorElement.textContent = "Could not move event. Please try again.";
  }
}

function openWallpapers() {
  const currentId = state.prefs.wallpaperData ? "custom" : state.prefs.wallpaperId;
  $("#modalRoot").innerHTML = `
    <div class="modal-backdrop" data-action="close-modal"></div>
    <div class="modal modal-medium" role="dialog" aria-modal="true" aria-labelledby="wallpaperModalTitle">
      <div class="modal-header">
        <div>
          <h3 id="wallpaperModalTitle">Wallpaper</h3>
          <p>Choose a background or upload your own.</p>
        </div>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">${xIcon}</button>
      </div>
      <div class="modal-body">
        <div class="wallpaper-grid">
          ${WALLPAPERS.map((wallpaper) => `
            <button type="button" class="wallpaper-option ${currentId === wallpaper.id ? "selected" : ""}" style="background-image:url('${wallpaper.url}')" data-action="apply-wallpaper" data-id="${wallpaper.id}">
              <span>${wallpaper.name}</span>
            </button>`).join("")}
          <label class="wallpaper-option upload">
            ${uploadCloudIcon}
            <span>Upload wallpaper</span>
            <input type="file" id="wallpaperInput" accept="image/jpeg,image/png,image/webp,image/gif" class="hidden">
          </label>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-ghost" data-action="close-modal">Done</button>
      </div>
    </div>`;
  $("#modalRoot").classList.remove("hidden");
  $("#wallpaperInput").addEventListener("change", async (event) => {
    const file = event.target.files && event.target.files[0];
    if (file) await uploadWallpaper(file);
  });
}

async function uploadWallpaper(file) {
  const check = validateUploadFile(file, "wallpaper");
  if (!check.ok) {
    toast(check.error, "error");
    return;
  }
  try {
    const dataUrl = await compressImageToDataURL(file, 1800, 0.82);
    if (!isSafeImageDataUrl(dataUrl) || dataUrl.length > 800000) {
      toast("Wallpaper is too large. Try a smaller image.", "error");
      return;
    }
    await savePrefs({ wallpaperId: "custom", wallpaperData: dataUrl });
    closeModal();
    toast("Wallpaper updated.");
  } catch (error) {
    toast("Could not upload wallpaper. Please try another image.", "error");
  }
}

function applyWallpaperChoice(id) {
  savePrefs({ wallpaperId: id, wallpaperData: null });
  closeModal();
  toast("Wallpaper updated.");
}

function closeModal() {
  $("#modalRoot").classList.add("hidden");
  $("#modalRoot").innerHTML = "";
  state.draft = { itemId: null, media: [], links: [], youtube: [] };
  state.draftFolderId = null;
  state.draftMoveId = null;
  state.detail = null;
  state.detailResolved = null;
  state.detailTabs = [];
  state.detailTab = 0;
  state.confirmAction = null;
  state.originalMedia = [];
}

function openSidebar() {
  $("#sidebar").classList.add("open");
  $("#sidebarOverlay").classList.remove("hidden");
}

function closeSidebar() {
  $("#sidebar").classList.remove("open");
  $("#sidebarOverlay").classList.add("hidden");
}

function selectFolder(folderId) {
  state.folderId = folderId;
  closeSidebar();
  renderAll();
}

function toggleFolder(folderId) {
  if (state.expandedFolders.has(folderId)) state.expandedFolders.delete(folderId);
  else state.expandedFolders.add(folderId);
  renderSidebar();
}

function setView(view) {
  state.view = view;
  savePrefs({ view });
  renderContent();
  $$(".view-switch button").forEach((button) => button.classList.toggle("active", button.dataset.view === view));
}

function clearFilters() {
  state.search = "";
  state.status = "all";
  state.mediaFilter = "all";
  state.sort = "date-asc";
  $("#searchInput").value = "";
  renderContent();
}

function toast(message, type = "success") {
  const root = $("#toastRoot");
  const element = document.createElement("div");
  element.className = `toast ${type}`;
  element.textContent = message;
  root.appendChild(element);
  setTimeout(() => {
    element.classList.add("toast-out");
    setTimeout(() => element.remove(), 260);
  }, 3200);
}

function togglePassword() {
  const wrapper = $("#passwordInput").closest(".password-wrap");
  wrapper.classList.toggle("revealed");
}

function setAuthModeAndReset() {
  setAuthMode(state.authMode);
}

document.addEventListener("click", (event) => {
  const statusChip = event.target.closest("[data-status]");
  if (statusChip) {
    state.status = statusChip.dataset.status;
    renderContent();
    return;
  }

  const actionElement = event.target.closest("[data-action]");
  if (!actionElement) return;
  const action = actionElement.dataset.action;
  const id = actionElement.dataset.id;

  if (action === "close-modal") {
    closeModal();
    return;
  }
  if (action === "confirm-action") {
    const actionToRun = state.confirmAction;
    state.confirmAction = null;
    closeModal();
    if (actionToRun) actionToRun();
    return;
  }
  if (action === "toggle-theme") {
    toggleTheme();
    return;
  }
  if (action === "google-signin") {
    handleGoogleSignIn();
    return;
  }
  if (action === "local-demo") {
    startLocalDemo();
    return;
  }
  if (action === "reset-password") {
    handleResetPassword();
    return;
  }
  if (action === "set-view") {
    setView(actionElement.dataset.view);
    return;
  }
  if (action === "select-root") {
    selectFolder(null);
    return;
  }
  if (action === "select-folder") {
    selectFolder(id);
    return;
  }
  if (action === "toggle-folder") {
    toggleFolder(id);
    return;
  }
  if (action === "new-item") {
    openItemModal();
    return;
  }
  if (action === "new-folder") {
    openFolderModal(null);
    return;
  }
  if (action === "edit-folder") {
    openFolderModal(getFolderById(id));
    return;
  }
  if (action === "delete-folder") {
    deleteFolder(id);
    return;
  }
  if (action === "delete-folder") {
    deleteFolder(id);
    return;
  }
  if (action === "open-detail") {
    openDetailModal(getItemById(id));
    return;
  }
  if (action === "edit-item") {
    openItemModal(getItemById(id));
    return;
  }
  if (action === "delete-item") {
    deleteItem(id);
    return;
  }
  if (action === "move-item") {
    openMoveModal(getItemById(id));
    return;
  }
  if (action === "add-link") {
    addDraftLink();
    return;
  }
  if (action === "add-youtube") {
    addDraftYouTube();
    return;
  }
  if (action === "remove-draft-media") {
    removeDraftMedia(actionElement.dataset.index);
    return;
  }
  if (action === "remove-draft-link") {
    removeDraftLink(actionElement.dataset.index);
    return;
  }
  if (action === "remove-draft-youtube") {
    removeDraftYouTube(actionElement.dataset.index);
    return;
  }
  if (action === "apply-wallpaper") {
    applyWallpaperChoice(id);
    return;
  }
  if (action === "open-wallpapers") {
    openWallpapers();
    return;
  }
  if (action === "open-sidebar") {
    openSidebar();
    return;
  }
  if (action === "close-sidebar") {
    closeSidebar();
    return;
  }
  if (action === "logout") {
    handleLogout();
    return;
  }
  if (action === "clear-filters") {
    clearFilters();
    return;
  }
  if (action === "detail-tab") {
    state.detailTab = Number(actionElement.dataset.index);
    updateDetailTabs();
    return;
  }
});

document.addEventListener("submit", (event) => {
  if (event.target.id === "emailForm") {
    event.preventDefault();
    handleEmailSubmit(event);
  } else if (event.target.id === "itemForm") {
    event.preventDefault();
    saveItemFromForm();
  } else if (event.target.id === "folderForm") {
    event.preventDefault();
    saveFolderFromForm();
  } else if (event.target.id === "moveForm") {
    event.preventDefault();
    saveMoveFromForm();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !$("#modalRoot").classList.contains("hidden")) closeModal();
});

$("#togglePassword").addEventListener("click", togglePassword);
$$(".auth-tab").forEach((button) => button.addEventListener("click", () => setAuthMode(button.dataset.authTab)));
$("#searchInput").addEventListener("input", (event) => {
  state.search = event.target.value;
  renderContent();
});
$("#statusChips").addEventListener("click", (event) => {
  const chip = event.target.closest("[data-status]");
  if (!chip) return;
  state.status = chip.dataset.status;
  renderContent();
});
$("#mediaFilter").addEventListener("change", (event) => {
  state.mediaFilter = event.target.value;
  renderContent();
});
$("#sortSelect").addEventListener("change", (event) => {
  state.sort = event.target.value;
  renderContent();
});
$("#includeSubfolders").addEventListener("change", (event) => {
  state.includeSubfolders = event.target.checked;
  renderContent();
});
$("#topAvatar").addEventListener("click", (event) => {
  event.stopPropagation();
  $("#accountMenu").classList.toggle("hidden");
});
document.addEventListener("click", (event) => {
  if (!$("#accountMenu").classList.contains("hidden") && !event.target.closest("#accountMenu") && !event.target.closest("#topAvatar")) {
    $("#accountMenu").classList.add("hidden");
  }
});

onAuthStateChanged(auth, async (user) => {
  if (user) {
    if (state.user && state.user.uid === user.uid && state.dataBound) return;
    state.user = user;
    state.localMode = false;
    state.dataBound = false;
    showApp();
    applyUserIdentity();
    await loadPrefs();
    subscribeData();
    renderAll();
  } else {
    if (state.user?.isLocal) return;
    state.user = null;
    state.items = [];
    state.folders = [];
    state.unsubs.forEach((unsub) => unsub());
    state.unsubs = [];
    state.dataBound = false;
    showLogin();
  }
});

applyTheme();
applyWallpaper();

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}
