// Cloudinary unsigned image upload configuration.
// Verify in Cloudinary Console (Settings > Upload > Upload presets) that
// CLOUDINARY_UPLOAD_PRESET matches the exact unsigned preset Name.
// Never put your Cloudinary API Secret in browser-side code.
export const CLOUDINARY_CLOUD_NAME = "n64pidgf";
export const CLOUDINARY_UPLOAD_PRESET = "LOGO For Cards";

export const ALLOWED_LOGO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_LOGO_SIZE = 2 * 1024 * 1024; // 2 MB

export function cloudinaryReady() {
  return Boolean(
    CLOUDINARY_CLOUD_NAME &&
    CLOUDINARY_UPLOAD_PRESET &&
    CLOUDINARY_CLOUD_NAME !== "YOUR_CLOUD_NAME" &&
    CLOUDINARY_UPLOAD_PRESET !== "YOUR_UNSIGNED_UPLOAD_PRESET"
  );
}

export function validateLogoFile(file) {
  if (!(file instanceof Blob)) {
    return "Please select a valid image file.";
  }
  if (!ALLOWED_LOGO_TYPES.includes(file.type)) {
    return "Only JPG, PNG and WEBP logos are supported.";
  }
  if (file.size > MAX_LOGO_SIZE) {
    return "Logo must be 2 MB or smaller.";
  }
  return "";
}

export async function uploadBusinessLogo(file, filename = "logo.png") {
  if (!cloudinaryReady()) {
    throw new Error("Cloudinary setup incomplete. Add your Cloud Name and Unsigned Upload Preset in js/cloudinary.js.");
  }
  const validationError = validateLogoFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const body = new FormData();
  if (file instanceof File) {
    body.append("file", file);
  } else {
    body.append("file", file, filename);
  }
  body.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  body.append("folder", "master-link/logos");

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUDINARY_CLOUD_NAME)}/image/upload`;
  const response = await fetch(endpoint, { method: "POST", body });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.secure_url) {
    const message = result?.error?.message || `Cloudinary upload failed (${response.status}).`;
    throw new Error(message);
  }
  return {
    url: result.secure_url,
    publicId: result.public_id || ""
  };
}
