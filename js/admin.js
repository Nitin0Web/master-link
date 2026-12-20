
import { db, auth } from "./firebase.js";
import { uploadBusinessLogo } from "./cloudinary.js";

import {
  collection, doc, getDoc, getDocs,
  setDoc, deleteDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

const $ = id => document.getElementById(id);

let current = null;
let currentLogoUrl = "";
let currentLogoPublicId = "";
let removeLogoRequested = false;
let logoObjectUrl = "";

let logoAdjust = { zoom: 100, x: 0, y: 0 };

const base = location.origin + location.pathname.replace(/admin\.html$/, "");
const publicUrl = slug => base + "?b=" + encodeURIComponent(slug);

const msg = (id, text, error=false) => {
  $(id).textContent = text;
  $(id).className = error ? "muted err" : "muted status";
};

const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
}[c]));

const slugify = value => value.toLowerCase().trim()
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-|-$/g, "")
  .slice(0,70);

function defaultAdjust() {
  return { zoom: 100, x: 0, y: 0 };
}

function cleanAdjust(value) {
  const a = value || {};
  return {
    zoom: Math.min(250, Math.max(100, Number(a.zoom) || 100)),
    x: Math.min(50, Math.max(-50, Number(a.x) || 0)),
    y: Math.min(50, Math.max(-50, Number(a.y) || 0))
  };
}

function updateLogoPreview() {
  const image = $("logoPreview");

  image.style.transform =
    `translate(${logoAdjust.x}%, ${logoAdjust.y}%) scale(${logoAdjust.zoom / 100})`;

  $("logoZoom").value = logoAdjust.zoom;
  $("logoX").value = logoAdjust.x;
  $("logoY").value = logoAdjust.y;

  $("zoomValue").textContent = logoAdjust.zoom + "%";
  $("xValue").textContent = logoAdjust.x;
  $("yValue").textContent = logoAdjust.y;
}

function setAdjustments(value) {
  logoAdjust = cleanAdjust(value);

  $("logoZoom").value = logoAdjust.zoom;
  $("logoX").value = logoAdjust.x;
  $("logoY").value = logoAdjust.y;

  updateLogoPreview();
}

function showLogo(url) {
  const editor = $("logoEditor");

  if (url) {
    $("logoPreview").src = url;
    editor.classList.remove("hidden");
    updateLogoPreview();
  } else {
    $("logoPreview").removeAttribute("src");
    editor.classList.add("hidden");
  }
}

function releaseObjectUrl() {
  if (logoObjectUrl) {
    URL.revokeObjectURL(logoObjectUrl);
    logoObjectUrl = "";
  }
}

function clear() {
  releaseObjectUrl();

  current = null;
  currentLogoUrl = "";
  currentLogoPublicId = "";
  removeLogoRequested = false;
  logoAdjust = defaultAdjust();

  $("editorTitle").textContent = "Create a New Business";

  [
    "businessName", "slug", "description", "googleUrl",
    "instagramUrl", "mapUrl", "whatsapp"
  ].forEach(id => $(id).value = "");

  $("slug").disabled = false;
  delete $("slug").dataset.manual;

  $("logoFile").value = "";
  setAdjustments(defaultAdjust());
  showLogo("");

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
  $("businessList").innerHTML = "";

  const items = snap.docs.map(d => ({
    ...d.data(),
    slug: d.id
  })).sort((a,b) =>
    (a.businessName || "").localeCompare(b.businessName || "")
  );

  if (!items.length) {
    $("businessList").textContent = "No businesses yet. Create one below.";
    return;
  }

  items.forEach(x => {
    const row = document.createElement("div");
    row.className = "businessrow";

    row.innerHTML = `
      <div>
        <b>${esc(x.businessName || x.slug)}</b>
        <small>${esc(publicUrl(x.slug))}</small>
      </div>
      <div>
        <button class="btn light" data-edit="${esc(x.slug)}">Edit</button>
        <button class="btn danger" data-delete="${esc(x.slug)}">Delete</button>
        <a href="${esc(publicUrl(x.slug))}" target="_blank" rel="noopener">Open Link ↗</a>
      </div>
    `;

    $("businessList").append(row);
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

    releaseObjectUrl();

    current = slug;
    currentLogoUrl = d.logoUrl || "";
    currentLogoPublicId = d.logoPublicId || "";
    removeLogoRequested = false;

    logoAdjust = cleanAdjust(d.logoAdjust);

    $("editorTitle").textContent = "Edit: " + (d.businessName || slug);

    $("businessName").value = d.businessName || "";
    $("slug").value = slug;
    $("slug").disabled = true;

    $("description").value = d.description || "";
    $("googleUrl").value = d.googleUrl || "";
    $("instagramUrl").value = d.instagramUrl || "";
    $("mapUrl").value = d.mapUrl || "";
    $("whatsapp").value = d.whatsapp || "";

    $("logoFile").value = "";

    setAdjustments(logoAdjust);
    showLogo(currentLogoUrl);

    $("selectedLink").innerHTML =
      `Master link: <a href="${esc(publicUrl(slug))}" target="_blank" rel="noopener">${esc(publicUrl(slug))}</a>`;

    $("generatedLink").classList.add("hidden");
    $("copyLink").classList.add("hidden");
    $("openLink").classList.add("hidden");

    msg("profileStatus", "Business loaded successfully.");

  } catch(e) {
    console.error(e);
    msg("profileStatus", (e.code || "Error") + ": " + e.message, true);
  }
}

/* Upload logo and show live preview */
$("logoFile").onchange = () => {
  const f = $("logoFile").files[0];
  if (!f) return;

  if (!f.type.startsWith("image/")) {
    $("logoFile").value = "";
    msg("profileStatus", "Select an image file.", true);
    return;
  }

  if (f.size > 2 * 1024 * 1024) {
    $("logoFile").value = "";
    msg("profileStatus", "Logo must be 2 MB or smaller.", true);
    return;
  }

  releaseObjectUrl();

  removeLogoRequested = false;
  logoAdjust = defaultAdjust();

  logoObjectUrl = URL.createObjectURL(f);

  setAdjustments(defaultAdjust());
  showLogo(logoObjectUrl);

  msg("profileStatus", "Logo selected. Adjust it and save your profile.");
};

/* Live adjustment controls */
$("logoZoom").oninput = () => {
  logoAdjust.zoom = Number($("logoZoom").value);
  updateLogoPreview();
};

$("logoX").oninput = () => {
  logoAdjust.x = Number($("logoX").value);
  updateLogoPreview();
};

$("logoY").oninput = () => {
  logoAdjust.y = Number($("logoY").value);
  updateLogoPreview();
};

/* Reset logo position */
$("resetLogo").onclick = () => {
  setAdjustments(defaultAdjust());
  msg("profileStatus", "Logo adjustments reset. Save to apply changes.");
};

/* Remove logo */
$("removeLogo").onclick = () => {
  removeLogoRequested = true;

  releaseObjectUrl();

  currentLogoUrl = "";
  currentLogoPublicId = "";

  $("logoFile").value = "";
  showLogo("");

  logoAdjust = defaultAdjust();

  msg("profileStatus", "Logo will be removed when you save.");
};

/* Login */
$("loginBtn").onclick = async () => {
  msg("loginStatus", "Signing in...");

  try {
    await signInWithEmailAndPassword(
      auth,
      $("email").value.trim(),
      $("password").value
    );
  } catch(e) {
    msg("loginStatus", e.message, true);
  }
};

$("logoutBtn").onclick = async () => {
  try {
    await signOut(auth);
  } catch(e) {
    console.error(e);
  }
};

/* Authentication */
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

  } catch(e) {
    msg("loginStatus", (e.code || "Error") + ": " + e.message, true);
  }
});

/* Edit and delete business */
$("businessList").onclick = async e => {
  const edit = e.target.dataset.edit;
  const del = e.target.dataset.delete;

  if (edit) {
    await load(edit);
    return;
  }

  if (del) {
    if (!confirm("Permanently delete this business profile? Its public link will stop working.")) return;

    try {
      await deleteDoc(doc(db, "businessPages", del));

      if (current === del) clear();

      await list();
      msg("profileStatus", "Business deleted.");

    } catch(err) {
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
  $("slug").value = slugify($("slug").value);
};

/* Save business profile */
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

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      msg("profileStatus", "Invalid Short Link ID.", true);
      return;
    }

    if (!current) {
      const old = await getDoc(doc(db, "businessPages", slug));

      if (old.exists()) {
        msg("profileStatus", "This Link ID already exists. Choose another.", true);
        return;
      }
    }

    const f = $("logoFile").files[0];

    let logoUrl = currentLogoUrl;
    let logoPublicId = currentLogoPublicId;

    if (removeLogoRequested) {
      logoUrl = "";
      logoPublicId = "";
    }

    if (f) {
      msg("profileStatus", "Uploading logo to Cloudinary...");

      const uploaded = await uploadBusinessLogo(f);

      logoUrl = uploaded.url;
      logoPublicId = uploaded.publicId;
    }

    const data = {
      businessName: name,
      description: $("description").value.trim(),
      googleUrl: $("googleUrl").value.trim(),
      instagramUrl: $("instagramUrl").value.trim(),
      mapUrl: $("mapUrl").value.trim(),
      whatsapp: $("whatsapp").value.replace(/\D/g, ""),
      logoUrl: logoUrl || "",
      logoPublicId: logoPublicId || "",
      logoAdjust: logoUrl ? cleanAdjust(logoAdjust) : defaultAdjust(),
      active: true
    };

    await setDoc(doc(db, "businessPages", slug), data, { merge: true });

    current = slug;
    currentLogoUrl = logoUrl;
    currentLogoPublicId = logoPublicId;
    removeLogoRequested = false;

    $("slug").value = slug;
    $("slug").disabled = true;
    $("editorTitle").textContent = "Edit: " + name;

    $("logoFile").value = "";

    releaseObjectUrl();

    setAdjustments(data.logoAdjust);
    showLogo(currentLogoUrl);

    $("selectedLink").innerHTML =
      `Master link: <a href="${esc(publicUrl(slug))}" target="_blank" rel="noopener">${esc(publicUrl(slug))}</a>`;

    $("generatedLink").classList.add("hidden");
    $("copyLink").classList.add("hidden");
    $("openLink").classList.add("hidden");

    msg("profileStatus", "Business profile and adjusted logo saved successfully!");

    await list();

  } catch(e) {
    console.error(e);
    msg("profileStatus", (e.code || "Error") + ": " + e.message, true);

  } finally {
    btn.disabled = false;
  }
};

/* Generate link */
$("makeLink").onclick = () => {
  if (!current) {
    alert("Pehle business profile save ya select karo.");
    return;
  }

  const u = publicUrl(current);

  $("generatedLink").value = u;
  $("generatedLink").classList.remove("hidden");
  $("copyLink").classList.remove("hidden");
  $("openLink").classList.remove("hidden");

  msg("linkStatus", "Master link ready.");
};

/* Copy link */
$("copyLink").onclick = async () => {
  const u = $("generatedLink").value;
  if (!u) return;

  try {
    await navigator.clipboard.writeText(u);
    msg("linkStatus", "Master link copied!");

  } catch(e) {
    $("generatedLink").select();
    msg("linkStatus", "Link selected. Press Ctrl+C to copy.");
  }
};

/* Open link */
$("openLink").onclick = () => {
  const u = $("generatedLink").value;
  if (u) window.open(u, "_blank", "noopener");
};
