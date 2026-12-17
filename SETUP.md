# Getting "Where's God at Work?" online

About 20 to 30 minutes, all in your web browser, no coding. Use a computer for steps 1 to 2 (uploading a folder is hard on a phone). Everything here is free.

You'll need: your GitHub login, your Cloudflare login, and the unzipped `church-pin-map` folder.

---

## Step 1. Put the files on GitHub

1. Unzip `church-pin-map.zip` on your computer. You'll get a folder named `church-pin-map`.
2. Go to **github.com**, click **+** (top right), then **New repository**.
3. Name it `wheres-god-at-work`. Choose **Private** (or Public, either works). Leave everything else unchecked. Click **Create repository**.
4. On the next page, click the link **uploading an existing file**.
5. Open the `church-pin-map` folder, select **everything inside it** (the `public` and `functions` folders and all the files), and drag it onto the GitHub page.
   - Drag the *contents*, not the `church-pin-map` folder itself. `README.md` should end up at the top level of the repo.
   - Hidden files like `.gitignore` may not get selected. That's fine.
6. Wait for the uploads to finish, then click **Commit changes**.
7. Check: the repo page should show `public`, `functions`, `README.md`, `SETUP.md`, `schema.sql`.

## Step 2. Create the database on Cloudflare

1. Go to **dash.cloudflare.com** and sign in.
2. In the left menu, open **Storage & databases**, then **D1 SQL database**.
3. Click **Create Database**. Name it `wheres-god-at-work` and click **Create**.
4. Open the new database and click the **Console** tab.
5. Open `schema.sql` from the folder (any text editor, or view it on GitHub), copy **all** of it, paste it into the console box, and click **Execute**.
6. Check: a table named `pins` now shows under **Tables**.

## Step 3. Create the website (Cloudflare Pages)

1. In the left menu, open **Workers & Pages** and click **Create application**.
2. Find the option for **Pages** (it may say **Get started** or **Continue to Pages** near the bottom). Then choose **Import an existing Git repository**.
3. Choose **GitHub** and sign in to connect it. When GitHub asks which repositories to allow, pick `wheres-god-at-work`.
4. Select the `wheres-god-at-work` repo and click **Begin setup**.
5. Fill in:
   - **Project name:** `wheres-god-at-work` (this becomes your link, e.g. `wheres-god-at-work.pages.dev`; pick another name if it's taken)
   - **Production branch:** `main`
   - **Framework preset:** None
   - **Build command:** leave empty
   - **Build output directory:** `public`
6. Click **Save and Deploy**. Wait for it to finish, then click **Continue to project**.

The page will open now, but pins won't save yet. Steps 4 and 5 fix that.

## Step 4. Connect the database to the website

1. In your Pages project, go to **Settings**, then **Bindings**.
2. Click **Add**, choose **D1 database**.
3. **Variable name:** `DB` (capital letters, exactly). **D1 database:** `wheres-god-at-work`.
4. Click **Save**.

## Step 5. Set the admin password

1. Still in **Settings**, go to **Variables and Secrets** and click **Add**.
2. **Type:** Secret. **Variable name:** `ADMIN_PASSWORD`. **Value:** the password you want for the admin page.
3. Click **Save**.

## Step 6. Redeploy so the settings take effect

1. Go to the **Deployments** tab.
2. On the most recent deployment, click the **⋯** menu and choose **Retry deployment**.
3. Wait until it says **Success**.

## Step 7. Try it

1. Open `https://wheres-god-at-work.pages.dev` (or your project's link, shown at the top of the project) on your phone.
2. Tap **Add a pin**, choose a spot, pick a category, tap **Drop pin**. The pin should stay after you refresh.
3. Open the same link with `/admin` on the end, e.g. `https://wheres-god-at-work.pages.dev/admin`. Sign in with your password and remove your test pin.

## Step 8. Link it from your church website

- Easiest: add a button or menu link on your church site pointing to your `.pages.dev` link.
- Optional nicer link, like `map.yourchurch.org`: in the Pages project, open **Custom domains**, click **Set up a custom domain**, and follow the prompts. If your church's domain is already on Cloudflare this is automatic. If not, Cloudflare will show one DNS record (a CNAME) to add wherever your domain is managed.

---

## Making changes later

Edit a file on GitHub (click the file, then the pencil icon, then **Commit changes**). Cloudflare redeploys automatically within a minute.

- Change the emojis or category names: `public/categories.js` (keep the `key` values the same, or update `functions/_categories.js` to match).
- Change the gold accent color: `--accent` near the top of `public/style.css`.
- Change where the map starts: `home` near the top of `public/app.js`.

## If something goes wrong

- **"Something went wrong" when dropping a pin:** check Step 4 (the variable name must be exactly `DB`), then redo Step 6.
- **Admin page says "Admin password is not set up yet":** check Step 5, then redo Step 6.
- **"Wrong password":** passwords are case sensitive. You can change it in Variables and Secrets, then redo Step 6.
- **Map is blank or "pins" count stays 0 after adding:** make sure Step 2 item 5 ran (the `pins` table exists).
