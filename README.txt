MASTER LINK — CLOUDINARY LOGO STORAGE + PREMIUM BUSINESS PAGES

WHAT IS INCLUDED
- Premium responsive admin dashboard and customer business page.
- Per-business Google Maps link and customer-facing Get Directions button.
- Circular business logo upload with built-in adjuster (drag, zoom, fit/fill/center, background White/Dark/None), preview, replacement and removal.
- Logo uploads go to Cloudinary instead of Firebase Storage (exports crisp 512x512 logo).
- Each logo is limited to 2 MB; supported formats: JPG, PNG and WEBP.
- Logo URL, Cloudinary public ID and logo background are stored in Firebase Firestore.
- Active/Hidden page toggle per business to pause a link without deleting it.
- Interactive 3D neon tubes cursor background (js/tubes-bg.js via threejs-components CDN) with frosted-glass cards, click-to-randomize glow on customer pages, subtle ambient glow with a 3D BG On/Off toggle in admin, WebGL/offline fallback and reduced-motion support.
- Strict URL validation, consistent 2-70 char slug validation, live hyphen-safe slug typing, broken-logo fallback badge and keyboard-friendly admin login.
- Customer page footer: Powered by Nitin Creatives.
- Existing Firebase Authentication and Firestore configuration is retained.

IMPORTANT: ONE-TIME CLOUDINARY SETUP IS REQUIRED
Cloudinary values have been filled in for the account details supplied by the user.

1. Create/sign in to a Cloudinary account: https://cloudinary.com/users/register_free
2. Open the Cloudinary Console and copy your Cloud Name.
3. Go to Settings (gear icon) > Upload > Upload presets.
4. Add an upload preset and set Signing Mode to Unsigned.
5. In that preset, set the allowed formats to jpg, png, webp. If the console offers a maximum file size setting, set it to 2 MB. Save the preset.
6. Copy the preset name.
7. Open js/cloudinary.js and replace:
   YOUR_CLOUD_NAME with your Cloud Name
   YOUR_UNSIGNED_UPLOAD_PRESET with your preset name
8. Save and upload the project files to your GitHub repository.

SECURITY NOTES
- Never add your Cloudinary API Secret to JavaScript, HTML, GitHub, or any public repository.
- The upload preset is intentionally unsigned, so restrict it to image uploads and the formats above. The client also enforces a 2 MB limit; configure the preset limit too if Cloudinary exposes that setting.
- Firebase Storage is no longer used for new logo uploads. Existing Firebase Storage logos already saved in Firestore will continue displaying because the existing logoUrl field is retained.
- Browser-only unsigned uploads cannot securely delete old Cloudinary assets. Removing a logo removes its URL from the business profile; replacing/removing/deleting a business may leave the old image in Cloudinary until you delete it from the Cloudinary Media Library. Secure automatic deletion would require a trusted server-side function and a secret, which must never be exposed in the browser.

DEPLOY
1. Extract the ZIP.
2. Replace/add the matching files in your existing GitHub repository. Keep the js folder and its files.
3. Commit changes and wait for GitHub Pages to publish.
4. Open admin.html, sign in, edit/create a business, upload its logo and save.
5. Paste the Google Maps share link in the Google Maps Location URL field and save.

FIREBASE
- js/firebase.js retains the existing Firebase project configuration.
- Firestore rules remain unchanged; logo URLs are stored in the existing businessPages documents.
- Firebase Storage rules may remain in the Firebase project but are no longer needed for new logo uploads.

PUBLIC LINKS
The root URL without ?b= opens admin.html. Public business URLs use ?b=business-slug.
