
import { db, auth } from "./firebase.js";

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

// Basic helpers
const $ = id => document.getElementById(id);

let cats = [];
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
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);

const slugify = value =>
  value.toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70);

// Clear editor
function clear() {
  current = null;
  cats = [];

  $("editorTitle").textContent = "Create a new business";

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

  $("categories").innerHTML = "";
  $("selectedLink").textContent =
    "Save or select a business first.";

  $("generatedLink").value = "";
  $("generatedLink").classList.add("hidden");
  $("copyLink").classList.add("hidden");
  $("openLink").classList.add("hidden");

  $("linkStatus").textContent = "";
  $("profileStatus").textContent = "";
  $("categoryStatus").textContent = "";
}

// Render categories
function renderCats() {
  $("categories").innerHTML = "";

  cats.forEach((category, i) => {
    const box = document.createElement("div");
    box.className = "category";

    box.innerHTML = `
      <b>${esc(category.name)}</b>
      <button class="danger" data-remove="${i}">Remove</button>

      <label>Category name</label>
      <input data-name="${i}" value="${esc(category.name)}">

      <label>Writing tone</label>
      <input data-tone="${i}"
        value="${esc(category.tone || "Natural and friendly")}">

      <label>Prompts</label>
      <div data-list="${i}"></div>

      <button class="btn light" data-add="${i}">
        + Add prompt
      </button>
    `;

    $("categories").append(box);

    const list = box.querySelector(`[data-list="${i}"]`);

    (category.prompts || []).forEach((prompt, j) => {
      const row = document.createElement("div");
      row.className = "promptrow";

      row.innerHTML = `
        <input data-prompt="${i}-${j}" value="${esc(prompt)}">
        <button class="danger" data-del="${i}-${j}">×</button>
      `;

      list.append(row);
    });
  });
}

// Collect category inputs
function collect() {
  cats = cats.map((category, i) => ({
    ...category,

    name:
      document.querySelector(`[data-name="${i}"]`)
        ?.value.trim() || category.name,

    tone:
      document.querySelector(`[data-tone="${i}"]`)
        ?.value.trim() || "Natural and friendly",

    prompts: [
      ...document.querySelectorAll(
        `[data-list="${i}"] input[data-prompt]`
      )
    ]
      .map(input => input.value.trim())
      .filter(Boolean)
  }));
}

// Load business list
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
    (a.businessName || "").localeCompare(b.businessName || "")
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
          data-edit="${esc(business.slug)}">Edit</button>

        <a href="${esc(publicUrl(business.slug))}"
          target="_blank" rel="noopener">Open link ↗</a>
      </div>
    `;

    $("businessList").append(row);
  });
}

// Load a selected business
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
    cats = data.categories || [];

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
      `Master link: <a href="${esc(publicUrl(slug))}" target="_blank">${esc(publicUrl(slug))}</a>`;

    $("generatedLink").value = "";
    $("generatedLink").classList.add("hidden");
    $("copyLink").classList.add("hidden");
    $("openLink").classList.add("hidden");

    renderCats();

    msg("profileStatus", "Business loaded successfully.");

  } catch (error) {
    console.error("Load error:", error);
    msg("profileStatus", error.message, true);
  }
}

// Login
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

// Logout
$("logoutBtn").onclick = async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error(error);
  }
};

// Authentication state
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
    console.error("Authentication check error:", error);
    msg("loginStatus", error.message, true);
  }
});

// Edit business
$("businessList").onclick = event => {
  const slug = event.target.dataset.edit;

  if (slug) {
    load(slug);
  }
};

// Create another business
$("newBusiness").onclick = clear;

// Automatically generate slug
$("businessName").oninput = () => {
  if (!current && !$("slug").dataset.manual) {
    $("slug").value = slugify($("businessName").value);
  }
};

// Manual slug input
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
    const slug = current || slugify($("slug").value || name);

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

    // Check duplicate ID for new businesses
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
      categories: cats,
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
      `Master link: <a href="${esc(publicUrl(slug))}" target="_blank">${esc(publicUrl(slug))}</a>`;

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

// Add category
$("addCategory").onclick = () => {
  collect();

  const name = $("newCategory").value.trim();

  if (!name) {
    alert("Enter category name");
    return;
  }

  cats.push({
    id: crypto.randomUUID(),
    name,
    tone: $("newTone").value,
    prompts: [
      "What did you like about your experience?",
      "How was the service?",
      "Would you recommend this business?"
    ]
  });

  $("newCategory").value = "";
  renderCats();
};

// Category actions
$("categories").onclick = event => {
  const remove = event.target.dataset.remove;
  const add = event.target.dataset.add;
  const del = event.target.dataset.del;

  if (remove !== undefined) {
    collect();
    cats.splice(Number(remove), 1);
    renderCats();
  }

  if (add !== undefined) {
    collect();
    cats[Number(add)].prompts.push(
      "What stood out to you?"
    );
    renderCats();
  }

  if (del !== undefined) {
    collect();

    const [i, j] = del.split("-").map(Number);

    cats[i].prompts.splice(j, 1);
    renderCats();
  }
};

// Save categories
$("saveCategories").onclick = async () => {
  const button = $("saveCategories");
  button.disabled = true;

  try {
    if (!current) {
      msg(
        "categoryStatus",
        "Save the business profile first.",
        true
      );
      return;
    }

    collect();

    if (cats.some(c => !c.name || !c.prompts.length)) {
      msg(
        "categoryStatus",
        "Each category needs a name and at least one prompt.",
        true
      );
      return;
    }

    await setDoc(
      doc(db, "businessPages", current),
      { categories: cats },
      { merge: true }
    );

    msg(
      "categoryStatus",
      "Categories and prompts saved successfully."
    );

  } catch (error) {
    console.error("Category save error:", error);
    msg("categoryStatus", error.message, true);

  } finally {
    button.disabled = false;
  }
};

// Generate master link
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

// Copy master link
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

// Open master link
$("openLink").onclick = () => {
  const url = $("generatedLink").value;

  if (url) {
    window.open(url, "_blank", "noopener");
  }
};
