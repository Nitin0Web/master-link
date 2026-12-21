import { db, auth } from "./firebase.js";
import { uploadBusinessLogo, validateLogoFile, MAX_LOGO_SIZE } from "./cloudinary.js";
import { initTubesBackground } from "./tubes-bg.js";
import { collection, doc, getDoc, getDocs, setDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";
import { signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

initTubesBackground({
  canvasId: "tubesCanvas",
  colors: ["#a99aff", "#6958d5", "#60aed5"],
  lightColors: ["#9b8cff", "#f967fb", "#60aed5", "#83f36e"],
  intensity: 160,
  opacity: 0.42,
  enableClickInteraction: false,
  toggleButtonId: "bgToggle",
  storageKey: "ml_admin_tubes_bg"
});

const $ = id => document.getElementById(id);

const SAFE_LOGO_BGS = new Set(["#ffffff", "#111827", "transparent"]);
const SLUG_REGEX = /^(?=.{2,70}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EXPORT_SIZE = 512;

let current = null;
let currentLogoUrl = "";
let currentLogoPublicId = "";
let currentLogoBg = "#ffffff";
let removeLogoRequested = false;

// Cropper state
let cropImg = null;
let cropActive = false;
let cropDirty = false;
let activeObjectUrl = "";
let dragPointerId = null;
let dragLastX = 0;
let dragLastY = 0;
const cropState = {
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
  bg: "#ffffff"
};

function getBaseUrl() {
  const cleanPath = location.pathname.replace(/(?:admin(?:\.html)?|index\.html)$/, "");
  return location.origin + (cleanPath.endsWith("/") ? cleanPath : cleanPath + "/");
}

const base = getBaseUrl();
const publicUrl = slug => base + "?b=" + encodeURIComponent(slug);
const msg = (id, text, error = false) => {
  const el = $(id);
  el.textContent = text;
  el.className = error ? "muted err" : "muted status";
};
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
));

// Live sanitizer preserves trailing hyphen while typing manually
const sanitizeSlugInput = value => value
  .toLowerCase()
  .replace(/[^a-z0-9-]+/g, "-")
  .replace(/-{2,}/g, "-")
  .replace(/^-+/, "")
  .slice(0, 70);

// Final strict slugify trims leading/trailing hyphens
const slugify = value => sanitizeSlugInput(value.trim()).replace(/-+$/, "");

function isSafeHttpUrl(raw) {
  if (!raw) return false;
  try {
    return ["http:", "https:"].includes(new URL(raw).protocol);
  } catch {
    return false;
  }
}

function validateOptionalUrl(raw, label) {
  const v = raw.trim();
  if (!v) return "";
  try {
    const u = new URL(v);
    if (!["http:", "https:"].includes(u.protocol)) {
      throw new Error(`${label} must start with https:// or http://`);
    }
    return u.href;
  } catch (e) {
    if (e.message.includes("must start with")) throw e;
    throw new Error(`Please enter a valid ${label} (starting with https://).`);
  }
}

function revokeActiveObjectUrl() {
  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = "";
  }
}

function setActiveSwatch(bg) {
  const safe = SAFE_LOGO_BGS.has(bg) ? bg : "#ffffff";
  cropState.bg = safe;
  document.querySelectorAll(".swatch").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.bg === safe);
  });
}

function showLogoPreview(url, bg = "#ffffff") {
  const box = $("logoBox");
  const previewWrap = $("logoPreviewWrap");
  const preview = $("logoPreview");
  const cropper = $("logoCropper");

  cropActive = false;
  cropper.classList.add("hidden");

  if (url && (url.startsWith("blob:") || isSafeHttpUrl(url))) {
    preview.style.background = SAFE_LOGO_BGS.has(bg) ? bg : "#ffffff";
    preview.onerror = () => {
      previewWrap.classList.add("hidden");
      box.classList.add("hidden");
      msg("profileStatus", "Saved logo could not be loaded. Please upload a new logo.", true);
    };
    preview.onload = () => {
      previewWrap.classList.remove("hidden");
      box.classList.remove("hidden");
    };
    preview.src = url;
    previewWrap.classList.remove("hidden");
    box.classList.remove("hidden");
  } else {
    preview.onerror = null;
    preview.onload = null;
    preview.removeAttribute("src");
    previewWrap.classList.add("hidden");
    box.classList.add("hidden");
  }
}

function getZoomBounds(img) {
  const fitInsideCircle = Math.min(img.naturalWidth, img.naturalHeight) / Math.hypot(img.naturalWidth, img.naturalHeight);
  const fillCircle = Math.max(img.naturalWidth / img.naturalHeight, img.naturalHeight / img.naturalWidth);
  return {
    fit: Number(Math.max(0.4, Math.min(1, fitInsideCircle)).toFixed(2)),
    fill: Number(Math.max(1, fillCircle).toFixed(2)),
    min: 0.4,
    max: Math.max(3, Math.ceil(fillCircle + 1.5))
  };
}

function renderCropCanvas(canvas, size) {
  if (!cropImg) return;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, size, size);

  if (cropState.bg !== "transparent") {
    ctx.fillStyle = cropState.bg;
    ctx.fillRect(0, 0, size, size);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const baseScale = Math.min(size / cropImg.naturalWidth, size / cropImg.naturalHeight);
  const drawW = cropImg.naturalWidth * baseScale * cropState.zoom;
  const drawH = cropImg.naturalHeight * baseScale * cropState.zoom;
  const x = size / 2 + cropState.offsetX * size - drawW / 2;
  const y = size / 2 + cropState.offsetY * size - drawH / 2;

  ctx.drawImage(cropImg, x, y, drawW, drawH);
}

function drawPreview() {
  const canvas = $("cropCanvas");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const size = Math.round(224 * dpr);
  if (canvas.width !== size || canvas.height !== size) {
    canvas.width = size;
    canvas.height = size;
  }
  renderCropCanvas(canvas, size);
  $("cropZoom").value = String(cropState.zoom);
  $("cropZoomVal").textContent = Math.round(cropState.zoom * 100) + "%";
}

function openCropper(img, initialBg = "#ffffff", presetMode = "fit") {
  cropImg = img;
  cropActive = true;
  cropDirty = true;

  const bounds = getZoomBounds(img);
  const slider = $("cropZoom");
  slider.min = String(bounds.min);
  slider.max = String(bounds.max);

  cropState.offsetX = 0;
  cropState.offsetY = 0;
  cropState.zoom = presetMode === "fill" ? bounds.fill : bounds.fit;
  setActiveSwatch(initialBg);

  $("logoBox").classList.remove("hidden");
  $("logoPreviewWrap").classList.add("hidden");
  $("logoCropper").classList.remove("hidden");
  drawPreview();
}

function canvasToBlob(canvas, type, quality) {
  return new Promise(resolve => {
    canvas.toBlob(blob => resolve(blob), type, quality);
  });
}

async function exportCroppedLogo() {
  const off = document.createElement("canvas");
  off.width = EXPORT_SIZE;
  off.height = EXPORT_SIZE;
  renderCropCanvas(off, EXPORT_SIZE);

  if (cropState.bg === "transparent") {
    const pngBlob = await canvasToBlob(off, "image/png");
    if (!pngBlob) throw new Error("Failed to process logo image.");
    if (pngBlob.size > MAX_LOGO_SIZE) {
      throw new Error("Adjusted logo exceeds 2 MB. Try zooming out or using a White/Dark background.");
    }
    return { blob: pngBlob, filename: "logo.png" };
  }

  let blob = await canvasToBlob(off, "image/webp", 0.92);
  let filename = "logo.webp";
  if (!blob || blob.type !== "image/webp") {
    blob = await canvasToBlob(off, "image/jpeg", 0.92);
    filename = "logo.jpg";
  }
  if (blob && blob.size > MAX_LOGO_SIZE) {
    blob = await canvasToBlob(off, "image/jpeg", 0.8);
    filename = "logo.jpg";
  }
  if (!blob) throw new Error("Failed to process logo image.");
  if (blob.size > MAX_LOGO_SIZE) {
    throw new Error("Adjusted logo exceeds 2 MB. Please choose a smaller image.");
  }
  return { blob, filename };
}

function resetCropperState() {
  revokeActiveObjectUrl();
  cropImg = null;
  cropActive = false;
  cropDirty = false;
  $("logoCropper").classList.add("hidden");
}

function clear() {
  current = null;
  currentLogoUrl = "";
  currentLogoPublicId = "";
  currentLogoBg = "#ffffff";
  removeLogoRequested = false;
  resetCropperState();

  $("editorTitle").textContent = "Create a New Business";
  ["businessName", "slug", "description", "googleUrl", "instagramUrl", "mapUrl", "whatsapp"].forEach(id => {
    $(id).value = "";
  });
  $("activeToggle").checked = true;
  $("slug").disabled = false;
  delete $("slug").dataset.manual;
  $("logoFile").value = "";
  showLogoPreview("");

  $("selectedLink").textContent = "Save or select a business first.";
  $("generatedLink").value = "";
  $("generatedLink").classList.add("hidden");
  $("copyLink").classList.add("hidden");
  $("openLink").classList.add("hidden");
  $("profileStatus").textContent = "";
  $("linkStatus").textContent = "";
}

async function list() {
  const snap = await getDocs(collection(db, "businessPages"));
  const listEl = $("businessList");
  listEl.innerHTML = "";

  const items = snap.docs
    .map(d => ({ ...d.data(), slug: d.id }))
    .sort((a, b) => (a.businessName || "").localeCompare(b.businessName || ""));

  if (!items.length) {
    listEl.textContent = "No businesses yet. Create one below.";
    return;
  }

  items.forEach(x => {
    const row = document.createElement("div");
    row.className = "businessrow";
    const name = x.businessName || x.slug;
    const initial = name.trim().charAt(0).toUpperCase() || "B";
    const isActive = x.active !== false;
    const bg = SAFE_LOGO_BGS.has(x.logoBg) ? x.logoBg : "#ffffff";

    const info = document.createElement("div");
    info.className = "biz-info";

    if (isSafeHttpUrl(x.logoUrl)) {
      const img = document.createElement("img");
      img.className = "biz-thumb";
      img.alt = "";
      img.style.background = bg;
      img.onerror = () => {
        const mark = document.createElement("div");
        mark.className = "biz-thumb-mark";
        mark.textContent = initial;
        img.replaceWith(mark);
      };
      img.src = x.logoUrl;
      info.append(img);
    } else {
      const mark = document.createElement("div");
      mark.className = "biz-thumb-mark";
      mark.textContent = initial;
      info.append(mark);
    }

    const text = document.createElement("div");
    text.className = "biz-text";
    text.innerHTML = `<div class="biz-title"><b>${esc(name)}</b><span class="badge ${isActive ? "active" : "paused"}">${isActive ? "Active" : "Hidden"}</span></div><small>${esc(publicUrl(x.slug))}</small>`;
    info.append(text);

    const actions = document.createElement("div");
    actions.className = "biz-actions";
    actions.innerHTML = `
      <button class="btn light" type="button" data-edit="${esc(x.slug)}">Edit</button>
      <button class="btn danger" type="button" data-delete="${esc(x.slug)}">Delete</button>
      <a href="${esc(publicUrl(x.slug))}" target="_blank" rel="noopener">Open ↗</a>
    `;

    row.append(info, actions);
    listEl.append(row);
  });
}

async function load(slug) {
  try {
    msg("profileStatus", "Loading business...");
    const snap = await getDoc(doc(db, "businessPages", slug));
    if (!snap.exists()) {
      msg("profileStatus", "Business not found.", true);
      return;
    }

    const d = snap.data();
    resetCropperState();
    current = slug;
    currentLogoUrl = d.logoUrl || "";
    currentLogoPublicId = d.logoPublicId || "";
    currentLogoBg = SAFE_LOGO_BGS.has(d.logoBg) ? d.logoBg : "#ffffff";
    removeLogoRequested = false;

    $("editorTitle").textContent = "Edit: " + (d.businessName || slug);
    $("businessName").value = d.businessName || "";
    $("slug").value = slug;
    $("slug").disabled = true;
    $("description").value = d.description || "";
    $("googleUrl").value = d.googleUrl || "";
    $("instagramUrl").value = d.instagramUrl || "";
    $("mapUrl").value = d.mapUrl || "";
    $("whatsapp").value = d.whatsapp || "";
    $("activeToggle").checked = d.active !== false;
    $("logoFile").value = "";

    showLogoPreview(currentLogoUrl, currentLogoBg);

    $("selectedLink").innerHTML = `Master link: <a href="${esc(publicUrl(slug))}" target="_blank" rel="noopener">${esc(publicUrl(slug))}</a>`;
    $("generatedLink").classList.add("hidden");
    $("copyLink").classList.add("hidden");
    $("openLink").classList.add("hidden");
    $("linkStatus").textContent = "";
    msg("profileStatus", "Business loaded successfully.");
  } catch (e) {
    console.error(e);
    msg("profileStatus", (e.code || "Error") + ": " + e.message, true);
  }
}

// Logo file selection -> open interactive circular adjuster
$("logoFile").onchange = () => {
  const f = $("logoFile").files[0];
  if (!f) return;

  const err = validateLogoFile(f);
  if (err) {
    $("logoFile").value = "";
    msg("profileStatus", err, true);
    return;
  }

  revokeActiveObjectUrl();
  activeObjectUrl = URL.createObjectURL(f);

  const img = new Image();
  img.onload = () => {
    removeLogoRequested = false;
    openCropper(img, currentLogoBg, "fit");
    msg("profileStatus", "Adjust your circular logo, then click Save Business Profile.");
  };
  img.onerror = () => {
    revokeActiveObjectUrl();
    $("logoFile").value = "";
    msg("profileStatus", "Could not read this image file. Please try another JPG, PNG or WEBP.", true);
  };
  img.src = activeObjectUrl;
};

// Re-adjust already-saved logo
$("adjustLogoBtn").onclick = () => {
  if (!currentLogoUrl) return;
  msg("profileStatus", "Loading logo into adjuster...");
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    removeLogoRequested = false;
    openCropper(img, currentLogoBg, "fit");
    msg("profileStatus", "Adjust your circular logo, then click Save Business Profile.");
  };
  img.onerror = () => {
    msg("profileStatus", "Unable to edit this existing logo directly due to image server permissions. Please re-upload the image file to adjust it.", true);
  };
  const sep = currentLogoUrl.includes("?") ? "&" : "?";
  img.src = currentLogoUrl + sep + "cb=" + Date.now();
};

function handleRemoveLogo() {
  removeLogoRequested = true;
  $("logoFile").value = "";
  resetCropperState();
  showLogoPreview("");
  msg("profileStatus", "Logo will be removed when you save.");
}

$("removeLogo").onclick = handleRemoveLogo;
$("cropRemove").onclick = handleRemoveLogo;

$("cropCancel").onclick = () => {
  $("logoFile").value = "";
  resetCropperState();
  if (currentLogoUrl && !removeLogoRequested) {
    showLogoPreview(currentLogoUrl, currentLogoBg);
    msg("profileStatus", "Logo adjustment cancelled.");
  } else {
    showLogoPreview("");
    $("profileStatus").textContent = "";
  }
};

// Cropper controls
$("cropZoom").oninput = () => {
  if (!cropImg) return;
  cropState.zoom = parseFloat($("cropZoom").value) || 1;
  cropDirty = true;
  drawPreview();
};

$("cropFit").onclick = () => {
  if (!cropImg) return;
  cropState.zoom = getZoomBounds(cropImg).fit;
  cropState.offsetX = 0;
  cropState.offsetY = 0;
  cropDirty = true;
  drawPreview();
};

$("cropFill").onclick = () => {
  if (!cropImg) return;
  cropState.zoom = getZoomBounds(cropImg).fill;
  cropState.offsetX = 0;
  cropState.offsetY = 0;
  cropDirty = true;
  drawPreview();
};

$("cropCenter").onclick = () => {
  if (!cropImg) return;
  cropState.offsetX = 0;
  cropState.offsetY = 0;
  cropDirty = true;
  drawPreview();
};

document.querySelectorAll(".swatch").forEach(btn => {
  btn.onclick = () => {
    setActiveSwatch(btn.dataset.bg);
    cropDirty = true;
    drawPreview();
  };
});

// Pointer drag & mouse wheel zoom on circular canvas
const cropCanvas = $("cropCanvas");

cropCanvas.addEventListener("pointerdown", e => {
  if (!cropImg) return;
  dragPointerId = e.pointerId;
  dragLastX = e.clientX;
  dragLastY = e.clientY;
  cropCanvas.classList.add("dragging");
  cropCanvas.setPointerCapture(e.pointerId);
});

cropCanvas.addEventListener("pointermove", e => {
  if (!cropImg || dragPointerId !== e.pointerId) return;
  const rect = cropCanvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const dx = e.clientX - dragLastX;
  const dy = e.clientY - dragLastY;
  dragLastX = e.clientX;
  dragLastY = e.clientY;

  cropState.offsetX = Math.max(-1.2, Math.min(1.2, cropState.offsetX + dx / rect.width));
  cropState.offsetY = Math.max(-1.2, Math.min(1.2, cropState.offsetY + dy / rect.height));
  cropDirty = true;
  drawPreview();
});

function stopDrag(e) {
  if (dragPointerId !== null && (!e || dragPointerId === e.pointerId)) {
    try { cropCanvas.releasePointerCapture(dragPointerId); } catch {}
    dragPointerId = null;
    cropCanvas.classList.remove("dragging");
  }
}

cropCanvas.addEventListener("pointerup", stopDrag);
cropCanvas.addEventListener("pointercancel", stopDrag);

cropCanvas.addEventListener("wheel", e => {
  if (!cropImg) return;
  e.preventDefault();
  const bounds = getZoomBounds(cropImg);
  const delta = e.deltaY < 0 ? 0.08 : -0.08;
  cropState.zoom = Math.max(bounds.min, Math.min(bounds.max, Number((cropState.zoom + delta).toFixed(2))));
  cropDirty = true;
  drawPreview();
}, { passive: false });

// Auth
$("loginForm").onsubmit = async e => {
  e.preventDefault();
  const btn = $("loginBtn");
  btn.disabled = true;
  msg("loginStatus", "Signing in...");
  try {
    await signInWithEmailAndPassword(auth, $("email").value.trim(), $("password").value);
  } catch (err) {
    msg("loginStatus", err.message, true);
  } finally {
    btn.disabled = false;
  }
};

$("logoutBtn").onclick = async () => {
  try {
    await signOut(auth);
  } catch (e) {
    console.error(e);
  }
};

onAuthStateChanged(auth, async user => {
  if (!user) {
    $("loginCard").classList.remove("hidden");
    $("dashboard").classList.add("hidden");
    return;
  }
  try {
    const a = await getDoc(doc(db, "admins", user.uid));
    if (!a.exists() || a.data().enabled !== true) {
      await signOut(auth);
      msg("loginStatus", "This account is not authorized as an admin.", true);
      return;
    }
    $("loginCard").classList.add("hidden");
    $("dashboard").classList.remove("hidden");
    await list();
    clear();
  } catch (e) {
    msg("loginStatus", (e.code || "Error") + ": " + e.message, true);
  }
});

// Business list actions
$("businessList").onclick = async e => {
  const editBtn = e.target.closest("button[data-edit]");
  const delBtn = e.target.closest("button[data-delete]");
  if (editBtn) {
    await load(editBtn.dataset.edit);
    return;
  }
  if (delBtn) {
    const delSlug = delBtn.dataset.delete;
    if (!confirm("Delete this business profile? Its public link will stop working. (Uploaded images can be removed manually from Cloudinary Media Library if needed.)")) {
      return;
    }
    try {
      await deleteDoc(doc(db, "businessPages", delSlug));
      if (current === delSlug) clear();
      await list();
      msg("profileStatus", "Business profile deleted. Note: the image file remains in Cloudinary until deleted from its Media Library.");
    } catch (err) {
      console.error(err);
      msg("profileStatus", (err.code || "Error") + ": " + err.message, true);
    }
  }
};

$("newBusiness").onclick = clear;

$("businessName").oninput = () => {
  if (!current && !$("slug").dataset.manual) {
    $("slug").value = slugify($("businessName").value);
  }
};

$("slug").oninput = () => {
  $("slug").dataset.manual = "1";
  $("slug").value = sanitizeSlugInput($("slug").value);
};

$("slug").onblur = () => {
  if (!current) {
    $("slug").value = slugify($("slug").value);
  }
};

// Save business profile
$("saveProfile").onclick = async () => {
  const btn = $("saveProfile");
  btn.disabled = true;
  msg("profileStatus", "Saving business profile...");

  try {
    const name = $("businessName").value.trim();
    const slug = current || slugify($("slug").value || name);

    if (!name || !slug) {
      msg("profileStatus", "Enter business name and Short Link ID.", true);
      return;
    }
    if (!SLUG_REGEX.test(slug)) {
      msg("profileStatus", "Short Link ID must be 2–70 characters (lowercase letters, numbers and single hyphens).", true);
      return;
    }

    const googleUrl = validateOptionalUrl($("googleUrl").value, "Google Review URL");
    const instagramUrl = validateOptionalUrl($("instagramUrl").value, "Instagram URL");
    const mapUrl = validateOptionalUrl($("mapUrl").value, "Google Maps Location URL");

    if (!current) {
      const old = await getDoc(doc(db, "businessPages", slug));
      if (old.exists()) {
        msg("profileStatus", "This Link ID already exists. Choose another.", true);
        return;
      }
    }

    let logoUrl = currentLogoUrl;
    let logoPublicId = currentLogoPublicId;
    let logoBg = currentLogoBg;

    if (removeLogoRequested) {
      logoUrl = "";
      logoPublicId = "";
      logoBg = "#ffffff";
    }

    if (cropActive && cropImg && cropDirty) {
      msg("profileStatus", "Preparing circular logo...");
      const { blob, filename } = await exportCroppedLogo();
      msg("profileStatus", "Uploading circular logo to Cloudinary...");
      const uploaded = await uploadBusinessLogo(blob, filename);
      logoUrl = uploaded.url;
      logoPublicId = uploaded.publicId;
      logoBg = cropState.bg;
    }

    const data = {
      businessName: name,
      description: $("description").value.trim(),
      googleUrl,
      instagramUrl,
      mapUrl,
      whatsapp: $("whatsapp").value.replace(/\D/g, ""),
      logoUrl: logoUrl || "",
      logoPublicId: logoPublicId || "",
      logoBg: logoBg || "#ffffff",
      active: $("activeToggle").checked
    };

    await setDoc(doc(db, "businessPages", slug), data, { merge: true });

    current = slug;
    currentLogoUrl = logoUrl;
    currentLogoPublicId = logoPublicId;
    currentLogoBg = logoBg;
    removeLogoRequested = false;
    resetCropperState();

    $("slug").value = slug;
    $("slug").disabled = true;
    $("editorTitle").textContent = "Edit: " + name;
    $("logoFile").value = "";
    showLogoPreview(currentLogoUrl, currentLogoBg);

    $("selectedLink").innerHTML = `Master link: <a href="${esc(publicUrl(slug))}" target="_blank" rel="noopener">${esc(publicUrl(slug))}</a>`;
    $("generatedLink").classList.add("hidden");
    $("copyLink").classList.add("hidden");
    $("openLink").classList.add("hidden");

    msg("profileStatus", "Business profile saved successfully!");
    await list();
  } catch (e) {
    console.error(e);
    msg("profileStatus", (e.code || "Error") + ": " + e.message, true);
  } finally {
    btn.disabled = false;
  }
};

// Master link generator
$("makeLink").onclick = () => {
  if (!current) {
    msg("linkStatus", "Save or select a business first.", true);
    return;
  }
  const u = publicUrl(current);
  $("generatedLink").value = u;
  $("generatedLink").classList.remove("hidden");
  $("copyLink").classList.remove("hidden");
  $("openLink").classList.remove("hidden");
  msg("linkStatus", "Master link ready.");
};

$("copyLink").onclick = async () => {
  const u = $("generatedLink").value;
  if (!u) return;
  try {
    await navigator.clipboard.writeText(u);
    msg("linkStatus", "Master link copied!");
  } catch {
    $("generatedLink").select();
    msg("linkStatus", "Link selected. Press Ctrl+C to copy.");
  }
};

$("openLink").onclick = () => {
  const u = $("generatedLink").value;
  if (u) window.open(u, "_blank", "noopener");
};
