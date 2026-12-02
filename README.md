# Social Card Posting API (NestJS)

A NestJS REST API for publishing images (via URL) and text to **LinkedIn**, **Instagram**, and **Facebook**, as well as setting **Instagram Stories**, **Facebook Page Stories**, and **WhatsApp Status / WhatsApp Number image broadcasts**, secured with **AES-256-GCM encrypted `uid` & `pwd` authentication**.

## Features

- **Encrypted `uid` & `pwd` Authentication**:
  - AES-256-GCM encrypted credential payload (`{ uid, pwd, ts }`) with replay-attack timestamp validation.
  - Password verification using `scrypt` (`AUTH_PWD_HASH`) and timing-safe comparisons.
  - Supports **two auth flows**:
    1. **Direct Encrypted Header**: Send `X-Encrypted-Auth: <iv>.<authTag>.<ciphertext>` on every request.
    2. **Encrypted Login -> Bearer JWT**: Send `{ "encryptedCredentials": "..." }` to `POST /api/v1/auth/login` and use the returned `Authorization: Bearer <jwt>`.
- **Feed Posting (`POST /api/v1/social/posts`)**:
  - **LinkedIn**: Downloads image from URL, uploads via LinkedIn Images REST API, and publishes via LinkedIn Posts API.
  - **Instagram**: Creates media container with `image_url` + `caption` and publishes via Meta Graph API.
  - **Facebook**: Publishes photo with `url` + `message` to Facebook Page via Meta Graph API.
- **Story / Status Publishing (`POST /api/v1/social/status`)**:
  - **Instagram Story**: Publishes `media_type=STORIES` via Meta Graph API.
  - **Facebook Page Story**: Uploads unpublished photo and publishes via `/{page-id}/photo_stories`.
  - **WhatsApp**:
    - `whatsappMode: "status"`: Publishes WhatsApp Status via a configurable WhatsApp Status Gateway (e.g., Whapi.cloud, Evolution API, or custom webhook), since Meta's official WhatsApp Cloud API does not expose a public Status/Stories endpoint.
    - `whatsappMode: "message"`: Sends image (URL) + caption directly to a target `whatsappNumber` using the official Meta WhatsApp Business Cloud API.
- **All-in-One Endpoint (`POST /api/v1/social/publish-all`)**: Publish feed posts and statuses/stories in a single JSON request.
- **Dry-Run Mode**: Set `DRY_RUN=true` in `.env` (or pass `"dryRun": true` per request) to test the full flow without live platform tokens.
- **Swagger UI**: Interactive API documentation at `/api/docs`.

## Quick Start

### 1. Install & Configure

```bash
npm install
cp .env.example .env
```

Generate a 32-byte encryption key and an `scrypt` password hash for `.env`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
npm run auth:hash-pwd -- SuperSecretPassword123!
```

### 2. Run the Server

```bash
npm run start:dev
```

- API Base URL: `http://localhost:3000/api/v1`
- Swagger Docs: `http://localhost:3000/api/docs`
- Health Check: `GET http://localhost:3000/api/v1/health`

### 3. Generate Encrypted `uid` / `pwd` Token

```bash
npm run auth:encrypt -- admin SuperSecretPassword123!
```

## Example JSON Requests

### Option A: Login with Encrypted `uid` & `pwd` to get a Bearer JWT

```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "encryptedCredentials": "<TOKEN_FROM_auth:encrypt>"
  }'
```

### Post Image (URL) & Text to LinkedIn, Instagram, Facebook

```bash
curl -X POST http://localhost:3000/api/v1/social/posts \
  -H "Content-Type: application/json" \
  -H "X-Encrypted-Auth: <TOKEN_FROM_auth:encrypt>" \
  -d '{
    "text": "Excited to share our latest update!",
    "imageUrl": "https://images.unsplash.com/photo-1506744038136-46273834b3fb",
    "platforms": ["linkedin", "instagram", "facebook"]
  }'
```

### Set Instagram Story, Facebook Story, and WhatsApp Status

```bash
curl -X POST http://localhost:3000/api/v1/social/status \
  -H "Content-Type: application/json" \
  -H "X-Encrypted-Auth: <TOKEN_FROM_auth:encrypt>" \
  -d '{
    "imageUrl": "https://images.unsplash.com/photo-1506744038136-46273834b3fb",
    "text": "New status update!",
    "platforms": ["instagram", "facebook", "whatsapp"],
    "whatsappNumber": "+15551234567",
    "whatsappMode": "status"
  }'
```

### Publish Everything in One Request

```bash
curl -X POST http://localhost:3000/api/v1/social/publish-all \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <JWT_FROM_LOGIN>" \
  -d '{
    "text": "Big announcement today!",
    "imageUrl": "https://images.unsplash.com/photo-1506744038136-46273834b3fb",
    "whatsappNumber": "+15551234567",
    "whatsappMode": "status"
  }'
```

## Running Tests

```bash
npm run build
npm test
npm run test:e2e
```
