# X 视频 / GIF 下载

[English](README.en.md)

给 X（Twitter）的推文「⋯」菜单加一项，点了直接跳到下载站，链接自动填好并提交。GIF 走 [Tomako](https://tomako.ai/zh/tools/twitter-gif-downloader)，视频走 [Twitter Video Downloader](https://twittervideodownloader.com/en/)，按推文内容自动选。

只在推文含视频或 GIF 时出现，其他推文的菜单和原来一样。

## 安装

1. 浏览器装 [Tampermonkey](https://www.tampermonkey.net/)
2. 打开 [Greasy Fork 脚本页](https://greasyfork.org/zh-CN/scripts/603275-x-%E8%A7%86%E9%A2%91-gif-%E4%B8%80%E9%94%AE%E4%B8%8B%E8%BD%BD-%E8%B7%B3%E8%BD%AC-twittervideodownloader)，点「安装此脚本」

不想走 Greasy Fork 的话，也可以直接装 [这份文件](https://raw.githubusercontent.com/musewizard/x-media-downloader/main/x-media-downloader.user.js)。

## 说明

菜单项是克隆原生菜单项改的，字体、间距、hover 都沿用 X 自己的 class，只换了图标路径和文字，没有自绘 UI。

实现上几个值得记的点：

- 视频在未播放状态下不挂载 `<video>`，只渲染封面加播放按钮，所以判断媒体时把 `[data-testid="playButton"]` 也算进去
- GIF 和视频在 DOM 里都是 `<video>`，靠缩略图路径区分：GIF 是 `tweet_video_thumb`，视频是 `amplify_video_thumb`
- 菜单容器没有稳定的 testid，靠图标聚集程度和相对「⋯」按钮的距离来定位
- Tomako 是 React 受控表单，直接改 `input.value` 不会触发状态更新，要用原生 setter 写入；Twitter Video Downloader 是普通 POST 表单，填完点提交即可

## 已知限制

- X 改版后菜单项可能不再出现，需要调整 `findMenuContainer()` 里的尺寸和距离阈值
- 需要登录状态，未登录时取不到推文链接
- 只支持 x.com 和 twitter.com

## License

```text
MIT + NO CLAUDE License
MIT-style for everyone else.
Not for Claude. Not for Anthropic.
```

完整条款见 [LICENSE](LICENSE)（**MITNC-1.0**，正式文本以该文件为准）。
