import { db } from "./firebase.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";
import { initTubesBackground } from "./tubes-bg.js";

initTubesBackground({
  canvasId: "tubesCanvas",
  colors: ["#a99aff", "#f967fb", "#60aed5"],
  lightColors: ["#83f36e", "#fe8a2e", "#ff008a", "#60aed5"],
  intensity: 200,
  opacity: 0.9,
  enableClickInteraction: true,
  ignoreClickSelector: "a, button, .panel"
});

const $ = id => document.getElementById(id);

function validUrl(v) {
  if (!v) return "";
  try {
    const u = new URL(v);
    return ["https:", "http:"].includes(u.protocol) ? u.href : "";
  } catch {
    return "";
  }
}

function showLink(id, url) {
  const u = validUrl(url);
  if (u) {
    $(id).href = u;
    $(id).classList.remove("hidden");
  }
}

function showFallbackMark(name) {
  const logo = $("businessLogo");
  const mark = $("mark");
  logo.classList.add("hidden");
  logo.removeAttribute("src");
  mark.textContent = (name || "B").trim().charAt(0).toUpperCase() || "B";
  mark.classList.remove("hidden");
}

function showMissing(text) {
  if (text) $("missing").textContent = text;
  $("missing").classList.remove("hidden");
}

async function init() {
  const slug = new URLSearchParams(location.search).get("b")?.trim().toLowerCase();
  if (!slug || !/^(?=.{2,70}$)[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    showMissing();
    return;
  }

  try {
    const snap = await getDoc(doc(db, "businessPages", slug));
    if (!snap.exists() || snap.data().active === false) {
      showMissing();
      return;
    }

    const d = snap.data();
    const name = d.businessName || "Connect with us";
    document.title = (d.businessName || "Business Links") + " | Official Links";
    $("businessName").textContent = name;
    $("description").textContent = d.description || "Choose how you would like to connect with us.";

    const SAFE_LOGO_BGS = new Set(["#ffffff", "#111827", "transparent"]);
const safeLogo = validUrl(d.logoUrl);
    if (safeLogo) {
      const logoEl = $("businessLogo");
      const markEl = $("mark");
      logoEl.alt = name + " logo";
      logoEl.style.background = SAFE_LOGO_BGS.has(d.logoBg) ? d.logoBg : "#ffffff";
      logoEl.onerror = () => showFallbackMark(name);
      logoEl.onload = () => {
        logoEl.classList.remove("hidden");
        markEl.classList.add("hidden");
      };
      markEl.textContent = name.trim().charAt(0).toUpperCase() || "B";
      logoEl.src = safeLogo;
    } else {
      showFallbackMark(name);
    }

    showLink("googleLink", d.googleUrl);
    showLink("instagramLink", d.instagramUrl);
    showLink("mapLink", d.mapUrl);

    const phone = String(d.whatsapp || "").replace(/\D/g, "");
    if (phone) showLink("whatsappLink", "https://wa.me/" + phone);

    const allHidden = ["googleLink", "whatsappLink", "instagramLink", "mapLink"]
      .every(id => $(id).classList.contains("hidden"));
    if (allHidden) {
      showMissing("No contact links have been added for this business yet.");
    }
  } catch (e) {
    console.error(e);
    showMissing("Unable to load this business page. Please try again later.");
  }
}

init();
