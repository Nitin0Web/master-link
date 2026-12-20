
import { db } from "./firebase.js";
import {
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const $ = id => document.getElementById(id);

function validUrl(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function showLink(id, url) {
  const safeUrl = validUrl(url);

  if (safeUrl) {
    const element = $(id);
    element.href = safeUrl;
    element.classList.remove("hidden");
  }
}

function clamp(value, min, max, fallback) {
  const number = Number(value);
  return Number.isFinite(number)
    ? Math.min(max, Math.max(min, number))
    : fallback;
}

function showFallback(name) {
  $("businessLogoFrame").classList.add("hidden");
  $("mark").textContent = (name || "B").trim()[0].toUpperCase();
  $("mark").classList.remove("hidden");
}

async function init() {
  const slug = new URLSearchParams(location.search).get("b");

  if (!slug || !/^[a-z0-9-]{2,70}$/.test(slug)) {
    $("missing").classList.remove("hidden");
    return;
  }

  try {
    const snapshot = await getDoc(
      doc(db, "businessPages", slug)
    );

    if (!snapshot.exists() || snapshot.data().active === false) {
      $("missing").classList.remove("hidden");
      return;
    }

    const data = snapshot.data();
    const businessName = data.businessName || "Business Links";

    document.title = businessName + " | Official Links";
    $("businessName").textContent = businessName;
    $("description").textContent =
      data.description || "Choose how you would like to connect with us.";

    // Logo and saved adjustments
    const logoUrl = validUrl(data.logoUrl || "");

    if (logoUrl) {
      const frame = $("businessLogoFrame");
      const logo = $("businessLogo");
      const adjustment = data.logoAdjust || {};

      const zoom = clamp(adjustment.zoom, 50, 200, 100);
      const x = clamp(adjustment.x, -60, 60, 0);
      const y = clamp(adjustment.y, -60, 60, 0);

      logo.onload = () => {
        frame.classList.remove("hidden");
        $("mark").classList.add("hidden");
      };

      logo.onerror = () => {
        showFallback(businessName);
      };

      logo.style.transform =
        `translate(${x}px, ${y}px) scale(${zoom / 100})`;

      logo.src = logoUrl;
    } else {
      showFallback(businessName);
    }

    // Business links
    showLink("googleLink", data.googleUrl);
    showLink("instagramLink", data.instagramUrl);
    showLink("mapLink", data.mapUrl);

    const phone = (data.whatsapp || "").replace(/\D/g, "");

    if (phone) {
      showLink(
        "whatsappLink",
        "https://wa.me/" + phone
      );
    }

    // No links available
    const linkIds = [
      "googleLink",
      "whatsappLink",
      "instagramLink",
      "mapLink"
    ];

    if (linkIds.every(id => $(id).classList.contains("hidden"))) {
      $("missing").textContent =
        "No contact links have been added for this business yet.";
      $("missing").classList.remove("hidden");
    }

  } catch (error) {
    console.error("Public page error:", error);

    $("missing").textContent =
      "Unable to load this business page. Please try again later.";

    $("missing").classList.remove("hidden");
  }
}

init();
