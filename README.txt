MULTI-BUSINESS MASTER LINKS

One admin panel can manage many businesses. Each business gets a separate master URL:
https://YOUR_USERNAME.github.io/YOUR_REPO/?b=maharani-beauty-parlour
https://YOUR_USERNAME.github.io/YOUR_REPO/?b=pihu-sharee-showroom

DEPLOY UPDATE
1. Replace index.html, admin.html and the complete js folder in your existing GitHub repo with these files.
2. Publish firestore.rules in Firebase Console > Firestore > Rules. Merge with any unrelated existing rules if needed.
3. Keep your existing Firebase Authentication user and admins/{UID} document with enabled=true.
4. Commit and push changes to GitHub Pages.
5. Open /admin.html, sign in, create a business and save it.
6. Add business-specific categories/prompts and save them.
7. Copy the unique master link shown in the admin panel. Use Clear / Create another for each additional business.

Firestore path: businessPages/{slug}. Each business has its own links, description and prompts.

Review helper drafts text from customer-provided answers; it does not call an external AI API or post reviews. Customer reviews should be genuine and optional. Do not put secret AI API keys in browser JavaScript.
