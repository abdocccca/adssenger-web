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
