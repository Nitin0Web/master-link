MASTER LINK PREMIUM UPDATE

Included updates:
- Premium responsive customer page and admin dashboard styling.
- Business logo upload, preview, replacement and removal (existing Firebase Storage integration retained).
- Google Maps URL field per business; customer page displays a Get Directions button.
- Customer page footer: Powered by Nitin Creatives.

DEPLOY
1. Extract this ZIP.
2. Upload/replace the matching files in your existing GitHub repository, preserving the js folder.
3. Commit the changes and wait for GitHub Pages to publish.
4. Open admin.html, sign in, edit each business and paste its Google Maps share link in the new field.
5. Save the profile. The public business page will show Get Directions when a valid Maps URL is saved.

FIREBASE
- Existing js/firebase.js project configuration is retained.
- Existing firestore.rules and storage.rules are retained; no rule changes are needed for mapUrl because the business profile document is already admin-writeable.
- Logo upload still uses Firebase Storage and the current 2 MB image limit.

The root URL without ?b= opens admin.html. Public URLs use ?b=business-slug.
