
import { db, auth } from "./firebase.js";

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

const $ = id => document.getElementById(id);

let current = null;

const base = location.origin +
  location.pathname.replace(/admin\.html$/, "");

const publicUrl = slug =>
  base + "?b=" + encodeURIComponent(slug);

const msg = (id, text, error = false) => {
  $(id).textContent = text;
  $(id).className = error ? "muted err" : "muted status";
};

const esc = value =>
  String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);

const slugify = value =>
  value.toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70);

// CLEAR FORM
function clear() {
  current = null;

  $("editorTitle").textContent = "Create a New Business";

  [
    "businessName",
    "slug",
    "description",
    "googleUrl",
    "instagramUrl",
    "whatsapp"
  ].forEach(id => {
    $(id).value = "";
  });

  $("slug").disabled = false;
  delete $("slug").dataset.manual;

  $("selectedLink").textContent =
    "Save or select a business first.";

  $("generatedLink").value = "";
  $("generatedLink").classList.add("hidden");

  $("copyLink").classList.add("hidden");
  $("openLink").classList.add("hidden");

  $("profileStatus").textContent = "";
  $("linkStatus").textContent = "";
}

// LOAD BUSINESS LIST
async function list() {
  const snapshot = await getDocs(
    collection(db, "businessPages")
  );

  $("businessList").innerHTML = "";

  const businesses = snapshot.docs.map(item => ({
    ...item.data(),
    slug: item.id
  }));

  businesses.sort((a, b) =>
    (a.businessName || "").localeCompare(
      b.businessName || ""
    )
  );

  if (!businesses.length) {
    $("businessList").textContent =
      "No businesses yet. Create one below.";
    return;
  }

  businesses.forEach(business => {
    const row = document.createElement("div");
    row.className = "businessrow";

    row.innerHTML = `
      <div>
        <b>${esc(business.businessName || business.slug)}</b>
        <small>${esc(publicUrl(business.slug))}</small>
      </div>

      <div>
        <button class="btn light"
          data-edit="${esc(business.slug)}">
          Edit
        </button>

        <button class="btn"
          style="background:#b42318"
          data-delete="${esc(business.slug)}">
          Delete
        </button>

        <a href="${esc(publicUrl(business.slug))}"
          target="_blank" rel="noopener">
          Open Link ↗
        </a>
      </div>
    `;

    $("businessList").append(row);
  });
}

// LOAD SELECTED BUSINESS
async function load(slug) {
  try {
    msg("profileStatus", "Loading business...");

    const snapshot = await getDoc(
      doc(db, "businessPages", slug)
    );

    if (!snapshot.exists()) {
      msg("profileStatus", "Business not found.", true);
      return;
    }

    const data = snapshot.data();

    current = slug;

    $("editorTitle").textContent =
      "Edit: " + (data.businessName || slug);

    $("businessName").value = data.businessName || "";
    $("slug").value = slug;
    $("slug").disabled = true;

    $("description").value = data.description || "";
    $("googleUrl").value = data.googleUrl || "";
    $("instagramUrl").value = data.instagramUrl || "";
    $("whatsapp").value = data.whatsapp || "";

    $("selectedLink").innerHTML =
      `Master link: <a href="${esc(publicUrl(slug))}" target="_blank" rel="noopener">${esc(publicUrl(slug))}</a>`;

    $("generatedLink").value = "";
    $("generatedLink").classList.add("hidden");

    $("copyLink").classList.add("hidden");
    $("openLink").classList.add("hidden");

    msg("profileStatus", "Business loaded successfully.");

  } catch (error) {
    console.error("Load error:", error);
    msg("profileStatus", error.message, true);
  }
}

// LOGIN
$("loginBtn").onclick = async () => {
  msg("loginStatus", "Signing in...");

  try {
    await signInWithEmailAndPassword(
      auth,
      $("email").value.trim(),
      $("password").value
    );
  } catch (error) {
    console.error("Login error:", error);
    msg("loginStatus", error.message, true);
  }
};

// LOGOUT
$("logoutBtn").onclick = async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Logout error:", error);
  }
};

// AUTHENTICATION
onAuthStateChanged(auth, async user => {
  if (!user) {
    $("loginCard").classList.remove("hidden");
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

      msg(
        "loginStatus",
        "This account is not authorized as an admin.",
        true
      );

      return;
    }

    $("loginCard").classList.add("hidden");
    $("dashboard").classList.remove("hidden");

    await list();
    clear();

  } catch (error) {
    console.error("Authentication error:", error);
    msg("loginStatus", error.message, true);
  }
});

// BUSINESS LIST ACTIONS: EDIT AND DELETE
$("businessList").onclick = async event => {

  const editSlug = event.target.dataset.edit;
  const deleteSlug = event.target.dataset.delete;

  if (editSlug) {
    await load(editSlug);
    return;
  }

  if (deleteSlug) {

    const confirmed = confirm(
      "Are you sure you want to permanently delete this business and its Master Link? This action cannot be undone."
    );

    if (!confirmed) return;

    const deleteButton = event.target;
    deleteButton.disabled = true;

    try {
      await deleteDoc(
        doc(db, "businessPages", deleteSlug)
      );

      if (current === deleteSlug) {
        clear();
      }

      await list();

      msg(
        "profileStatus",
        "Business and Master Link deleted successfully!"
      );

    } catch (error) {
      console.error("Delete error:", error);

      msg(
        "profileStatus",
        (error.code || "Error") + ": " + error.message,
        true
      );

      deleteButton.disabled = false;
    }
  }
};

// CREATE ANOTHER BUSINESS
$("newBusiness").onclick = clear;

// AUTOMATIC SLUG
$("businessName").oninput = () => {
  if (!current && !$("slug").dataset.manual) {
    $("slug").value = slugify(
      $("businessName").value
    );
  }
};

// MANUAL SLUG
$("slug").oninput = () => {
  $("slug").dataset.manual = "1";
  $("slug").value = slugify($("slug").value);
};

// SAVE BUSINESS PROFILE
$("saveProfile").onclick = async () => {

  const button = $("saveProfile");
  button.disabled = true;

  msg("profileStatus", "Saving business profile...");

  try {
    const name = $("businessName").value.trim();

    const slug = current ||
      slugify($("slug").value || name);

    if (!name || !slug) {
      msg(
        "profileStatus",
        "Enter business name and Short Link ID.",
        true
      );
      return;
    }

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      msg("profileStatus", "Invalid Short Link ID.", true);
      return;
    }

    if (!current) {
      const existing = await getDoc(
        doc(db, "businessPages", slug)
      );

      if (existing.exists()) {
        msg(
          "profileStatus",
          "This Link ID already exists. Choose another.",
          true
        );
        return;
      }
    }

    const data = {
      businessName: name,
      description: $("description").value.trim(),
      googleUrl: $("googleUrl").value.trim(),
      instagramUrl: $("instagramUrl").value.trim(),
      whatsapp: $("whatsapp").value.replace(/\D/g, ""),
      active: true
    };

    await setDoc(
      doc(db, "businessPages", slug),
      data,
      { merge: true }
    );

    current = slug;

    $("slug").value = slug;
    $("slug").disabled = true;

    $("editorTitle").textContent = "Edit: " + name;

    $("selectedLink").innerHTML =
      `Master link: <a href="${esc(publicUrl(slug))}" target="_blank" rel="noopener">${esc(publicUrl(slug))}</a>`;

    $("generatedLink").value = "";
    $("generatedLink").classList.add("hidden");
    $("copyLink").classList.add("hidden");
    $("openLink").classList.add("hidden");

    msg(
      "profileStatus",
      "Business profile saved successfully!"
    );

    await list();

  } catch (error) {
    console.error("Save error:", error);

    msg(
      "profileStatus",
      (error.code || "Error") + ": " + error.message,
      true
    );

  } finally {
    button.disabled = false;
  }
};

// GENERATE MASTER LINK
$("makeLink").onclick = () => {

  if (!current) {
    alert("Pehle business profile save ya select karo.");
    return;
  }

  const url = publicUrl(current);

  $("generatedLink").value = url;

  $("generatedLink").classList.remove("hidden");
  $("copyLink").classList.remove("hidden");
  $("openLink").classList.remove("hidden");

  msg(
    "linkStatus",
    "Master link ready. You can share this URL."
  );
};

// COPY MASTER LINK
$("copyLink").onclick = async () => {

  const url = $("generatedLink").value;

  if (!url) return;

  try {
    await navigator.clipboard.writeText(url);

    msg("linkStatus", "Master link copied!");

  } catch (error) {
    $("generatedLink").select();

    msg(
      "linkStatus",
      "Link selected. Press Ctrl+C to copy."
    );
  }
};

// OPEN MASTER LINK
$("openLink").onclick = () => {

  const url = $("generatedLink").value;

  if (url) {
    window.open(url, "_blank", "noopener");
  }
};
