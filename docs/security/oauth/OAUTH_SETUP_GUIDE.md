# 🔐 OAuth Setup Guide
## Google & GitHub OAuth Configuration

This guide will walk you through setting up OAuth authentication for both Google and GitHub in your chat application.

---

## 📋 Prerequisites

- A Google account
- A GitHub account
- Access to your application's backend server
- The application running locally (for callback URLs)

---

## 🔵 Google OAuth Setup

### Step 1: Create a Google Cloud Project

1. **Go to Google Cloud Console**
   - Visit: https://console.cloud.google.com/
   - Sign in with your Google account

2. **Create a New Project**
   - Click the project dropdown at the top
   - Click "New Project"
   - Enter project name: `Chat App OAuth` (or any name you prefer)
   - Click "Create"
   - Wait for the project to be created (may take a few seconds)

### Step 2: Configure OAuth Consent Screen

1. **Navigate to OAuth Consent Screen**
   - In the left sidebar, go to "APIs & Services" > "OAuth consent screen"
   - Select "External" (unless you have a Google Workspace account)
   - Click "Create"

2. **Fill in App Information**
   - **App name:** `Chat Application` (or your app name)
   - **User support email:** Your email address
   - **App logo:** (Optional) Upload a logo if you have one
   - **App domain:** (Optional) Leave blank for development
   - **Developer contact information:** Your email address
   - Click "Save and Continue"

3. **Configure Scopes**
   - Click "Add or Remove Scopes"
   - Select the following scopes:
     - `.../auth/userinfo.email`
     - `.../auth/userinfo.profile`
   - Click "Update"
   - Click "Save and Continue"

4. **Add Test Users** (Optional for development)
   - Add your email address as a test user
   - Click "Save and Continue"

5. **Review and Submit**
   - Review your settings
   - Click "Back to Dashboard"

### Step 3: Create OAuth 2.0 Credentials

1. **Navigate to Credentials**
   - In the left sidebar, go to "APIs & Services" > "Credentials"
   - Click "+ CREATE CREDENTIALS" at the top
   - Select "OAuth client ID"

2. **Configure OAuth Client**
   - **Application type:** Web application
   - **Name:** `Chat App Web Client` (or any name)
   - **Authorized JavaScript origins:**
     - Add: `http://localhost:3000`
     - Add: `http://localhost:5173` (if different frontend port)
   - **Authorized redirect URIs:**
     - Add: `http://localhost:3000/api/auth/google/callback`
     - ⚠️ **Important:** This must match exactly what's in your code
   - Click "Create"

3. **Copy Your Credentials**
   - A popup will appear with your credentials
   - **Client ID:** Copy this (looks like: `123456789-abcdefghijklmnop.apps.googleusercontent.com`)
   - **Client Secret:** Copy this (looks like: `GOCSPX-abcdefghijklmnopqrstuvwxyz`)
   - ⚠️ **Save these securely!** You won't be able to see the secret again

### Step 4: Enable Required APIs

1. **Enable Google+ API** (if not already enabled)
   - Go to "APIs & Services" > "Library"
   - Search for "Google+ API"
   - Click on it and press "Enable"

---

## 🐙 GitHub OAuth Setup

### Step 1: Create a GitHub OAuth App

1. **Go to GitHub Developer Settings**
   - Visit: https://github.com/settings/developers
   - Sign in to your GitHub account

2. **Create New OAuth App**
   - Click "OAuth Apps" in the left sidebar
   - Click "New OAuth App" button

3. **Fill in Application Details**
   - **Application name:** `Chat Application` (or your app name)
   - **Homepage URL:** `http://localhost:5173` (your frontend URL)
   - **Application description:** (Optional) `Real-time chat application`
   - **Authorization callback URL:** 
     - ⚠️ **Critical:** `http://localhost:3000/api/auth/github/callback`
     - This must match exactly what's in your backend code
   - Click "Register application"

### Step 2: Get Your Credentials

1. **View Your OAuth App**
   - After creating, you'll see your app details
   - **Client ID:** Copy this (looks like: `Iv1.8a61f9b3a7b8c9d0`)
   - **Client secrets:** Click "Generate a new client secret"
   - **New client secret:** Copy this immediately (looks like: `a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6`)
   - ⚠️ **Important:** You can only see the secret once! Save it immediately.

---

## 🔧 Configure Your Application

### Step 1: Update Environment Variables

1. **Open your `.env` file** in the `server` directory:
   ```bash
   cd server
   # Edit .env file
   ```

2. **Add the OAuth credentials:**
   ```env
   # Google OAuth Configuration
   GOOGLE_CLIENT_ID=your_google_client_id_here
   GOOGLE_CLIENT_SECRET=your_google_client_secret_here
   GOOGLE_CALLBACK_URL=http://localhost:3000/api/auth/google/callback

   # GitHub OAuth Configuration
   GITHUB_CLIENT_ID=your_github_client_id_here
   GITHUB_CLIENT_SECRET=your_github_client_secret_here
   GITHUB_CALLBACK_URL=http://localhost:3000/api/auth/github/callback
   ```

3. **Replace the placeholder values:**
   - Replace `your_google_client_id_here` with your actual Google Client ID
   - Replace `your_google_client_secret_here` with your actual Google Client Secret
   - Replace `your_github_client_id_here` with your actual GitHub Client ID
   - Replace `your_github_client_secret_here` with your actual GitHub Client Secret

### Step 2: Install Required Packages

Run this command in your `server` directory:

```bash
cd server
npm install passport-google-oauth20 passport-github2 @types/passport-google-oauth20 @types/passport-github2
```

### Step 3: Restart Your Server

After updating the `.env` file, restart your NestJS server:

```bash
npm run start:dev
```

---

## ✅ Testing OAuth

### Test Google OAuth

1. **Start your application:**
   ```bash
   # Terminal 1 - Backend
   cd server
   npm run start:dev

   # Terminal 2 - Frontend
   cd client
   npm run dev
   ```

2. **Navigate to login page:**
   - Go to: `http://localhost:5173/login`

3. **Click "Google" button:**
   - You should be redirected to Google's login page
   - Sign in with your Google account
   - Grant permissions
   - You should be redirected back to your app

### Test GitHub OAuth

1. **On the login page, click "GitHub" button:**
   - You should be redirected to GitHub's authorization page
   - Click "Authorize" (if first time)
   - You should be redirected back to your app

---

## 🐛 Troubleshooting

### Common Issues

#### 1. "redirect_uri_mismatch" Error (Google)

**Problem:** The redirect URI doesn't match what's configured in Google Cloud Console.

**Solution:**
- Check that your callback URL in `.env` matches exactly:
  - `.env`: `http://localhost:3000/api/auth/google/callback`
  - Google Console: `http://localhost:3000/api/auth/google/callback`
- Make sure there are no trailing slashes
- Check that the protocol matches (`http://` vs `https://`)

#### 2. "Invalid client" Error (GitHub)

**Problem:** Client ID or Secret is incorrect.

**Solution:**
- Double-check your `.env` file
- Make sure there are no extra spaces or quotes
- Regenerate the client secret if needed

#### 3. "Access blocked" Error (Google)

**Problem:** OAuth consent screen is not configured or app is in testing mode.

**Solution:**
- Go to OAuth consent screen in Google Cloud Console
- Make sure you've completed all steps
- Add your email as a test user if app is in testing mode
- For production, you'll need to submit for verification

#### 4. Callback URL Not Working

**Problem:** The callback route isn't being hit.

**Solution:**
- Check that your server is running on port 3000
- Verify the route exists: `/api/auth/google/callback` or `/api/auth/github/callback`
- Check server logs for errors
- Make sure CORS is configured correctly

#### 5. "Cannot GET /api/auth/google" Error

**Problem:** The OAuth routes aren't registered.

**Solution:**
- Make sure you've installed the OAuth packages
- Check that `GoogleStrategy` and `GitHubStrategy` are imported in `auth.module.ts`
- Restart your server after installing packages

---

## 🔒 Security Best Practices

### For Development:
- ✅ Use `http://localhost` for callbacks
- ✅ Keep credentials in `.env` file (never commit to git)
- ✅ Use test users in Google OAuth consent screen

### For Production:
- ⚠️ **Change callback URLs to your production domain:**
  ```env
  GOOGLE_CALLBACK_URL=https://yourdomain.com/api/auth/google/callback
  GITHUB_CALLBACK_URL=https://yourdomain.com/api/auth/github/callback
  ```

- ⚠️ **Update authorized redirect URIs in Google Console:**
  - Add: `https://yourdomain.com/api/auth/google/callback`

- ⚠️ **Update GitHub OAuth App:**
  - Change Authorization callback URL to: `https://yourdomain.com/api/auth/github/callback`

- ⚠️ **Submit Google OAuth App for verification** (if making it public)
- ⚠️ **Use environment variables** (not hardcoded values)
- ⚠️ **Rotate secrets regularly**
- ⚠️ **Use HTTPS** in production

---

## 📝 Quick Reference

### Google OAuth URLs:
- **Console:** https://console.cloud.google.com/
- **OAuth Consent Screen:** APIs & Services > OAuth consent screen
- **Credentials:** APIs & Services > Credentials

### GitHub OAuth URLs:
- **Developer Settings:** https://github.com/settings/developers
- **OAuth Apps:** https://github.com/settings/developers

### Your Application URLs:
- **Backend:** http://localhost:3000
- **Frontend:** http://localhost:5173
- **Google Callback:** http://localhost:3000/api/auth/google/callback
- **GitHub Callback:** http://localhost:3000/api/auth/github/callback

---

## ✅ Checklist

Before testing, make sure:

- [ ] Google Cloud project created
- [ ] OAuth consent screen configured
- [ ] Google OAuth client created
- [ ] Google Client ID and Secret copied
- [ ] GitHub OAuth app created
- [ ] GitHub Client ID and Secret copied
- [ ] `.env` file updated with all credentials
- [ ] OAuth packages installed (`npm install`)
- [ ] Server restarted after `.env` changes
- [ ] Callback URLs match exactly in both places
- [ ] Frontend and backend are running

---

## 🎉 Success!

Once everything is configured correctly, you should be able to:

1. Click "Google" or "GitHub" on the login page
2. Be redirected to the OAuth provider
3. Authorize the application
4. Be redirected back to your app
5. Be automatically logged in

If you encounter any issues not covered here, check:
- Server logs for error messages
- Browser console for frontend errors
- Network tab for failed requests

---

**Need Help?** Check the implementation files:
- `server/src/auth/strategies/google.strategy.ts`
- `server/src/auth/strategies/github.strategy.ts`
- `server/src/auth/auth.controller.ts`
- `client/src/pages/auth/Login.tsx`
