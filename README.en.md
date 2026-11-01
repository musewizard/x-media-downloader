# X Video / GIF Downloader

[中文](README.md)

Adds an entry to the "⋯" menu on X (Twitter). Clicking it opens twittervideodownloader with the tweet URL already filled in and submitted.

Only appears when the tweet contains a video or GIF.

## Install

1. Install [Tampermonkey]()
2. Open [x-media-downloader.user.js](https://raw.githubusercontent.com/musewizard/x-media-downloader/main/x-media-downloader.user.js) and install

## Notes

The menu entry is a deep clone of a native one, so typography, spacing and hover states come from X's own classes. Only the icon path and the label are replaced.

A few things worth knowing:

- Videos are not mounted as `<video>` until played, so `[data-testid="playButton"]` is checked as well
- The menu container has no stable testid; it is located by icon clustering and distance from the "⋯" button
- The downloader uses a POST form, so the script also matches its domain and fills and submits the form from there

## Limitations

- A redesign on X's side may break the menu entry; adjust the size and distance thresholds in `findMenuContainer()`
- Requires a logged-in session
- x.com and twitter.com only

## License

MIT
