import { db } from "./firebase.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const $ = id => document.getElementById(id);
let settings = null, selectedCategory = null, draft = "";
const pageRef = doc(db, "businessPages", "main");

function safeUrl(value) {
  try { const u = new URL(value); return ["https:", "http:"].includes(u.protocol) ? u.href : ""; }
  catch { return ""; }
}
function showLink(id, url) {
  const el = $(id), valid = safeUrl(url);
  if (valid) { el.href = valid; el.classList.remove("hidden"); }
}
function renderPrompts() {
  const category = (settings.categories || []).find(c => c.id === $("categorySelect").value);
  selectedCategory = category;
  $("promptFields").innerHTML = "";
  $("resultWrap").classList.add("hidden");
  if (!category) return;
  (category.prompts || []).forEach((prompt, i) => {
    const wrap = document.createElement("div"); wrap.className = "prompt";
    const label = document.createElement("label"); label.textContent = prompt;
    const area = document.createElement("textarea"); area.dataset.answer = String(i); area.placeholder = "Write about your own experience (optional)";
    wrap.append(label, area); $("promptFields").append(wrap);
  });
}
function makeReviewDraft() {
  const answers = [...$("promptFields").querySelectorAll("textarea")].map((el, i) => ({
    prompt: selectedCategory.prompts[i], answer: el.value.trim()
  })).filter(x => x.answer);
  if (!answers.length) { alert("Please answer at least one prompt based on your experience."); return; }
  const intro = `I had an experience with ${settings.businessName || "this business"}.`;
  const details = answers.map(x => `${x.prompt.replace(/[?]$/, "")}: ${x.answer}`).join(". ");
  draft = `${intro} ${details}.`;
  $("result").textContent = draft;
  $("resultWrap").classList.remove("hidden");
}
async function init() {
  try {
    const snap = await getDoc(pageRef);
    if (!snap.exists()) { $("description").textContent = "This business page is being set up. Please check back soon."; return; }
    settings = snap.data();
    document.title = settings.businessName || "Connect With Us";
    $("businessName").textContent = settings.businessName || "Connect With Us";
    $("description").textContent = settings.description || "Choose how you'd like to connect with us.";
    $("mark").textContent = (settings.businessName || "B").trim().charAt(0).toUpperCase();
    showLink("googleLink", settings.googleUrl);
    showLink("instagramLink", settings.instagramUrl);
    const phone = (settings.whatsapp || "").replace(/\D/g, "");
    if (phone) showLink("whatsappLink", `https://wa.me/${phone}`);
    const categories = (settings.categories || []).filter(c => c && c.name && Array.isArray(c.prompts) && c.prompts.length);
    if (categories.length) {
      $("reviewHelper").classList.remove("hidden");
      categories.forEach((c, i) => { const o = document.createElement("option"); o.value = c.id; o.textContent = c.name; $("categorySelect").append(o); });
      $("categorySelect").addEventListener("change", renderPrompts); renderPrompts();
    }
    $("makeDraft").addEventListener("click", makeReviewDraft);
    $("copyDraft").addEventListener("click", async () => { await navigator.clipboard.writeText(draft); $("copyDraft").textContent = "Copied!"; });
    $("postReview").addEventListener("click", () => { const url = safeUrl(settings.googleUrl); if (url) window.open(url, "_blank", "noopener"); else alert("Google Review link has not been added yet."); });
  } catch (e) { console.error(e); $("description").textContent = "Unable to load this page. Please try again later."; }
}
init();
