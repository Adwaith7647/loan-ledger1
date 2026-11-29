# Turn on login and sync (about 10 minutes, free)

1. Go to https://console.firebase.google.com and click **Create a project** (any name, e.g. loan-ledger). You can turn Google Analytics off.
2. In the project, click the **</>** (Web) icon to add a web app. Give it a name and click **Register app**. Copy the `firebaseConfig` values (apiKey, authDomain, projectId, appId).
3. Open `firebase-config.js` and replace the four PASTE_... values with yours. Keep the quotes.
4. **Build > Authentication > Get started > Email/Password > Enable > Save.**
5. **Authentication > Settings > Authorized domains > Add domain:** `YOUR-USERNAME.github.io` (without https:// or any path).
6. **Build > Firestore Database > Create database.** Choose a region near you (for example asia-south1 Mumbai) and **Production mode**.
7. In Firestore open the **Rules** tab, replace everything with the rules below, and click **Publish**:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

8. Upload all the files in this folder to your GitHub repo (they replace the old ones) and wait a minute for GitHub Pages to update.
9. Open your site, tap **Create account**, and use the same email and password on any device.

Optional: after you create your account, go to Authentication > Settings > User actions and turn off **Enable create (sign-up)** so nobody else can register on your site.
