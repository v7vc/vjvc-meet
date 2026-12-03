# vjvc meet

A small Google Meet-style video calling app that runs entirely in the browser. Create a meeting, share the link, and everyone joins with no sign-up and no install.

The whole app is a single static file, `index.html`, so it deploys anywhere that serves static files.

## Features

- Group video and audio calls in a responsive grid
- Join with a short meeting code or a shareable link (`https://your-site/#abcd1234`). People who open an invite link see a single **Join now** button
- Microphone, camera, and screen sharing controls
- Noise suppression, echo cancellation, and automatic gain control, with a one-click noise suppression toggle
- Opus codec tuned for speech (48 kHz, in-band error correction)
- Profiles: choose a display name and an optional profile picture before joining (saved in your browser). Everyone sees each other's name and avatar, with colored initials as the default
- Speaking halo: the active speaker's avatar glows and ripples in proportion to their voice level, and the mic button pulses for your own voice
- In-meeting chat for everyone: text messages go to every participant, with an unread badge and a preview toast. The host keeps the last 100 messages so people who join later see the recent history
- Live mic and camera state shared between participants (muted badge, avatar shown when the camera is off)
- **Test my connection** button on the home page: checks browser support, camera and microphone, the signaling server, your TURN servers, and real STUN/TURN network paths, and explains in plain language what to fix
- Join and leave sounds with a "Name joined" notice
- Connection status chip, per-person "Connecting / Reconnecting / Retrying" states, and clear on-screen error messages
- Call timer and participant count
- Purple theme with [Iconify](https://iconify.design) icons (Lucide set) and no emoji

## How it works

Media flows peer to peer over WebRTC, so no media server is involved.

1. The first person to enter a meeting code registers a [PeerJS](https://peerjs.com) peer named `vjvcmeet-<code>`. That person is the room host.
2. Anyone who enters the same code finds the name taken, connects to the host as a guest, and receives the list of peers already in the room.
3. The new guest calls every peer on that list, so every participant ends up connected to every other participant (a mesh).

PeerJS only handles signaling (the handshake). Video and audio never touch a server.

Each pair of participants also opens a small WebRTC data channel. It carries the profile (name and a 128 px avatar), mic and camera on/off updates, and chat messages. The speaking halo is computed locally in each browser from the incoming audio, so it costs no extra traffic.

### Reliability features

- Adaptive video quality, signal badges, and a data saver mode (see Call quality).

- Every call is watched. If the connection fails or stalls, the caller automatically retries up to 3 times, and an ICE restart is attempted when a connection drops temporarily.
- If the connection to the PeerJS signaling server drops, the app reconnects automatically and keeps the same room name.
- If the host disappeared without leaving cleanly, the next person to join takes over the room instead of getting stuck.
- Every participant always sends one audio and one video track (a silent or black placeholder when there is no mic or camera), so people without a camera can still see everyone else.
- The screen stays awake during a call on supported phones, and the page releases its room name when the tab closes.

## Deploy on Vercel

1. Create a GitHub repository and add `index.html` and this `README.md` to its root.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. Leave the framework preset as **Other** and the build settings empty, then click **Deploy**.

Vercel serves the site over HTTPS, which browsers require for camera and microphone access.

## Run locally

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`. Browsers treat `localhost` as a secure context, so camera and microphone work without HTTPS. To test, open the page in two browser windows and join the same code.

## Make connections fast and reliable: set up TURN

Two people on different networks often cannot connect directly (mobile data, strict routers, office or university networks, networks that filter STUN). A TURN server relays the media in those cases. Without one, calls fail. With a slow or distant one, calls work but look and sound weak, so the choice of provider matters.

The app gets its TURN credentials from a small Vercel function, `api/turn.js`, so your keys stay on the server and are never visible in the browser. Keep this folder structure in your repository:

```
index.html
api/turn.js
README.md
```

Then add environment variables in **Vercel, Project, Settings, Environment Variables** and redeploy. Set one provider, or both (the browser then picks the faster path):

| Provider | Variables | Notes |
| --- | --- | --- |
| Cloudflare Realtime TURN | `CF_TURN_KEY_ID`, `CF_TURN_API_TOKEN` | Create a TURN key in the Cloudflare dashboard under Realtime, TURN. Runs on Cloudflare's global network, which is usually much faster than free relays. Check Cloudflare's current pricing and free allowance. |
| Metered (Open Relay) | `METERED_DOMAIN` (for example `yourapp.metered.live`), `METERED_API_KEY` | Free tier with 20 GB per month. Fine for testing, can be slower. |

If neither is set, or the function is unreachable, the app falls back to public STUN servers plus a shared TURN login that may not work. You can also set `TURN_API` in `index.html` to any URL that returns a JSON array of ICE servers, or run your own [coturn](https://github.com/coturn/coturn) and list it in `STATIC_ICE`.

## Call quality

- **Adaptive video quality.** The app caps video bitrate, resolution, and frame rate per connection based on how many people are in the call (1.5 Mbps with one other person down to 180 kbps with four or more). Every 3 seconds it measures packet loss and round-trip time and steps quality down when the link is struggling, then back up when it recovers. Audio always keeps priority.
- **Signal badge on each tile.** Shows connection quality (bars), whether media goes **direct** or through a **relay**, and the round-trip time. If most tiles say relay with a high ms, your TURN provider is the bottleneck.
- **Data saver button** (gauge icon). Lowers the video you send and asks everyone else to send you low-quality video. Use it on mobile data or a weak connection.
- **Screen sharing** uses a higher bitrate and keeps resolution so text stays readable.

## Configuration

Everything is configured at the top of the `<script>` block in `index.html`.

| Setting | Purpose |
| --- | --- |
| `TURN_API` | URL that returns ICE servers. Defaults to `/api/turn`. |
| `STATIC_ICE` | Fixed STUN and TURN servers used as a fallback or alongside `TURN_API`. |
| `PEER_SERVER` | Your own PeerServer, for example `{host:'peers.example.com', port:443, path:'/', secure:true}`. When `null`, the free public PeerJS cloud is used. |
| `PFX` | Prefix for room peer IDs. Change it to isolate your rooms from other apps on the public PeerJS server. |
| `AUDIO` | Microphone constraints (echo cancellation, noise suppression, sample rate). |
| `tune` | SDP rewrite that sets Opus bitrate and forward error correction. |

### Using your own PeerJS server

The free public PeerJS cloud can be slow or unavailable, and some countries or networks block it. To use your own [PeerServer](https://github.com/peers/peerjs-server), deploy it somewhere that supports WebSockets (Vercel does not) and set `PEER_SERVER`.

## Limitations

- **Small groups only.** In a mesh, each participant uploads their video once per peer, so uplink demand grows with every person. Adaptive quality helps, but past about 4 to 6 people you need an SFU (a media server) such as [LiveKit](https://livekit.io). Vercel cannot run one, because it does not support long-lived media connections.
- **Host dependency.** If the host leaves, current participants stay connected, but new people can no longer join that room until someone re-enters the code and becomes the new host.
- **Chat is ephemeral.** Messages live only in the browsers of people in the room. The host replays the last 100 to new joiners; nothing is stored on a server, and everything is lost when the room ends. There is no recording.
- **Profiles are not accounts.** Anyone can type any name, and nothing is verified.
- **Screen sharing** is not available in most mobile browsers.

## Troubleshooting

**Start here:** on the home page, click **Test my connection**. Every red item tells you what is wrong. Run it on both people's devices. The footer shows the app version (`v3`), so you can confirm the newest file is deployed.

| Problem | Likely cause and fix |
| --- | --- |
| Status chip stays on "Connecting…" or shows "Offline" | The PeerJS signaling server is unreachable or blocked. Try another network or VPN, or set `PEER_SERVER`. |
| Both people join but never see each other, or one tile says "Couldn't connect" | The networks cannot connect directly. Set up TURN (see above). |
| Video is blurry or choppy but works | Check the signal badge. If it says relay with high ms, try Cloudflare TURN. Turn on Data saver for weak links. |
| A friend opened the link but landed in a different room | They clicked **New meeting** instead of **Join now**. Share the full link, not just the site address. |
| Camera and microphone prompt never appears | The page is not served over HTTPS (or `localhost`). |
| "Tap anywhere to turn on sound" | The browser blocked autoplay. Tap once and sound starts. |
| Sound or video freezes after switching apps on a phone | The OS suspended the tab. Return to the page; it reconnects automatically. |

## Tech

- [PeerJS](https://peerjs.com) 1.5.4 for WebRTC signaling
- [iconify-icon](https://iconify.design/docs/iconify-icon/) 2.1.0 web component
- Plus Jakarta Sans from Google Fonts
- No build step, no dependencies to install
