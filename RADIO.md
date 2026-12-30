# Angkot Balap · Race Radio guide

## For players

Open [Race Radio](https://angkot-balap-kalimalang.airyoasis16384.chatgpt.site/?soundtrack) from the main menu. On a small screen, look for the music note.

Music is on by default. The first menu tap, click or keypress starts the route theme. It continues into the race. Pick a different title for the shared mix, use **Next** or **N** to skip, and use **Pause** to disable autoplay. Press **Play** to enable it again. If the speaker is muted, turn on game audio. The music slider adjusts the songs independently.

**YouTube** plays while the radio is open. Playback depends on video availability, embedding and the listener’s sign-in status. Closing the menu returns you to the game soundtrack.

| Goal | Steps |
| --- | --- |
| Add a playlist | In YouTube, copy the share link of a public playlist. Open Radio → YouTube, paste the URL, choose Load and press Play in the player. |
| Add, reorder or remove individual videos | Open the loaded list with **Open on YouTube**. Edit a playlist you own on YouTube, then choose Load again in the game. |
| Replace a list | Paste a different playlist URL over the old one and choose Load. Only the playlist identifier is saved on this device. |
| Remove a list | Choose **Remove saved playlist**. Playback stops and the saved link is cleared. The list on YouTube and the shared featured list are unchanged. |
| Share with friends | After loading the playlist, choose **Copy game link**. A friend can open it and press Load and Play. |
| Return to the game owner’s choice | Choose **Play featured playlist** if a featured list is available. |

## For the game owner

The public site stores its station in D1. Create a private `.env.radio` with permissions 0600 in the project root. Set `RADIO_ORIGIN` to the HTTPS origin of your own deployment without a trailing slash. For writes, set `RADIO_KEY` to a random 32-byte value encoded as 64 lowercase hex digits. The Worker secret `RADIO_KEY_HASH` is the lowercase SHA-256 hex digest of the ASCII key string. Never put the key or its digest in the repository or browser configuration. Check the printed destination before confirming a change. No music service login is needed for the built-in tracks.

```sh
cd angkot-balap
npm run radio -- --show
npm run radio
```

1. **Choose the shared race order.** Use `1,2,3,4,5,6,7,8,9,10,11` for the full order. Removing a track also disables it as a theme. A course without its theme starts with the first available track. Keep at least one track. Press Enter to keep the current order.
2. **Choose the featured YouTube playlist.** Paste a public playlist link to add or change it. Enter `-` to remove it. Press Enter to keep the current feature.
3. **Review the proposed defaults.** Enter `y` to apply. Players see the change on their next page load. A race already in progress continues with its current order.

Keep `.env.radio` private. It holds the owner key. Only its corresponding hash belongs in the hosted secret. The local Vite server and standalone HTML use their bundled order. The owner command refuses redirects. The read-only command does not send the key.

## Adding a new in-race recording

Use an MP3 you have permission to distribute. Save it in `public/radio/` using a short lowercase filename with hyphens. Append an entry to `tracks` in [src/playlist.js](src/playlist.js). Keep the numbers of existing tracks stable.

```js
{title:'My song', genre:'Dance', seconds:143, src:'/radio/my-song.mp3'}
```

Build and publish the new game assets, update the asset lock, then include the new number in the shared order. To take a recording out of rotation, omit the number in the owner command. That change requires no build.
