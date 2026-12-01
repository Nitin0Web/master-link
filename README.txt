MASTER BUSINESS LINKS WEBSITE
==============================

Included:
- index.html: public master page with Google Review, Instagram and WhatsApp links.
- Review helper: category-specific prompts managed by the admin; customer answers are used to create a draft they can copy and edit.
- admin.html: Firebase email/password admin panel.
- QR generator for the public master URL.
- js/firebase.js: Firebase web configuration placeholder.
- firestore.rules: security rules for this feature.

IMPORTANT: This is a Firebase-connected starter project. It does not contain your private credentials.
Do not put Firebase service-account keys or other server secrets in browser code.

SETUP
1. Open js/firebase.js and replace the YOUR_... values with your Firebase Web App config.
2. In Firebase Console, enable Authentication > Email/Password.
3. Create the admin user in Authentication. Copy that user's UID.
4. In Firestore, create collection "admins", document ID = that UID, with field:
   enabled (boolean) = true
5. Publish the rules in firestore.rules. If your existing project already has Firestore rules,
   merge these match blocks into the existing rules; do not blindly erase rules for other features.
6. Create Firestore collection "businessPages", document ID "main".
   Example fields:
   businessName: "Your Business"
   description: "Welcome to our business"
   googleUrl: "https://g.page/r/YOUR_REVIEW_LINK/review"
   instagramUrl: "https://www.instagram.com/YOUR_PAGE/"
   whatsapp: "919876543210"
   categories: [
     {
       id: "beauty",
       name: "Beauty Parlour",
       tone: "Natural and friendly",
       prompts: [
         "What did you like about the service?",
         "How was the staff's behaviour?",
         "Would you recommend this parlour?"
       ]
     }
   ]
   You can create the document from the Admin panel after setup; an empty document is also fine.
7. Upload the files to your GitHub repository, preserving the js folder.
8. Enable GitHub Pages. Open /admin.html to manage the page. Your public master link is the site root.
9. Enter the deployed public URL in the QR section of the admin panel to generate its QR.

PROJECT NOTE
The review helper creates a draft from the customer's own answers. It does not call an external AI API
or post reviews automatically. The category tone is stored for future AI integration; do not expose an
AI API key in frontend JavaScript. Google reviews should reflect real customer experiences and remain
optional.

If you already have a project file at js/firebase.js, keep your existing config and merge only the
exports/imports needed. This package is a separate starter layout and does not overwrite your existing
QRFlow files.
