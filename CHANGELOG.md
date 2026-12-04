# 更新日志

## 2.1.1

- 修复下载站输入框被 React hydration 覆盖，导致提交空表单

## 2.1.0

- 下载站从 twittervideodownloader 换成 tomako.ai
- 适配 React 受控表单：用原生 setter 写入，再点提交

## 2.0.0

首个公开版本。

- 在推文「⋯」菜单里增加「下载视频 / GIF」
- 只在推文含视频或 GIF 时出现
- 自动填入推文链接并跳转到下载站
- 菜单项克隆原生样式，字体、间距、hover 与 X 保持一致
