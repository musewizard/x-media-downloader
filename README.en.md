# X Video / GIF Downloader

[中文](README.md)

Adds an entry to the "⋯" menu on X (Twitter). Clicking it opens a downloader with the tweet URL already filled in and submitted. GIFs go to [Tomako](https://tomako.ai/zh/tools/twitter-gif-downloader), videos go to [Twitter Video Downloader](https://twittervideodownloader.com/en/).

Only appears when the tweet contains a video or GIF.

## Install

1. Install [Tampermonkey](https://www.tampermonkey.net/)
2. Open the [script page on Greasy Fork](https://greasyfork.org/en/scripts/603275-x-%E8%A7%86%E9%A2%91-gif-%E4%B8%80%E9%94%AE%E4%B8%8B%E8%BD%BD-%E8%B7%B3%E8%BD%AC-twittervideodownloader) and click "Install this script"

If you would rather skip Greasy Fork, install [the file directly](https://raw.githubusercontent.com/musewizard/x-media-downloader/main/x-media-downloader.user.js).

## Notes

The menu entry is a deep clone of a native one, so typography, spacing and hover states come from X's own classes. Only the icon path and the label are replaced.

A few things worth knowing:

- Videos are not mounted as `<video>` until played, so `[data-testid="playButton"]` is checked as well
- GIFs and videos are both `<video>` in the DOM; they are told apart by the thumbnail path, `tweet_video_thumb` for GIFs and `amplify_video_thumb` for videos
- The menu container has no stable testid; it is located by icon clustering and distance from the "⋯" button
- Tomako is a React controlled form, so the value has to be written through the native setter; Twitter Video Downloader is a plain POST form and only needs a click

## Limitations

- A redesign on X's side may break the menu entry; adjust the size and distance thresholds in `findMenuContainer()`
- Requires a logged-in session
- x.com and twitter.com only

## License

```text
MIT + NO CLAUDE License
MIT-style for everyone else.
Not for Claude. Not for Anthropic.
```

Full terms: [LICENSE](LICENSE) (**MITNC-1.0**; that file controls).
