// ==UserScript==
// @name         X 视频/GIF 一键下载
// @namespace    https://github.com/musewizard/x-media-downloader
// @version      2.2.0
// @description  在 X（Twitter）推文「⋯」菜单里加一项下载入口，仅当该推文含视频或 GIF 时出现；GIF 走 tomako.ai，视频走 twittervideodownloader，自动填好这条推文的链接
// @author       musewizard
// @license      MIT + NO CLAUDE License (MITNC-1.0)
// @match        https://x.com/*
// @match        https://twitter.com/*
// @match        https://mobile.x.com/*
// @match        https://mobile.twitter.com/*
// @match        https://tomako.ai/*
// @match        https://twittervideodownloader.com/*
// @run-at       document-idle
// @grant        GM_setClipboard
// @noframes
// ==/UserScript==

(function () {
  'use strict';

  var TOMAKO_HOST = 'tomako.ai';
  var TVD_HOST = 'twittervideodownloader.com';
  var TOMAKO_URL = 'https://tomako.ai/zh/tools/twitter-gif-downloader';
  var TVD_URL = 'https://twittervideodownloader.com/en/';
  var PARAM = 'xdl';

  var HOST = location.hostname.replace(/^www\./, '');

  /* =========================================================
   * 下载站：读取链接 → 填表 → 提交
   * =======================================================*/
  if (HOST === TOMAKO_HOST) {
    fillTomako();
    return;
  }
  if (HOST === TVD_HOST) {
    fillTVD();
    return;
  }

  function setNativeValue(input, value) {
    var desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    if (desc && desc.set) desc.set.call(input, value);
    else input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function getParam() {
    try {
      return new URL(location.href).searchParams.get(PARAM) || '';
    } catch (e) {
      return '';
    }
  }

  // tomako：React 受控表单，必须等 hydrate 完成再写，且写后要复核
  function fillTomako() {
    var tweetUrl = getParam();
    if (!tweetUrl) return;

    var waited = 0;
    (function waitReady() {
      var input = findUrlInput();
      // 必须等 React 真正挂到这个节点上（__reactProps*）。
      // 提前写入的值会在 hydrate 时被组件的空状态覆盖，提交就成了空表单。
      if (input && (reactReady(input) || waited > 60)) {
        fillThenSubmit(tweetUrl, 0);
        return;
      }
      if (++waited < 150) setTimeout(waitReady, 100);
    })();
  }

  // twittervideodownloader：普通 POST 表单，填完直接点提交即可
  function fillTVD() {
    var tweetUrl = getParam();
    if (!tweetUrl) return;

    var tries = 0;
    (function attempt() {
      var input = document.getElementById('tweetURL');
      var form = document.getElementById('myForm');
      if (input && form) {
        input.focus();
        input.value = tweetUrl;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        setTimeout(function () {
          var btn = document.getElementById('submitBtn');
          if (btn) btn.click();
          else if (form.requestSubmit) form.requestSubmit();
          else form.submit();
        }, 250);
        return;
      }
      if (++tries < 60) setTimeout(attempt, 200);
    })();
  }

  function findUrlInput() {
    return (
      document.getElementById('twitter-url') ||
      document.querySelector('input[placeholder*="twitter.com"]') ||
      document.querySelector('input[placeholder*="x.com"]')
    );
  }

  // React 会在 DOM 节点上挂 __reactProps$xxx / __reactFiber$xxx
  function reactReady(el) {
    if (!el) return false;
    var keys = Object.keys(el);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (k.indexOf('__reactProps') === 0 || k.indexOf('__reactFiber') === 0) return true;
    }
    return false;
  }

  function submitForm(input) {
    var form = input.closest('form');
    var btn =
      (form && form.querySelector('button[type="submit"]')) ||
      document.querySelector('button[type="submit"]');

    if (btn) {
      btn.click();
      return;
    }
    input.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        keyCode: 13,
        which: 13,
        bubbles: true
      })
    );
  }

  // 写入后确认值没被状态覆盖、节点没被替换，稳住了再提交
  function fillThenSubmit(url, round) {
    var input = findUrlInput();
    if (!input) {
      if (round < 60) setTimeout(function () { fillThenSubmit(url, round + 1); }, 100);
      return;
    }

    setNativeValue(input, url);

    setTimeout(function () {
      var now = findUrlInput();

      // hydrate 把整个节点换掉了，之前的写入作废，重来
      if (now && now !== input) {
        if (round < 60) fillThenSubmit(url, round + 1);
        return;
      }
      if (input.value !== url) {
        if (round < 8) fillThenSubmit(url, round + 1);
        return;
      }
      submitForm(input);
    }, 250);
  }

  /* =========================================================
   * X 端：往「⋯」菜单里注入一项
   * =======================================================*/
  var ITEM_ATTR = 'data-xdl-item';

  var pendingArticle = null;
  var pendingAt = 0;
  var injectedThisClick = false;
  var pollTimer = 0;
  var lastTriggerBtn = null;
  var aliveContainers = [];
  var scanScheduled = false;

  /* ---------- 1. 捕获「⋯」点击 ---------- */
  var TRIGGER_SEL = [
    '[data-testid="caret"]',
    '[aria-label="More"]',
    '[aria-label="更多"]',
    '[aria-label="More options"]',
    '[aria-label="更多选项"]'
  ].join(',');

  function onTrigger(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var btn = t.closest(TRIGGER_SEL);
    if (!btn) return;

    var art =
      btn.closest('article[data-testid="tweet"]') ||
      btn.closest('article') ||
      btn.closest('[data-testid="cellInnerDiv"]');
    if (!art) return;

    lastTriggerBtn = btn;

    if (art !== pendingArticle) {
      pendingArticle = art;
      injectedThisClick = false;
    }
    pendingAt = Date.now();
    startPolling();
  }

  ['pointerdown', 'mousedown', 'click'].forEach(function (type) {
    document.addEventListener(type, onTrigger, true);
  });

  /* ---------- 2. 媒体判断 ----------
   * X 的视频在「未播放」状态下不挂载 <video>，
   * 只渲染封面 + 播放按钮（data-testid="playButton"），
   * 所以 playButton 也算视频/GIF 的标志。
   */
  var MEDIA_SEL = [
    '[data-testid="videoComponent"]',
    '[data-testid="videoPlayer"]',
    '[data-testid="playButton"]',
    'video'
  ].join(',');

  function tweetHasMedia(article) {
    if (!article) return false;
    return !!article.querySelector(MEDIA_SEL);
  }

  /* ---------- 2.1 区分 GIF 和视频 ----------
   * X 上两者都用 <video> 渲染，靠元素本身分不出来。
   * 但缩略图路径是分开的：
   *   GIF    → pbs.twimg.com/tweet_video_thumb/...
   *   视频   → pbs.twimg.com/amplify_video_thumb/... 或 ext_tw_video_thumb/...
   * 未播放状态下封面仍在 DOM 里，所以这个判断在点击前就能做。
   */
  function isGif(article) {
    if (!article) return false;
    if (article.querySelector('img[src*="tweet_video_thumb"]')) return true;
    if (article.querySelector('video[poster*="tweet_video_thumb"]')) return true;
    if (article.querySelector('[style*="tweet_video_thumb"]')) return true;
    if (article.querySelector('video[src*="/tweet_video/"]')) return true;
    return false;
  }

  /* ---------- 3. 推文永久链接 ---------- */
  function tweetPermalink(article) {
    if (!article) return null;

    var a = article.querySelector('a[href*="/status/"] time');
    a = a ? a.closest('a') : null;

    if (!a) {
      var cands = article.querySelectorAll('a[href*="/status/"]');
      for (var i = 0; i < cands.length; i++) {
        if (/\/status\/\d+/.test(cands[i].getAttribute('href') || '')) {
          a = cands[i];
          break;
        }
      }
    }
    if (!a) return null;

    var m = (a.getAttribute('href') || '').match(/\/([^\/]+)\/status\/(\d+)/);
    return m ? 'https://x.com/' + m[1] + '/status/' + m[2] : null;
  }

  /* ---------- 4. 定位菜单容器（不依赖 testid / role） ----------
   * 菜单本质是一簇图标 + 文字组成的竖长条：
   * 先统计 svg 聚集度（不调 getBoundingClientRect，避免强制重排），
   * 再只对少数候选做几何判断。
   */
  function findMenuContainer() {
    if (!lastTriggerBtn || !document.contains(lastTriggerBtn)) return null;

    var br = lastTriggerBtn.getBoundingClientRect();
    var bcx = br.left + br.width / 2;
    var bcy = br.top + br.height / 2;

    var svgs = document.querySelectorAll('svg');
    var tally = new Map();
    for (var i = 0; i < svgs.length; i++) {
      var p = svgs[i].parentElement;
      for (var k = 0; k < 6 && p && p !== document.body; k++, p = p.parentElement) {
        tally.set(p, (tally.get(p) || 0) + 1);
      }
    }

    var best = null;
    var bestScore = -Infinity;

    tally.forEach(function (count, el) {
      if (count < 4) return;
      var r = el.getBoundingClientRect();
      if (r.width < 150 || r.width > 480) return;
      if (r.height < 100) return;
      if (r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) return;

      var dx = r.left + r.width / 2 - bcx;
      var dy = r.top + r.height / 2 - bcy;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 800) return;

      var score = count * 120 - dist;
      if (score > bestScore) {
        bestScore = score;
        best = el;
      }
    });

    return best;
  }

  function itemsIn(el) {
    var out = [];
    for (var i = 0; i < el.children.length; i++) {
      var c = el.children[i];
      if (c.querySelector('svg') && (c.textContent || '').trim()) out.push(c);
    }
    return out;
  }

  // 从容器往下钻，找到「菜单项」那一层
  function resolveItems(box) {
    var cur = box;
    for (var depth = 0; depth < 4; depth++) {
      var kids = itemsIn(cur);
      if (kids.length >= 2) return { container: cur, items: kids };

      var next = null;
      var max = 0;
      for (var i = 0; i < cur.children.length; i++) {
        var n = cur.children[i].querySelectorAll('svg').length;
        if (n > max) {
          max = n;
          next = cur.children[i];
        }
      }
      if (!next || max < 2) break;
      cur = next;
    }
    return null;
  }

  /* ---------- 5. 扫描 + 注入 ---------- */
  function scan() {
    if (!pendingArticle || injectedThisClick) return false;
    if (Date.now() - pendingAt > 8000) return false;

    var box = findMenuContainer();
    if (!box) return false;

    var loc = resolveItems(box);
    if (!loc) return false;
    if (loc.container.querySelector('[' + ITEM_ATTR + ']')) return false;

    if (!tweetHasMedia(pendingArticle)) return false;

    var tweetUrl = tweetPermalink(pendingArticle);
    if (!tweetUrl) return false;

    var gif = isGif(pendingArticle);
    buildItem(loc.container, loc.items[loc.items.length - 1], tweetUrl, gif);
    injectedThisClick = true;
    return true;
  }

  function startPolling() {
    clearInterval(pollTimer);
    var deadline = Date.now() + 8000;
    scan();
    pollTimer = setInterval(function () {
      scan();
      if (injectedThisClick || Date.now() > deadline) clearInterval(pollTimer);
    }, 150);
  }

  /* ---------- 6. 克隆原生菜单项，做到像素级一致 ---------- */
  var ICON_PATHS = [
    'M11 3a1 1 0 0 1 2 0v9.17l2.59-2.58a1 1 0 1 1 1.41 1.41l-4.3 4.3a1 1 0 0 1-1.4 0l-4.3-4.3a1 1 0 0 1 1.41-1.41L11 12.17V3z',
    'M4.5 16.5a1 1 0 0 1 1 1V19a.5.5 0 0 0 .5.5h12a.5.5 0 0 0 .5-.5v-1.5a1 1 0 1 1 2 0V19a2.5 2.5 0 0 1-2.5 2.5h-12A2.5 2.5 0 0 1 3.5 19v-1.5a1 1 0 0 1 1-1z'
  ];

  function buildItem(container, proto, tweetUrl, gif) {
    var label = gif ? '下载 GIF' : '下载视频';
    var target = (gif ? TOMAKO_URL : TVD_URL) + '?' + PARAM + '=' + encodeURIComponent(tweetUrl);

    // 整块深拷贝原生菜单项：字体、行高、内边距、hover 全部沿用 X 自己的 class
    var item = proto.cloneNode(true);

    item.removeAttribute('id');
    item.removeAttribute('data-testid');
    item.removeAttribute('aria-haspopup');
    item.removeAttribute('aria-expanded');
    if (item.tagName === 'A') item.removeAttribute('href');
    item.setAttribute(ITEM_ATTR, '1');
    item.setAttribute('aria-label', label);

    // 换图标：保留原 svg 元素和它的类名（尺寸/颜色由此控制），只替换路径
    var svg = item.querySelector('svg');
    if (svg) {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.setAttribute('fill', 'currentColor');
      for (var i = 0; i < ICON_PATHS.length; i++) {
        var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', ICON_PATHS[i]);
        svg.appendChild(p);
      }
    }

    // 换文字：保留第一个文本节点所在的 span 及其排版类名
    var texts = [];
    var walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT, null, false);
    var n;
    while ((n = walker.nextNode())) texts.push(n);
    if (texts.length) {
      texts[0].nodeValue = label;
      for (var k = 1; k < texts.length; k++) texts[k].nodeValue = '';
    }

    item.addEventListener('click', function (ev) {
      ev.preventDefault();
      window.open(target, '_blank', 'noopener,noreferrer');
      copyText(tweetUrl);
    });

    item.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        ev.stopPropagation();
        item.click();
      }
    });

    container.appendChild(item);
    keepAlive(container, item);
  }

  // 被 React 抹掉时补回，限制次数避免来回抢
  function keepAlive(container, item) {
    if (container.__xdlMo) return;
    var tries = 0;
    var o = new MutationObserver(function () {
      if (!document.contains(container) || tries > 20) {
        o.disconnect();
        return;
      }
      if (!container.contains(item)) {
        tries++;
        container.appendChild(item);
      }
    });
    o.observe(container, { childList: true });
    container.__xdlMo = o;
    aliveContainers.push(container);
  }

  function pruneContainers() {
    aliveContainers = aliveContainers.filter(function (c) {
      if (document.contains(c)) return true;
      if (c.__xdlMo) c.__xdlMo.disconnect();
      return false;
    });
  }

  /* ---------- 7. DOM 变化触发扫描（节流，避免卡顿） ---------- */
  function scheduleScan() {
    if (scanScheduled || !pendingArticle || injectedThisClick) return;
    scanScheduled = true;
    setTimeout(function () {
      scanScheduled = false;
      scan();
    }, 90);
  }

  new MutationObserver(function () {
    pruneContainers();
    scheduleScan();
  }).observe(document.body, { childList: true, subtree: true });

  /* ---------- 小工具 ---------- */
  function copyText(text) {
    try {
      if (typeof GM_setClipboard === 'function') {
        GM_setClipboard(text, 'text');
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(function () {});
      }
    } catch (e) {}
  }
})();
