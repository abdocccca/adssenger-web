# Adssenger API (for the web client)

Base: https://adssenger-abdo.de.deplexo.com . JSON over HTTP, header `Authorization: Bearer <token>`. CORS is open (any origin). Errors are `{error:"..."}` with a 4xx status.

## Auth
- POST /register `{username, password, gender:'male'|'female', birthdate:'YYYY-MM-DD', phone?}` -> `{token, user, recoveryCode}`. Username 3-20 chars (letters, digits, _ .), password 6+, age 13+.
- POST /login `{username,password}` -> `{token, user}`.
- user = `{id, username, gender, about, avatar_url|null, is_owner, verified}`. There is no display name, only username.
- GET /me -> user plus `birthday_vis, birthdate, phone_hidden, hide_seen, seen_vis, hide_typing, phone, warning`.
- PATCH /me `{about?, avatar_url?, birthdate?, phone?, phone_hidden?, hide_typing?:bool, seen_vis?:'everyone'|'friends'|'nobody'}`.
- POST /me/password `{oldPassword,newPassword}`, POST /block/:userId, DELETE /block/:userId, GET /blocks.
- POST /report `{userId, chatId?, reason?}` -> `{ok:true}`.

## Chats
- POST /chats/dm `{userId}` -> `{chatId}` (creates or returns the existing DM).
- POST /chats/group `{name, memberIds:[ids]}` (at least 1 member) -> `{chatId}`.
- GET /chats -> array of `{id, type:'dm'|'group', title, peer:{id,username,avatar_url,verified}|null, avatar_url, is_channel, ch_verified, official, followers, saved, muted, pinned, ttl_seconds, role, unread, last:{id,from_id,kind,text,deleted,created_at}|null}`.
- GET /chats/:id/info -> chat row plus `members:[{id,username,avatar_url,role}]` and `followers`. In a channel, normal users only get the admins in `members`; the owner/admins get the full list.
- POST /chats/:id/members `{userId}` (admin). DELETE /chats/:id/members/:uid (admin, or yourself to leave). POST /chats/:id/role `{userId, role:'admin'|'mod'|'member'}` (admin).
- PATCH /chats/:id `{name?, avatar_url?}` (admin).
- POST /chats/:id/mute `{muted:bool}`. POST /chats/:id/pin `{pinned:bool}`. POST /chats/:id/ttl `{seconds: 0|3600|86400|604800}` (disappearing messages).
- GET /chats/:id/messages?before=ID&after=ID -> `{messages:[...], receipts:{delivered_upto, read_upto}}`.
- Message: `{id, chat_id, from_id, kind:'text'|'image'|'file'|'voice'|'system', text, media_url|null, media_name|null, deleted, created_at (ms), reply_to|null, forwarded, edited, expires_at, reactions:[{user_id,emoji}]}`.
- GET /chats/:id/search?q= (2+ chars).

## Message actions (HTTP, not WebSocket)
- Edit: PATCH /messages/:id `{text}` (own text messages). Everyone gets WS `{type:'edited', ...}`.
- Delete: DELETE /messages/:id. Own messages: only your last 5 in that chat, deleted for everyone. Group admins/mods can delete others. Everyone gets WS `{type:'deleted', chatId, id}`. There is no "delete for me only" on the server.
- React: POST /messages/:id/react `{emoji}`; empty emoji removes your reaction. WS `{type:'reactions', ...}`.
- Forward: POST /messages/:id/forward `{chatIds:[ids]}`.
- Pin message (groups only): POST /chats/:id/pin-message `{messageId}`; GET /chats/:id/pinned.
- Poll (groups only): POST /chats/:id/polls `{question, options:[2..8 strings]}`; GET /polls/:id; vote: POST /polls/:id/vote `{option: index}` -> `{ok, poll}`. WS `{type:'poll', chatId, poll}`.
- Star: POST /messages/:id/star. GET /starred.
- Upload: POST /upload with the raw file as the body, headers `Content-Type` and `X-Filename` -> returns a `/media/...` path. Use it as `media_url` (prefix with the base URL to display).

## WebSocket
URL: wss://adssenger-abdo.de.deplexo.com/ws?token=<jwt>. Server sends `{type:'ready'}` first.
Client sends (max 40 messages per 10 s):
- `{type:'send', chatId, kind:'text'|'image'|'file'|'voice', text, media_url?, media_name?, reply_to?:messageId, clientId}`. Text up to 4000 chars. Channels: only admins can post. Muted users get `{type:'error', error:'muted', until, clientId}`.
- `{type:'typing', chatId}`.
- `{type:'read', chatId}` marks everything in the chat read and delivered.
Server sends: `message {message}`, `sent {clientId, message}` (ack to the sender), `edited`, `deleted`, `reactions`, `pinned`, `poll`, `typing {chatId, from, name}`, `delivered {chatId, upto, to}`, `read {chatId, upto, by}`, `error`.
`message` is `{id, chat_id, from_id, from_name, kind, text, media_url, media_name, deleted, created_at, reply_to, forwarded, edited, expires_at}`.

## Channels
- GET /channels?q= -> `[{id, name, description, avatar_url, verified, followers, following}]`.
- POST /channels `{name, description}` -> `{chatId}`. POST /channels/:id/follow -> `{ok, chatId, followers}`. DELETE /channels/:id/follow.
- The official channel "Adssenger" is verified, owner-only for posting, and new users follow it automatically.

## Status (24 h)
- GET /statuses -> grouped by user. POST /statuses `{kind:'text'|'image', text, bg:'#RRGGBB', media_url?}` -> `{id}`. POST /statuses/:id/view. POST /statuses/:id/like. GET /statuses/:id/views. DELETE /statuses/:id.

## People
- GET /users/search?q=, GET /users/:id, GET /people, GET /friends, POST /friends/request/:id, POST /friends/accept/:id, DELETE /friends/:id.

## Marketplace (real paths: /market/..., there is no plain /market)
- GET /market/categories -> `['vehicles','property','electronics','home','clothing','hobbies','family','other']`.
- GET /market/listings?cat=&q=&mine=1 (&lat=&lon= optional) -> array of listings. GET /market/listings/:id adds `approx`, `similar:[...]`, `reviews:[{stars,comment,created_at,username}]`.
- Listing: `{id, title, price (integer), category, description, area (text only), image_url, images:[urls], status, created_at, distance_km|null, seller:{id,username,avatar_url,joined,rating,ratings}, mine}`. No exact coordinates are returned.
- POST /market/listings `{title (3+), price, category, description, area, image_url?, images?, lat?, lon?}` (lat/lon are rounded on the server and never returned). POST /market/listings/:id/chat -> `{chatId, peerId, title}` (opens a chat with the seller). POST /market/listings/:id/report. POST /market/listings/:id/sold. DELETE /market/listings/:id. GET /market/inbox.

## App screens, in navigation order
1. Login / Register. 2. Home with bottom tabs: Chats, Status, People, Market (plus Settings). 3. Chat list (pinned first, official channel pinned). 4. Chat screen (bubbles, reply, edit, react, voice, images, stickers as `[[sticker:EMOJI]]`). 5. New chat / New group. 6. Group or channel info (members, role, mute, photo). 7. Status viewer and creator. 8. Channels list. 9. People, friends, nearby. 10. Marketplace list, listing detail, sell form, seller inbox. 11. Settings (account, privacy, chats, appearance, notifications, general), My profile, Owner panel (owner only).

## Exact shapes: polls, friends, owner panel
All calls need `Authorization: Bearer <token>` (JSON bodies, `Content-Type: application/json`). Errors are `{error:"text"}` with 400/403/404.

### Polls (groups only)
- POST /chats/:id/polls `{question (max 200), options:[2..8 strings, max 80 each]}` -> `{ok:true, pollId, messageId}`. A text message `poll:<pollId>` is posted in the chat; render it as a poll card.
- GET /polls/:id -> `{id, chat_id, question, closed, options:[{text, votes}], mine}` (`mine` = index you voted for, or null).
- POST /polls/:id/vote `{option: index (0-based)}` -> `{ok:true, poll:{id, chat_id, question, closed, options:[{text,votes}]}}`. Voting again replaces your vote. 403 if closed or not a member. Members also get a WebSocket event `{type:'poll', chatId, poll}`.

### Friends
- GET /friends -> `{friends:[U], incoming:[U], outgoing:[U]}` where U = `{id, username, about, avatar_url}`.
- POST /friends/request/:userId (no body) -> `{relation}`. relation is one of `none|sent|received|friend`. If they already sent you a request, this accepts it and returns `friend`. 403 `blocked`, 400 `bad user`.
- POST /friends/accept/:userId (no body, :userId = the sender) -> `{relation}` (`friend`).
- DELETE /friends/:userId -> `{relation:'none'}`. Use it to unfriend, decline an incoming request or cancel a sent one.

### Owner panel (only the user whose username is Abdo_Engineering; others get 403 `owner only`)
- GET /admin/stats -> `{users, banned, online, new_24h, chats, groups, channels, messages, messages_24h, statuses, reports, registration_open}`.
- GET /admin/users?q=text -> `[{id, username, gender, phone, about, banned, created_at, last_seen, msgs, online}]` (max 100).
- POST /admin/users/:id/ban `{banned: true|false}` (default true) -> `{ok, banned}`. Cannot ban the owner.
- DELETE /admin/users/:id -> `{ok:true}` (erases the account). Cannot delete the owner.
- POST /admin/users/:id/reset-password `{newPassword (6+)}` -> `{ok:true}`.
- GET /admin/chats, GET /admin/chats/:id/messages, DELETE /admin/chats/:id, DELETE /admin/messages/:id.
- GET /admin/channels -> channel rows. POST /admin/channels/:id/verify `{approve: true|false}` -> `{ok, verified}`.
- GET /admin/verify-requests -> `[{id, username, about, created_at, verify_note, verify_at}]`. POST /admin/verify/:userId `{approve: true|false}` -> `{ok, verified}`.
- GET /admin/reports -> `[{id, reason, created_at, reported, chat_id, status, penalty, reporter_name, reported_name, ai, auto}]`. GET /admin/reports/:id (detail). POST /admin/reports/:id/penalty `{type: none|warning|mute|temp_ban|ban, hours (1..8760, default 24)}` -> penalty applied; POST /admin/reports/:id/undo; POST /admin/reports/:id/ai-review; DELETE /admin/reports/:id -> `{ok:true}`.
- GET /admin/statuses -> `[{id, kind, text, media_url, created_at, username}]`. DELETE /admin/statuses/:id.
- POST /admin/settings `{registration_open: boolean}` -> `{ok:true}`.
- POST /admin/broadcast `{text (max 500)}` -> `{ok, sent_to_online}`.
- POST /admin/update `{version (integer), url (https), notes?}` sets the update notice; public GET /app-update returns it or null.
- GET /admin/audit (last 200 actions), GET /admin/backup-status, POST /admin/backup-now.
The panel never shows or sets the owner's password. The owner account is registered by Abdo himself.

## Archive, Saved messages, uploads, voice, private chats
- Archive (per user, per chat): POST /chats/:id/archive `{archived: true|false}` -> `{ok:true}`. GET /archived -> `[chatId, ...]` (plain list of integers). GET /chats does not include the archived flag, so the web client should call /archived and hide those ids from the main list (show them under an "Archived" filter). Archiving never changes the other members' lists.
- Saved messages (chat with yourself): POST /chats/saved (no body) -> `{chatId}`. It is a normal DM-type chat, use the usual chat/message endpoints with that chatId.
- POST /upload: raw bytes in the body, `Content-Type` = the file's MIME type, optional `X-Filename` header. Max 25 MB. Returns `{url:'/media/<name>', name}`; prefix with the server base URL. Accepted types: image/jpeg, png, webp, gif; video/mp4, video/quicktime, video/webm; audio/mp4, audio/aac, audio/mpeg, audio/ogg, plus audio/webm, audio/x-m4a, audio/wav (these three are added in the next server redeploy; until then browser recordings in webm are rejected with 400, so use audio/mp4 or audio/ogg where the browser supports it); application/pdf, text/plain, zip, doc/docx/xls/xlsx/ppt/pptx, application/octet-stream. Other types give 400 `unsupported or empty file`. Files under /media/ are served with HTTP Range support (static file server), so <audio> and <video> can seek.
- Voice message: POST the message with `kind:'voice'`, `media_url` from /upload, `media_name:'voice.m4a'` (any name). There is NO duration field on the server; the app reads the duration from the audio file when it plays it. The web client should do the same (audio element duration). Playback speed is a client-side feature only (the app offers 1x, 1.5x, 2x; on web use audio.playbackRate).
- Private (locked) chats: client-only. The password hash and the list of private chat ids are stored on the device (the web client should use localStorage and hash with a salt). The only server call is POST /me/private-chats `{ids:[chatId,...]}` which tells the server to send a generic "رسالة جديدة" push for those chats (no sender name, no text). Private chats are hidden from the list until the user types the private password in the chat search box. Web push is not used yet, so nothing else is needed on web.
- App lock: client-only (PIN, optional fingerprint on the phone). Not applicable on web.

## Recovery codes, password reset (added in app build 39)
- POST /register now returns `{..., codes: [8 strings of 10 digits], recoveryCode}`; `recoveryCode` equals `codes[0]`. Phone is optional. The codes are shown once; the client must tell the user to save them.
- POST /reset-password `{username, code, newPassword, phone?}` (`recoveryCode` is accepted as an alias of `code`). If the account has a phone, `phone` must match (last 9 digits compared). Success: `{ok:true, codes:[new 8 codes]}` and all old sessions are logged out. Errors: 400 `{code:'invalid'}`, 400 `weak_password`, 429 `locked` with `retry_after_s` (15 min lock after 5 failed tries).
- GET /me/recovery (auth) -> `{codes_left, has_phone}`. GET /me also carries `recovery_codes_left`.
- POST /me/recovery/regenerate `{password}` (auth) -> `{codes:[...]}`; wrong password gives 401 `{code:'wrong_password'}`. Old codes stop working.
- Web: show a "Forgot password" link on login, and a once-a-day prompt when `recovery_codes_left` is 0.

## Videos
- Video uploads (POST /upload) are streamed. Cap 50 MB per file, 150 MB total per user. The server deletes each video 7 hours after upload and does not back videos up. After that the media URL returns 404: show an "expired" tile, not an error. Other file types keep the 25 MB cap.

## Message and chat additions
- POST /messages/:id/hide-mine (auth): delete for me only. The message stays for everyone else.
- POST /chats/:id/mute `{muted: boolean, hours?: number}`: with `hours` (1 to 8760) the mute ends automatically; without it the mute is permanent.
- POST /chats/:id/schedule `{text, at}`: `at` is epoch milliseconds, 10 seconds to 30 days ahead, max 20 pending. Returns `{id, send_at}`. GET /scheduled -> `[{id, chat_id, text, send_at, chat_name}]`. DELETE /scheduled/:id.
- Edit: PATCH /messages/:id (already existed).

## Android app download
- Stable link, always the newest build: https://github.com/abdocccca/adssenger-web/releases/latest/download/adssenger.apk

## GIF search (KLIPY proxy; the API key stays on the server)
- GET /gifs/trending?pos=1 and GET /gifs/search?q=cat&pos=1 (auth). Response `{items:[{id, title, url, preview, w, h}], next: '2' | null, attribution:'Powered by KLIPY'}`. Use `preview` in the grid and `url` to send. Show "Powered by KLIPY" and that the app is independent of KLIPY. Do not cache or store the GIFs (KLIPY terms).
- Errors: 503 `{code:'gif_disabled'}`, 429 `{code:'rate_limited'}` (20 per minute per user) or `{code:'gif_quota'}` (shared hourly budget used up, try later), 502 `{code:'gif_unavailable'}`.
- To send: over WebSocket `{type:'send', chatId, kind:'gif', media_url:'<url from items>'}`. Only https://*.klipy.com or *.klipy.co URLs are accepted. The server stores it as a normal image message (`kind:'image'`, `media_name:'gif'`, absolute https `media_url`), so render it like an image and do not prefix the base URL.

## Update notice and releases
- GET /app-update (public) -> `null` or `{version, url, notes}`. The server fills it by itself: every 10 minutes it reads the release notes of the `latest-apk` release in this repo. If the first lines contain `versionCode: N` and the adssenger.apk asset is uploaded, it sets the notice (url is the stable APK link) and posts once to the official channel as the owner. The web client can compare `version` with the app build it knows.

## Feedback, help assistant, owner actions
- POST /feedback (auth) `{text (3..1000), kind: 'complaint'|'unban_request'|'verify_request'|'question'}` -> `{ok, id}`. 5 per hour per user (429 `{code:'rate_limited'}`). POST /feedback/anon `{text (3..600), username?}` -> `{ok, id}` (3 per hour per IP) for people who cannot log in.
- POST /help/chat (token optional) `{messages:[{role:'user'|'assistant', content}]}` (last 6 used, 500 chars each, last must be 'user') -> `{reply, ai:true, proposal?, submit_kind?}`. `submit_kind` means the user wants to file that kind of request: show a "send" button that calls /feedback (or /feedback/anon when logged out). `proposal` `{action, username, reason}` is only returned for the real owner session; never run it without the owner tapping confirm. Limits: 10 per minute; 40 per day logged out, 120 per day logged in. Errors 429 `{code:'rate_limited'|'daily_limit'}`, 503 `{code:'ai_unavailable'}`. Always label this as an AI assistant, not the developer.
- Owner only: GET /admin/feedback -> `[{id, username, kind, text, status:'new'|'handled', note, created_at, handled_at}]`; POST /admin/feedback/:id/handled `{note?, handled?:false}`; POST /admin/assistant/action `{action:'ban'|'unban'|'verify'|'unverify', username, reason?}` -> `{ok, action, username}` (audited; cannot target the owner; no delete).
- Owner change requests (طلبات التعديل): GET /admin/change-requests -> `[{id, text, status:'new'|'done', note, created_at, done_at}]`; POST /admin/change-requests `{text (3..2000)}` -> `{ok, id}`; POST /admin/change-requests/:id/done `{note?}`; POST /admin/change-requests/:id/reopen.
- Mirrors for the agents (private repo abdocccca/adssenger-backup): feedback.json and change-requests.json, same rows, newest first.

## Shared media of a chat (gallery) and profile QR
- GET /chats/:id/media?kind=image|file&before=<messageId> (auth, member only; 403 otherwise) -> `{items:[{id, kind, media_url, media_name, from_id, sender, created_at}], next: <messageId>|null}`. Newest first, 60 per page; pass `before=next` for the next page. Skips deleted messages, messages the user hid for themselves, and messages before the user cleared the chat. `media_url` is relative (`/media/...`) or absolute (GIFs): resolve like other media URLs. kind defaults to image.
- Profile QR format: `adssenger:user:<username>` (group invite codes keep `adssenger:join:<code>`). To open a chat from a scanned code: GET /users/search?q=<username>, pick the exact username match, POST /chats/dm `{userId}`. Search never returns the user themself, so compare with your own username first.
