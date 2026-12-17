# 🚀 OAuth Quick Reference Card

## ✅ Current Status

### Google OAuth
- ✅ **Client ID:** Configured
- ✅ **Client Secret:** Configured
- ✅ **Callback URL:** `http://localhost:3000/api/auth/google/callback`

### GitHub OAuth
- ⚠️ **Client ID:** Needs setup
- ⚠️ **Client Secret:** Needs setup
- ✅ **Callback URL:** `http://localhost:3000/api/auth/github/callback`

---

## 🔵 Google OAuth - Already Configured! ✅

Your Google OAuth is ready to use. Just make sure:

1. ✅ Credentials are in `.env` file
2. ⚠️ Install packages: `npm install passport-google-oauth20 @types/passport-google-oauth20`
3. ⚠️ Verify callback URL in Google Console matches: `http://localhost:3000/api/auth/google/callback`

---

## 🐙 GitHub OAuth - Quick Setup (5 minutes)

### Step 1: Create GitHub OAuth App
1. Go to: https://github.com/settings/developers
2. Click "OAuth Apps" → "New OAuth App"
3. Fill in:
   - **Name:** `Chat Application`
   - **Homepage URL:** `http://localhost:5173`
   - **Callback URL:** `http://localhost:3000/api/auth/github/callback` ⚠️ **Must match exactly!**
4. Click "Register application"

### Step 2: Get Credentials
1. **Client ID:** Copy from the app page
2. **Client Secret:** Click "Generate a new client secret" → Copy immediately

### Step 3: Update `.env`
```env
GITHUB_CLIENT_ID=paste_your_client_id_here
GITHUB_CLIENT_SECRET=paste_your_client_secret_here
```

### Step 4: Install Package
```bash
cd server
npm install passport-github2 @types/passport-github2
```

### Step 5: Restart Server
```bash
npm run start:dev
```

---

## 🧪 Test OAuth

### Test Google (Ready Now!)
1. Start server: `cd server && npm run start:dev`
2. Start client: `cd client && npm run dev`
3. Go to: http://localhost:5173/login
4. Click "Google" button
5. Sign in and authorize
6. Should redirect back to app ✅

### Test GitHub (After Setup)
1. Same steps as above
2. Click "GitHub" button instead
3. Authorize on GitHub
4. Should redirect back to app ✅

---

## 🔧 Installation Command (Run This!)

```bash
cd server
npm install passport-google-oauth20 passport-github2 @types/passport-google-oauth20 @types/passport-github2
```

---

## 📋 Checklist

### Google OAuth
- [x] Client ID in `.env`
- [x] Client Secret in `.env`
- [x] Callback URL configured
- [ ] Packages installed
- [ ] Tested login flow

### GitHub OAuth
- [ ] OAuth app created
- [ ] Client ID in `.env`
- [ ] Client Secret in `.env`
- [ ] Callback URL matches
- [ ] Packages installed
- [ ] Tested login flow

---

## 🐛 Quick Troubleshooting

**"redirect_uri_mismatch"**
→ Check callback URL matches exactly (no trailing slash, correct protocol)

**"Invalid client"**
→ Verify credentials in `.env` (no extra spaces/quotes)

**"Cannot GET /api/auth/google"**
→ Install packages and restart server

**Callback not working**
→ Check server is running on port 3000
→ Check CORS configuration

---

## 📚 Full Guide

See `OAUTH_SETUP_GUIDE.md` for detailed step-by-step instructions.
