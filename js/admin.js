import { db, auth } from "./firebase.js";
import { doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";
import { signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

const $ = id => document.getElementById(id);
const pageRef = doc(db, "businessPages", "main");
let categories = [];
const status = (id, msg, error=false) => { $(id).textContent = msg; $(id).className = error ? "muted err" : "muted status"; };
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function renderCategories() {
  $("categories").innerHTML = "";
  categories.forEach((c, ci) => {
    const box = document.createElement("div"); box.className = "category";
    box.innerHTML = `<div class="row"><strong>${esc(c.name)}</strong><button class="danger" data-remove="${ci}">Remove category</button></div>
      <label>Category name</label><input data-name="${ci}" value="${esc(c.name)}">
      <label>Writing tone / AI instruction</label><input data-tone="${ci}" value="${esc(c.tone || "Natural and friendly")}" placeholder="Natural and friendly">
      <label>Review prompts</label><div data-prompts="${ci}"></div><button class="btn light" data-addprompt="${ci}">+ Add prompt</button>`;
    $("categories").append(box);
    const list = box.querySelector(`[data-prompts="${ci}"]`);
    (c.prompts || []).forEach((p, pi) => {
      const row = document.createElement("div"); row.className = "promptrow";
      row.innerHTML = `<input data-prompt="${ci}-${pi}" value="${esc(p)}"><button class="danger" data-deleteprompt="${ci}-${pi}">×</button>`;
      list.append(row);
    });
  });
}
function collectCategories() {
  categories = categories.map((c, ci) => {
    const name = document.querySelector(`[data-name="${ci}"]`)?.value.trim() || c.name;
    const tone = document.querySelector(`[data-tone="${ci}"]`)?.value.trim() || "Natural and friendly";
    const prompts = [...document.querySelectorAll(`[data-prompts="${ci}"] input[data-prompt]`)].map(x => x.value.trim()).filter(Boolean);
    return {...c, name, tone, prompts};
  });
}
$("loginBtn").addEventListener("click", async () => {
  status("loginStatus", "Signing in…");
  try { await signInWithEmailAndPassword(auth, $("email").value.trim(), $("password").value); }
  catch (e) { status("loginStatus", e.message, true); }
});
$("logoutBtn").addEventListener("click", () => signOut(auth));
onAuthStateChanged(auth, async user => {
  if (!user) { $("loginCard").classList.remove("hidden"); $("dashboard").classList.add("hidden"); return; }
  try {
    const adminSnap = await getDoc(doc(db, "admins", user.uid));
    if (!adminSnap.exists() || adminSnap.data().enabled !== true) { await signOut(auth); status("loginStatus", "This account is not authorized as an admin. Ask the project owner to add your UID to the admins collection.", true); return; }
    $("loginCard").classList.add("hidden"); $("dashboard").classList.remove("hidden");
    const snap = await getDoc(pageRef);
    const d = snap.exists() ? snap.data() : {};
    $("businessName").value = d.businessName || ""; $("description").value = d.description || "";
    $("googleUrl").value = d.googleUrl || ""; $("instagramUrl").value = d.instagramUrl || ""; $("whatsapp").value = d.whatsapp || "";
    categories = Array.isArray(d.categories) ? d.categories : [];
    renderCategories();
  } catch (e) { status("loginStatus", e.message, true); }
});
$("saveProfile").addEventListener("click", async () => {
  try {
    await setDoc(pageRef, { businessName: $("businessName").value.trim(), description: $("description").value.trim(),
      googleUrl: $("googleUrl").value.trim(), instagramUrl: $("instagramUrl").value.trim(),
      whatsapp: $("whatsapp").value.replace(/\D/g, "") }, {merge:true});
    status("profileStatus", "Profile and links saved.");
  } catch(e) { status("profileStatus", e.message, true); }
});
$("addCategory").addEventListener("click", () => {
  collectCategories();
  const name = $("newCategory").value.trim(); if (!name) { alert("Enter a category name."); return; }
  categories.push({id: crypto.randomUUID(), name, tone: $("newTone").value, prompts: ["What did you like about your experience?", "How was the service?", "Would you recommend this business?"]});
  $("newCategory").value = ""; renderCategories();
});
$("categories").addEventListener("click", e => {
  const remove = e.target.dataset.remove, add = e.target.dataset.addprompt, del = e.target.dataset.deleteprompt;
  if (remove !== undefined) { collectCategories(); categories.splice(Number(remove), 1); renderCategories(); }
  if (add !== undefined) { collectCategories(); const i = Number(add); categories[i].prompts.push("What stood out to you?"); renderCategories(); }
  if (del !== undefined) { collectCategories(); const [i,j] = del.split("-").map(Number); categories[i].prompts.splice(j,1); renderCategories(); }
});
$("saveCategories").addEventListener("click", async () => {
  collectCategories();
  if (categories.some(c => !c.name || !c.prompts.length)) { status("categoryStatus", "Each category needs a name and at least one prompt.", true); return; }
  try { await setDoc(pageRef, {categories}, {merge:true}); status("categoryStatus", "Categories and prompts saved successfully."); }
  catch(e) { status("categoryStatus", e.message, true); }
});
$("makeQr").addEventListener("click", () => {
  const url = $("publicUrl").value.trim(); $("qrArea").innerHTML = "";
  if (!/^https?:\/\//i.test(url)) { alert("Enter your deployed website URL, including https://"); return; }
  new QRCode($("qrArea"), {text:url, width:220, height:220, correctLevel:QRCode.CorrectLevel.H});
});
