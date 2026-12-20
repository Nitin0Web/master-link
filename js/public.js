
import { db } from "./firebase.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const $ = id => document.getElementById(id);

function validUrl(v) {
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

function applyLogoAdjust(image, settings) {
  const a = settings || {};

  const zoom = Math.min(250, Math.max(100, Number(a.zoom) || 100));
  const x = Math.min(50, Math.max(-50, Number(a.x) || 0));
  const y = Math.min(50, Math.max(-50, Number(a.y) || 0));

  image.style.transform =
    `translate(${x}%, ${y}%) scale(${zoom / 100})`;
}

async function init() {
  const slug = new URLSearchParams(location.search).get("b");

  if (!slug || !/^[a-z0-9-]{2,70}$/.test(slug)) {
    $("missing").classList.remove("hidden");
    return;
  }

  try {
    const snap = await getDoc(doc(db, "businessPages", slug));

    if (!snap.exists() || snap.data().active === false) {
      $("missing").classList.remove("hidden");
      return;
    }

    const d = snap.data();

    document.title = (d.businessName || "Business Links") + " | Official Links";

    $("businessName").textContent = d.businessName || "Connect with us";

    $("description").textContent =
      d.description || "Choose how you would like to connect with us.";

    if (d.logoUrl && validUrl(d.logoUrl)) {
      const logo = $("businessLogo");

      logo.src = validUrl(d.logoUrl);
      applyLogoAdjust(logo, d.logoAdjust);

      logo.classList.remove("hidden");
      $("mark").classList.add("hidden");

    } else {
      $("mark").textContent =
        (d.businessName || "B").trim()[0].toUpperCase();
    }

    showLink("googleLink", d.googleUrl);
    showLink("instagramLink", d.instagramUrl);
    showLink("mapLink", d.mapUrl);

    const phone = (d.whatsapp || "").replace(/\D/g, "");

    if (phone) {
      showLink("whatsappLink", "https://wa.me/" + phone);
    }

    if (
      ["googleLink", "whatsappLink", "instagramLink", "mapLink"]
        .every(id => $(id).classList.contains("hidden"))
    ) {
      $("missing").textContent =
        "No contact links have been added for this business yet.";

      $("missing").classList.remove("hidden");
    }

  } catch(e) {
    console.error(e);

    $("missing").textContent =
      "Unable to load this business page. Please try again later.";

    $("missing").classList.remove("hidden");
  }
}

init();
