# OpenWave TV

[Open the player](https://cyptonymouse-dot.github.io/openwave-tv/)

Browse public streams by country, language and genre. Availability depends on the provider, location and device. Use streams you have permission to watch.

## Watching and saving

- **Watch** includes video quality, picture-in-picture, casting where supported, alternate links and VLC playlists. The Android VLC shortcut requires VLC. OpenWave does not bypass provider restrictions.
- **Movies** and **TV Series** show public live channels and local website shortcuts. Under **My Library → Services**, choose **Add service** to save an HTTPS home domain. For Flixtor VIP, select its preset and choose **Add shortcut**. The **Open** link launches the provider's website in a new tab. Sign in only at the provider. OpenWave never handles the service's password or subscription. The provider controls access, its catalogue and playback.
- Shortcuts belong to one local profile and are excluded from sync, exports, Global Favourites and Kids mode. Anyone sharing the same browser profile may be able to open an existing provider session. Removing a shortcut does not sign out of that site. Use separate browser profiles on shared devices.
- **My Favourites** saves a star locally after playback verification. A fresh check requires four seconds of advancing video. A failed check never silently removes existing stars. Check results apply to one browser for 24 hours.
- **My Library** contains profiles, history, playlists and imported streams. Local profiles organise one browser. Anyone using that browser can switch local profiles. Kids mode uses programme category labels and a device PIN.
- **Private sync** is optional for existing OpenWave accounts. Save adds public channel IDs. On the other device sign in and select **My Library → Private sync → Merge from account**. Unverified arrivals are checked before adding. Clearing the account copy leaves both local and shared stars intact.
- **Global Favourites** is public. Suggest a directory channel from **More playback options** when signed in. A suggestion never publishes a channel. Admins can run checks, review submissions and confirm the exact public link before sharing. Daily checks run while an admin has the app open and visible.
- **TV guide** accepts a local XMLTV file with full feed IDs matching the directory. Programme data lasts for the tab. Reminders appear while the player is open. The optional example schedule is illustrative.
- **Settings** offers TV navigation, Kids mode, installation and the classic player. The first profile reads the original browser library. The classic player continues to use its original local storage separately.

## Maintenance

The site is plain HTML, CSS and JavaScript. Serve the repository root over HTTPS or localhost. There is no build step. See [setup and access](GLOBAL-FAVOURITES-SETUP.md) for authentication and data policies.

Run `node --test tests/*.cjs` and `node scripts/index-sources.cjs --check` from the repository root. Tests use fixtures and never send a live publication. Regenerate the source index with `node scripts/index-sources.cjs` after changing the bundled M3U files. Update the cache version in `sw.js` when refreshing cached assets.

The live directory uses [iptv-org playlists](https://github.com/iptv-org/iptv) with local fallback data and language and artwork metadata from [iptv-org/database](https://github.com/iptv-org/database). The fallback catalogue is gzipped UTF-8 JSON from 21 December 2026. It omits query-bearing stream links. The browser uses [hls.js](https://github.com/video-dev/hls.js) or native playback. OpenWave does not host the streams.
