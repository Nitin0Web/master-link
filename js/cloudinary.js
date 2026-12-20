// Cloudinary unsigned image upload configuration.
// Replace these two values with your Cloudinary cloud name and unsigned upload preset.
// Never put your Cloudinary API Secret in browser-side code.
export const CLOUDINARY_CLOUD_NAME = "n64pidgf";
export const CLOUDINARY_UPLOAD_PRESET = "LOGO For Cards";

export function cloudinaryReady() {
  return Boolean(
    CLOUDINARY_CLOUD_NAME &&
    CLOUDINARY_UPLOAD_PRESET &&
    CLOUDINARY_CLOUD_NAME !== "YOUR_CLOUD_NAME" &&
    CLOUDINARY_UPLOAD_PRESET !== "YOUR_UNSIGNED_UPLOAD_PRESET"
  );
}

export async function uploadBusinessLogo(file) {
  if (!cloudinaryReady()) {
    throw new Error("Cloudinary setup incomplete. Add your Cloud Name and Unsigned Upload Preset in js/cloudinary.js.");
  }
  if (!(file instanceof File) || !file.type.startsWith("image/")) {
    throw new Error("Please select a valid image file.");
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error("Logo must be 2 MB or smaller.");
  }
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(file.type)) {
    throw new Error("Only JPG, PNG and WEBP logos are supported.");
  }

  const body = new FormData();
  body.append("file", file);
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
