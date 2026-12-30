# OpenWave TV

[Open Home](https://cyptonymouse-dot.github.io/openwave-tv/) · [Live TV](https://cyptonymouse-dot.github.io/openwave-tv/#live) · [Movies & Series](https://cyptonymouse-dot.github.io/openwave-tv/#movies) · [My Library](https://cyptonymouse-dot.github.io/openwave-tv/#library)

Browse public streams by country, language and genre. Availability depends on the provider, location and device. Use streams you have permission to watch.

## Watching and saving

- **Home** includes a featured selection, direct links to channels, a watchlist when available, trending movies and popular series. Select **TV guide** on Home or use the guide icon in the Live TV directory.
- **Live TV** includes video quality, picture-in-picture, casting where supported, alternate links and VLC playlists. The Android VLC shortcut requires VLC. OpenWave does not bypass provider restrictions.
- **Movies & Series** lets you search by title or browse by genre. Select a poster for its synopsis, IMDb rating and YouTube trailer link when available. **Live channels** jumps to the separate movie or series channel directory.
- **Watchlist** is local to the selected browser profile. Use the plus on any title to save it, then open **My Library → Watchlist**. Saving a title does not add a favourite or indicate playback availability.
- **My Library → Services** saves shortcuts to HTTPS home domains. Select **Add service**, choose **Flixtor VIP**, then **Add shortcut**. From a title, select **Copy title**, open your service and paste into its search. Flixtor opens in the current browser tab by default. Enable **Open Flixtor VIP in a new tab** in Services to change this. An installed app may open an external browser. Other shortcuts open in new tabs. The service handles sign-in, availability and playback. OpenWave never collects provider passwords, keys or session cookies.
- Shortcuts belong to one local profile and are excluded from sync, exports, Global Favourites and Kids mode. Anyone sharing the same browser profile may be able to open an existing provider session. Removing a shortcut does not sign out of that site. Use separate browser profiles on shared devices.
- **My Favourites** saves a star locally after playback verification. A fresh check requires four seconds of advancing video. A failed check never silently removes existing stars. Check results apply to one browser for 24 hours.
- **My Library** contains profiles, history, playlists and imported streams. Local profiles organise one browser. Anyone using that browser can switch local profiles. Kids mode uses programme category labels and a device PIN.
- **Private sync** is optional for existing OpenWave accounts. Save adds public channel IDs. On the other device sign in and select **My Library → Private sync → Merge from account**. Unverified arrivals are checked before adding. Clearing the account copy leaves both local and shared stars intact.
- **Global Favourites** is public. Suggest a directory channel from **More playback options** when signed in. A suggestion never publishes a channel. Admins can run checks, review submissions and confirm the exact public link before sharing. Daily checks run while an admin has the app open and visible.
- **TV guide** accepts a local XMLTV file with full feed IDs matching the directory. Programme data lasts for the tab. Reminders appear while the player is open. The optional example schedule is illustrative.
- **Settings** offers TV navigation, Kids mode, installation and the classic player. The first profile reads the original browser library. The classic player continues to use its original local storage separately.

## On a phone

- Rotate a wide phone sideways for a video and a scrolling channel list side by side. Tap the down arrow in Live TV to hide the navigation bar, then the menu button to bring it back.
- Swipe across the featured image on Home to change titles. Open Details for the full description. Swipe sideways within a row to browse more titles or channels.
- Use **Settings → Install app** for home screen instructions. Installed display modes vary by browser. Live streams require an internet connection.

## Discovery data

OpenWave uses the public [Cinemeta catalogue](https://v3-cinemeta.strem.io/manifest.json) for trending lists, submitted title searches and movie or series details. Artwork loads from MetaHub using public IMDb IDs. Third-party requests omit the OpenWave referrer. Subscribe and sign in directly with your provider. OpenWave does not check a subscription catalogue, send the search text to a streaming service, or embed a paid player. The title watchlist and service links stay out of account sync, channel health checks, suggestions and exports.

If the catalogue is unavailable the app falls back to 24 editorial picks with a rating snapshot from 30 December 2026. Posters need network access. Kids mode hides Home, Movies & Series, Watchlist and Services and starts at Live TV.

## Maintenance

The site is plain HTML, CSS and JavaScript. Serve the repository root over HTTPS or localhost. There is no build step. See [setup and access](GLOBAL-FAVOURITES-SETUP.md) for authentication and data policies.

Run `node --test tests/*.cjs` and `node scripts/index-sources.cjs --check` from the repository root. Tests use fixtures and never send a live publication. Regenerate the source index with `node scripts/index-sources.cjs` after changing the bundled M3U files. Update the cache version in `sw.js` when refreshing cached assets.

The live directory uses [iptv-org playlists](https://github.com/iptv-org/iptv) with local fallback data and language and artwork metadata from [iptv-org/database](https://github.com/iptv-org/database). The fallback catalogue is gzipped UTF-8 JSON from 21 December 2026. It omits query-bearing stream links. The browser uses [hls.js](https://github.com/video-dev/hls.js) or native playback. OpenWave does not host the streams.
