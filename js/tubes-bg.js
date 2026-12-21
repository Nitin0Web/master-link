// Interactive 3D neon tubes background adapted from the threejs-components reference.
// Original concept by Kevin Levron (https://www.framer.com/@kevin-levron/).

const TUBES_CDN_URL = "https://cdn.jsdelivr.net/npm/threejs-components@0.0.19/build/cursors/tubes1.min.js";

const DEFAULT_COLORS = ["#a99aff", "#f967fb", "#60aed5"];
const DEFAULT_LIGHT_COLORS = ["#83f36e", "#fe8a2e", "#ff008a", "#60aed5"];

function randomColors(count) {
  return Array.from({ length: count }, () =>
    "#" + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0")
  );
}

function hasWebGL() {
  try {
    const test = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
      (test.getContext("webgl2") || test.getContext("webgl") || test.getContext("experimental-webgl"))
    );
  } catch {
    return false;
  }
}

function prefersReducedMotion() {
  return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

export function initTubesBackground(options = {}) {
  const {
    canvasId = "tubesCanvas",
    colors = DEFAULT_COLORS,
    lightColors = DEFAULT_LIGHT_COLORS,
    intensity = 200,
    opacity = 0.9,
    enableClickInteraction = true,
    ignoreClickSelector = "a, button, input, textarea, select, label, .panel, .card, #cropCanvas",
    toggleButtonId = "",
    storageKey = ""
  } = options;

  const canvas = document.getElementById(canvasId);
  const toggleBtn = toggleButtonId ? document.getElementById(toggleButtonId) : null;
  if (!canvas) return null;

  let tubesApp = null;
  let loading = false;
  let enabled = !prefersReducedMotion();

  if (storageKey) {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved === "off") enabled = false;
      if (saved === "on") enabled = true;
    } catch {
      // Ignore storage errors (private browsing, etc.)
    }
  }

  function updateToggleUI() {
    if (!toggleBtn) return;
    toggleBtn.setAttribute("aria-pressed", String(enabled));
    toggleBtn.classList.toggle("is-on", enabled);
    toggleBtn.textContent = enabled ? "✦ 3D BG: On" : "✦ 3D BG: Off";
  }

  function showCanvas(visible) {
    canvas.style.opacity = visible ? String(opacity) : "0";
    canvas.style.display = visible ? "block" : "none";
  }

  async function ensureLoaded() {
    if (tubesApp || loading) return;
    if (!hasWebGL()) {
      enabled = false;
      showCanvas(false);
      if (toggleBtn) toggleBtn.classList.add("hidden");
      return;
    }

    loading = true;
    try {
      const module = await import(TUBES_CDN_URL);
      const TubesCursor = module?.default;
      if (typeof TubesCursor !== "function") {
        throw new Error("TubesCursor export not found.");
      }

      if (!enabled) {
        loading = false;
        return;
      }

      canvas.style.display = "block";
      tubesApp = TubesCursor(canvas, {
        tubes: {
          colors,
          lights: {
            intensity,
            colors: lightColors
          }
        }
      });

      requestAnimationFrame(() => {
        if (enabled) canvas.style.opacity = String(opacity);
      });
    } catch (err) {
      console.warn("3D background could not be loaded; using fallback gradient.", err);
      enabled = false;
      showCanvas(false);
      if (toggleBtn) toggleBtn.classList.add("hidden");
    } finally {
      loading = false;
      updateToggleUI();
    }
  }

  function randomize() {
    if (!enabled || !tubesApp?.tubes) return;
    tubesApp.tubes.setColors?.(randomColors(3));
    tubesApp.tubes.setLightsColors?.(randomColors(4));
  }

  function setEnabled(next) {
    enabled = Boolean(next);
    if (storageKey) {
      try {
        localStorage.setItem(storageKey, enabled ? "on" : "off");
      } catch {
        // Ignore storage errors
      }
    }
    updateToggleUI();
    if (enabled) {
      if (tubesApp) {
        canvas.style.display = "block";
        requestAnimationFrame(() => {
          if (enabled) canvas.style.opacity = String(opacity);
        });
      } else {
        ensureLoaded();
      }
    } else {
      showCanvas(false);
    }
  }

  if (enableClickInteraction) {
    document.addEventListener("click", event => {
      if (!enabled || !tubesApp) return;
      if (ignoreClickSelector && event.target.closest(ignoreClickSelector)) return;
      randomize();
    });
  }

  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => setEnabled(!enabled));
  }

  updateToggleUI();
  if (enabled) {
    ensureLoaded();
  } else {
    showCanvas(false);
  }

  return { randomize, setEnabled, isEnabled: () => enabled };
}
