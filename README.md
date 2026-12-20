# Dish Fight

A first-person 3D party game for up to 4 players. Sneak through a whole house
(kitchen, dining room, living room), hide behind furniture, duck, dodge, and throw plates, cups and glasses at your friends. Hit **TRAY** to block.
Last one standing wins. There's also a practice mode against bots.

It runs in any modern browser, on phones and computers.

## Project layout

```
dish-fight/
├── server.js          Node.js server: serves the game and relays multiplayer rooms (WebSockets)
├── package.json
└── public/
    ├── index.html     Page and menus
    ├── style.css      Look of the HUD, buttons and menus
    ├── game.js        The game: 3D room, players, throwing, physics, bots (Three.js)
    ├── net.js         Multiplayer client: game server, or peer to peer on static hosts
    ├── family.js      Family models, clothing, facial expressions and motion
    ├── models/        Earlier glTF assets, retained for reference
    └── vendor/        three.js, its glTF loader and PeerJS
```

## Run it on your computer

1. Install Node.js 18 or newer from https://nodejs.org
2. Open this folder in VS Code, then open a terminal (Terminal > New Terminal) and run:
   ```
   npm install
   npm start
   ```
3. Open http://localhost:3000 in your browser.

### Play with phones on the same Wi-Fi

1. Find your computer's local IP address (Windows: `ipconfig`; Mac: System Settings > Wi-Fi > Details).
2. On each phone, open `http://YOUR-IP:3000`, for example `http://192.168.1.20:3000`.
3. Everyone types the same room code and taps **Join room**. Then anyone taps **Start fight**.

## Put it online so anyone can play

### Vercel or Netlify (easiest)

Static hosts like Vercel can't run `server.js`, so the game switches to peer to
peer on its own: the first player in a room becomes its host, and the others
connect to them directly through the free [PeerJS](https://peerjs.com) service.
If the host leaves, the next player takes over. Nothing to set up: import the
GitHub repository on Vercel and share the link.

Everyone must open the **same link** (for example your `...vercel.app` address)
and type the same room code. A player on `localhost` can't meet a player on Vercel.

On a few strict networks (some offices and schools) peer-to-peer links are
blocked. If a friend can never connect, host the game server below instead.

### Your own game server (most reliable)

Any Node.js host that supports WebSockets works. With Render's free plan, for example:

1. Push this folder to a GitHub repository.
2. On https://render.com create a **Web Service** from that repository.
3. Build command: `npm install`. Start command: `npm start`.
4. Share the `https://...onrender.com` link with your friends.

Railway, Fly.io and Glitch work the same way.

## Voice chat

Everyone in a room can hear each other as soon as they join. Tap the 🔇 mic
button at the top to talk (the browser asks for microphone permission once),
tap it again to mute. Voice goes directly between phones through PeerJS, so it
works on Vercel too. The code is in `public/voice.js`.

## Grandma's voice

When Grandma storms in she gasps and shouts in Arabic ("يا ويلي! شو هاد؟!"), and
when her pan lands she yells "يلعن أبوك!". By default the phone's Arabic
text-to-speech says the lines. To use real recordings instead, put
`grandma-arrive.mp3` and `grandma-hit.mp3` in `public/sounds/`. The lines
themselves are in `GRAN_LINES` in `public/game.js`.

## Install it as an app

Dish Fight is a web app (PWA), so it installs straight from the browser with
its own icon and opens full screen:

- **Android (Chrome):** open your game link, tap the ⋮ menu, then **Install app** (or **Add to Home screen**).
- **iPhone (Safari):** open your game link, tap **Share**, then **Add to Home Screen**.
- **Computer (Chrome or Edge):** click the install icon at the right end of the address bar.

`public/manifest.webmanifest` holds the name, colours and icons, and
`public/sw.js` caches the big files so the app starts fast after the first visit.

## Controls

| Phone | Computer |
| --- | --- |
| Left side: put your thumb anywhere to walk (push far to run) | W A S D, Shift to run |
| Drag the right side: look around, up and down | Click once to lock the mouse, then move it |
| Right side: tap to throw, or hold to aim with the arc and let go | Hold the left mouse button, or hold F |
| The best dish that is ready is picked for you | 1 / 2 / 3 |
| Swipe up on the right side: block with the tray | Space or right-click |
| Swipe down on the right side: duck | C |
| (phones have no buttons, so the screen stays clear) | T: taunt |

## Game events

- **Angry Grandma** comes through the back door and chases whoever breaks the upright gold-rimmed plate on the dining table for 12 seconds. When she raises her pan, duck, sidestep or face her and block. A hit deals 20 damage.
- **Food fight** — Walk over a pickup to equip your next throw. Eggs deal 9 damage, tomatoes 12, spaghetti 14 and cream cakes 18. A hit splatters the screen for 2.4 seconds or interrupts a bot's aim. Pickups replenish after 11 seconds per player in multiplayer.
- **Grandma's slipper** — Grab the pink slipper for a fast 30-damage throw. In practice, walk right from your starting position.
- **Tray timing** — Press right-click, Space or TRAY to block frontal attacks for 650 ms. In the first 330 ms, thrown dishes, food and Grandma's slipper go back to the sender. The tray recovers in 150 ms. Press during recovery to queue the next block.

- **Who did it?** (turned off for now: set `VOTING` to `true` in `public/game.js` to bring it back.) Mom calls at most two votes per match. Breaking china adds 9% per piece to Mom's anger. She arrives at 100% or after 35 seconds. Combat pauses for five seconds. Aim and click, press 1–3 or tap a name to accuse someone. You can change your vote. Press C or tap Hide dish to hide evidence.
- **Verdict** — Mom chases the leading suspect and throws a slipper at each leader. A full tie punishes everyone. In a partial tie, one suspect visibly holding a dish near the last break can take the blame. Outside full ties, there's a 25% chance the camera identifies the last culprit instead. A full meter or three votes means two slippers. You can dodge or block.
- **Banana revenge** — In practice, walk left from spawn for a banana. It restores up to 10 HP and equips a peel. Throw it anywhere. Even you, Mom and Grandma can slip. A fall lasts 1.5 seconds and can fling your held item.
- **Soap and water** — Throw soap or a water bucket to create a slick patch. Soap sends you sliding for 2.6 seconds and water for 1.55 seconds. Traps disappear on contact.
- **Pull chair** — Move near a dining chair with a crouching rival next to it and press R or tap Pull chair to trip them.
- **Grandma's teapot:** a golden teapot appears on the floor. Walk over it for one 35-damage throw.

## Credits

- 3D engine: [three.js](https://threejs.org) r128 (MIT), in `public/vendor/`.
- Peer-to-peer online play: [PeerJS](https://peerjs.com) 1.5.5 (MIT), in `public/vendor/peerjs.min.js`.
- Character models `Soldier.glb` and `Michelle.glb` come from the three.js examples (originally from Mixamo), in `public/models/`.

## Tweaking the game

Everything is in `public/game.js`, near the top:

- `DISH`: damage, cooldown (ms) and throw speed for each dish
- `SPEED`: how fast players walk
- `BOTNAMES`: names of the practice bots
- `SEATS`: where players start in the room
