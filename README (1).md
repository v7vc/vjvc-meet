# vjvc meet

A small Google Meet-style video calling app that runs entirely in the browser. Create a meeting, share the link, and everyone joins with no sign-up and no install.

The whole app is a single static file, `index.html`, so it deploys anywhere that serves static files.

## Features

- Group video and audio calls in a responsive grid
- Join with a short meeting code or a shareable link (`https://your-site/#abcd1234`)
- Microphone, camera, and screen sharing controls
- Noise suppression, echo cancellation, and automatic gain control, with a one-click noise suppression toggle
- Opus codec tuned for speech (48 kHz, in-band error correction)
- Profiles: choose a display name and an optional profile picture before joining (saved in your browser). Everyone sees each other's name and avatar, with colored initials as the default
- Speaking halo: the active speaker's avatar glows and ripples in proportion to their voice level, and the mic button pulses for your own voice
- In-meeting chat for everyone: text messages are sent to every participant, with unread badge and a preview toast. The host keeps the last 100 messages so people who join later see the recent history
- Live mic and camera state shared between participants (muted badge, avatar shown when the camera is off)
- Call timer and participant count
- Purple theme with [Iconify](https://iconify.design) icons (Lucide set) and no emoji

## How it works

Media flows peer to peer over WebRTC, so no media server is involved.

1. The first person to enter a meeting code registers a [PeerJS](https://peerjs.com) peer named `vjvcmeet-<code>`. That person is the room host.
2. Anyone who enters the same code finds the name taken, connects to the host as a guest, and receives the list of peers already in the room.
3. The new guest calls every peer on that list, so every participant ends up connected to every other participant (a mesh).

PeerJS only handles signaling (the handshake). Video and audio never touch a server.

Each pair of participants also opens a small WebRTC data channel. It carries the profile (name and a 128 px avatar), mic and camera on/off updates, and chat messages. The speaking halo is computed locally in each browser from the incoming audio, so it costs no extra traffic.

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

## Configuration

Everything is configured at the top of the `<script>` block in `index.html`.

| Setting | Purpose |
| --- | --- |
| `ICE` | STUN and TURN servers. Add a TURN server here for networks that block direct connections. |
| `PFX` | Prefix for room peer IDs. Change it if you want your rooms isolated from other apps using the public PeerJS server. |
| `AUDIO` | Microphone constraints (echo cancellation, noise suppression, sample rate). |
| `tune` | SDP rewrite that sets Opus bitrate and forward error correction. |

### Adding a TURN server

```js
const ICE = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'turn:turn.example.com:3478', username: 'user', credential: 'pass' }
];
```

### Using your own PeerJS server

The app uses the free public PeerJS cloud by default, which can be slow or unavailable at times. To use your own [PeerServer](https://github.com/peers/peerjs-server), pass its address to both `new Peer(...)` calls:

```js
new Peer(id, { host: 'peers.example.com', port: 443, path: '/', secure: true, config: { iceServers: ICE } });
```

## Limitations

- **Small groups only.** Each participant uploads their video once per peer, so quality drops past about 4 to 6 people. Larger meetings need an SFU such as [LiveKit](https://livekit.io).
- **Host dependency.** If the host leaves, current participants stay connected, but new people can no longer join that room.
- **Network restrictions.** Without a TURN server, some mobile or corporate networks cannot connect. Where STUN is filtered, connections can fail entirely.
- **Chat is ephemeral.** Messages live only in the browsers of people in the room. The host replays the last 100 to new joiners; nothing is stored on a server, and everything is lost when the room ends. There is no recording. Profiles are not accounts: anyone can type any name, and nothing is verified.
- **Screen sharing** is not available in most mobile browsers.

## Troubleshooting

| Problem | Likely cause |
| --- | --- |
| Camera and microphone prompt never appears | The page is not served over HTTPS (or `localhost`). |
| Two people join but cannot see each other | Add a TURN server to `ICE`. |
| "Connection error: network" or "server-error" | The public PeerJS server is down. Try again, or run your own PeerServer. |
| No sound from others | Click once on the page and check the browser's autoplay and output device settings. |

## Tech

- [PeerJS](https://peerjs.com) 1.5.4 for WebRTC signaling
- [iconify-icon](https://iconify.design/docs/iconify-icon/) 2.1.0 web component
- Plus Jakarta Sans from Google Fonts
- No build step, no dependencies to install
