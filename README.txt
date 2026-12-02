MASTER LINK LOGO UPDATE

Replace the existing repository files with the matching files in this ZIP.
Keep the js folder and its three files in the same structure.

Firebase:
- js/firebase.js includes the project's previously supplied web app config and exports Storage.
- Publish firestore.rules in Firestore > Rules.
- Publish storage.rules in Storage > Rules.

Logo upload:
- Select an image up to 2 MB and click Save Business Profile.
- Each business logo is saved in businessLogos/{slug}/.
- To remove a logo, click Remove Logo and then Save Business Profile.
- Deleting a business removes its logo file and Firestore profile.

The main URL without ?b= opens admin.html.
A public URL with ?b=business-slug opens the customer page.
Social brand icons load from Simple Icons CDN and need internet access.
