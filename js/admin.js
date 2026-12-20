
import { db, auth } from "./firebase.js";
import { uploadBusinessLogo } from "./cloudinary.js";

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";


/* ==============================
   BASIC SETTINGS
============================== */

const $ = id => document.getElementById(id);

let current = null;
let currentLogoUrl = "";
let currentLogoPublicId = "";
let previewObjectUrl = "";

let logoAdjust = {
  zoom: 100,
  x: 0,
  y: 0
};

const base = location.origin +
  location.pathname.replace(/admin\.html$/, "");

const publicUrl = slug =>
  base + "?b=" + encodeURIComponent(slug);


function message(id, text, error = false) {
  const el = $(id);
  if (!el) return;

  el.textContent = text;
  el.style.color = error ? "#dc3545" : "#555";
}


function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}


function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70);
}


/* ==============================
   LOGO ADJUSTMENT
============================== */

function updateLogoPreview() {
  const zoom = Number($("logoZoom").value);
  const x = Number($("logoX").value);
  const y = Number($("logoY").value);

  logoAdjust = { zoom, x, y };

  $("zoomValue").textContent = zoom + "%";
  $("xValue").textContent = x;
  $("yValue").textContent = y;

  $("logoPreview").style.transform =
    `translate(${x}px, ${y}px) scale(${zoom / 100})`;
}


function showLogo(url) {
  const img = $("logoPreview");
  const placeholder = $("logoPlaceholder");

  if (url) {
    img.src = url;
    img.style.display = "block";
    placeholder.style.display = "none";
    updateLogoPreview();
  } else {
    img.removeAttribute("src");
    img.style.display = "none";
    placeholder.style.display = "block";
  }
}


function resetLogoAdjust() {
  $("logoZoom").value = 100;
  $("logoX").value = 0;
  $("logoY").value = 0;

  updateLogoPreview();
}


$("logoZoom").addEventListener("input", updateLogoPreview);
$("logoX").addEventListener("input", updateLogoPreview);
$("logoY").addEventListener("input", updateLogoPreview);

$("resetLogo").addEventListener("click", () => {
  resetLogoAdjust();
  message("formStatus", "Logo adjustments reset.");
});


/* ==============================
   CLEAR FORM
============================== */

function clearForm() {
  current = null;
  currentLogoUrl = "";
  currentLogoPublicId = "";

  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = "";
  }

  $("formTitle").textContent = "Add New Business";

  [
    "businessName",
    "slug",
    "description",
    "googleUrl",
    "instagramUrl",
    "mapUrl",
    "whatsapp"
  ].forEach(id => {
    $(id).value = "";
  });

  $("slug").disabled = false;
  delete $("slug").dataset.manual;

  $("logoFile").value = "";

  resetLogoAdjust();
  showLogo("");

  message("formStatus", "Form cleared.");
}


$("clearForm").addEventListener("click", clearForm);


/* ==============================
   LOGO FILE SELECTION
============================== */

$("logoFile").addEventListener("change", () => {
  const file = $("logoFile").files[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {
    $("logoFile").value = "";
    message("formStatus", "Please select a valid image.", true);
    return;
  }

  if (file.size > 2 * 1024 * 1024) {
    $("logoFile").value = "";
    message("formStatus", "Logo must be 2 MB or smaller.", true);
    return;
  }

  const allowed = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowed.includes(file.type)) {
    $("logoFile").value = "";
    message("formStatus", "Only JPG, PNG and WEBP images are supported.", true);
    return;
  }

  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
  }

  previewObjectUrl = URL.createObjectURL(file);

  resetLogoAdjust();
  showLogo(previewObjectUrl);

  message("formStatus", "Logo selected. Adjust it and save your profile.");
});


/* ==============================
   BUSINESS SLUG
============================== */

$("businessName").addEventListener("input", () => {
  if (!current && !$("slug").dataset.manual) {
    $("slug").value = slugify($("businessName").value);
  }
});


$("slug").addEventListener("input", () => {
  $("slug").dataset.manual = "1";
  $("slug").value = slugify($("slug").value);
});


/* ==============================
   LOAD BUSINESS LIST
============================== */

async function loadBusinessList() {
  const list = $("businessList");

  list.innerHTML = "<p>Loading businesses...</p>";

  try {
    const snapshot = await getDocs(
      collection(db, "businessPages")
    );

    list.innerHTML = "";

    const businesses = snapshot.docs
      .map(item => ({
        ...item.data(),
        slug: item.id
      }))
      .sort((a, b) =>
        (a.businessName || "").localeCompare(
          b.businessName || ""
        )
      );

    if (businesses.length === 0) {
      list.innerHTML =
        '<p class="muted">No businesses added yet.</p>';
      return;
    }

    businesses.forEach(business => {
      const row = document.createElement("div");
      row.className = "business-item";

      row.innerHTML = `
        <div>
          <strong>${escapeHTML(business.businessName || business.slug)}</strong>
          <span class="muted">${escapeHTML(business.slug)}</span>
        </div>

        <div class="actions">
          <button class="secondary" data-edit="${escapeHTML(business.slug)}">
            Edit
          </button>

          <button class="danger" data-delete="${escapeHTML(business.slug)}">
            Delete
          </button>
        </div>
      `;

      list.appendChild(row);
    });

  } catch (error) {
    console.error(error);
    list.innerHTML = "";
    message(
      "listStatus",
      "Could not load businesses: " + error.message,
      true
    );
  }
}


/* ==============================
   LOAD EXISTING BUSINESS
============================== */

async function loadBusiness(slug) {
  try {
    message("formStatus", "Loading business...");

    const snapshot = await getDoc(
      doc(db, "businessPages", slug)
    );

    if (!snapshot.exists()) {
      message("formStatus", "Business not found.", true);
      return;
    }

    const data = snapshot.data();

    current = slug;

    currentLogoUrl = data.logoUrl || "";
    currentLogoPublicId = data.logoPublicId || "";

    $("formTitle").textContent =
      "Edit: " + (data.businessName || slug);

    $("businessName").value = data.businessName || "";
    $("slug").value = slug;
    $("slug").disabled = true;

    $("description").value = data.description || "";
    $("googleUrl").value = data.googleUrl || "";
    $("instagramUrl").value = data.instagramUrl || "";
    $("mapUrl").value = data.mapUrl || "";
    $("whatsapp").value = data.whatsapp || "";

    $("logoFile").value = "";

    const savedAdjust = data.logoAdjust || {};

    $("logoZoom").value = savedAdjust.zoom ?? 100;
    $("logoX").value = savedAdjust.x ?? 0;
    $("logoY").value = savedAdjust.y ?? 0;

    updateLogoPreview();
    showLogo(currentLogoUrl);

    message("formStatus", "Business loaded successfully.");

  } catch (error) {
    console.error(error);
    message("formStatus", error.message, true);
  }
}


/* ==============================
   SAVE BUSINESS PROFILE
============================== */

async function saveBusinessProfile() {
  const button = $("saveProfile");

  button.disabled = true;

  try {
    const name = $("businessName").value.trim();

    const slug = current ||
      slugify($("slug").value || name);

    if (!name || !slug) {
      message("formStatus", "Enter business name and slug.", true);
      return;
    }

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      message("formStatus", "Invalid business slug.", true);
      return;
    }

    if (!current) {
      const existing = await getDoc(
        doc(db, "businessPages", slug)
      );

      if (existing.exists()) {
        message(
          "formStatus",
          "This slug already exists. Choose another.",
          true
        );
        return;
      }
    }

    let logoUrl = currentLogoUrl;
    let logoPublicId = currentLogoPublicId;

    const file = $("logoFile").files[0];

    if (file) {
      message("formStatus", "Uploading logo to Cloudinary...");

      const uploaded = await uploadBusinessLogo(file);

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

      logoAdjust: {
        zoom: Number($("logoZoom").value),
        x: Number($("logoX").value),
        y: Number($("logoY").value)
      },

      active: true
    };

    message("formStatus", "Saving business profile...");

    await setDoc(
      doc(db, "businessPages", slug),
      data,
      { merge: true }
    );

    current = slug;
    currentLogoUrl = logoUrl;
    currentLogoPublicId = logoPublicId;

    $("slug").value = slug;
    $("slug").disabled = true;

    $("formTitle").textContent = "Edit: " + name;

    $("logoFile").value = "";

    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = "";
    }

    showLogo(currentLogoUrl);

    message(
      "formStatus",
      "Business profile and logo adjustments saved successfully!"
    );

    await loadBusinessList();

  } catch (error) {
    console.error(error);

    message(
      "formStatus",
      (error.code || "Error") + ": " + error.message,
      true
    );

  } finally {
    button.disabled = false;
  }
}


$("saveProfile").addEventListener(
  "click",
  saveBusinessProfile
);


/* ==============================
   SAVE LOGO ADJUSTMENTS
============================== */

$("saveLogoAdjust").addEventListener("click", async () => {
  if (!current && !$("businessName").value.trim()) {
    message(
      "formStatus",
      "First enter a business name.",
      true
    );
    return;
  }

  await saveBusinessProfile();
});


/* ==============================
   BUSINESS EDIT / DELETE
============================== */

$("businessList").addEventListener("click", async event => {
  const editSlug = event.target.dataset.edit;
  const deleteSlug = event.target.dataset.delete;

  if (editSlug) {
    await loadBusiness(editSlug);
    return;
  }

  if (deleteSlug) {
    const confirmed = confirm(
      "Are you sure you want to delete this business?"
    );

    if (!confirmed) return;

    try {
      await deleteDoc(
        doc(db, "businessPages", deleteSlug)
      );

      if (current === deleteSlug) {
        clearForm();
      }

      message("listStatus", "Business deleted successfully.");

      await loadBusinessList();

    } catch (error) {
      console.error(error);

      message(
        "listStatus",
        "Delete failed: " + error.message,
        true
      );
    }
  }
});


/* ==============================
   LOGIN
============================== */

$("loginBtn").addEventListener("click", async () => {
  const email = $("email").value.trim();
  const password = $("password").value;

  if (!email || !password) {
    message("loginStatus", "Enter email and password.", true);
    return;
  }

  message("loginStatus", "Signing in...");

  try {
    await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

  } catch (error) {
    console.error(error);
    message("loginStatus", error.message, true);
  }
});


/* ==============================
   LOGOUT
============================== */

$("logoutBtn").addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error(error);
  }
});


/* ==============================
   AUTHENTICATION CHECK
============================== */

onAuthStateChanged(auth, async user => {
  if (!user) {
    $("loginSection").classList.remove("hidden");
    $("dashboard").classList.add("hidden");
    return;
  }

  try {
    const adminDoc = await getDoc(
      doc(db, "admins", user.uid)
    );

    if (
      !adminDoc.exists() ||
      adminDoc.data().enabled !== true
    ) {
      await signOut(auth);

      message(
        "loginStatus",
        "This account is not authorized as an admin.",
        true
      );

      return;
    }

    $("loginSection").classList.add("hidden");
    $("dashboard").classList.remove("hidden");

    clearForm();

    await loadBusinessList();

  } catch (error) {
    console.error(error);

    message(
      "loginStatus",
      error.message,
      true
    );
  }
});
