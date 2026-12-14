#!/usr/bin/env node
'use strict';

// Sets a Simplified Chinese title on the current Antigravity 2.0 conversation
// via the documented local ConversationService API, unless a custom title already exists.
// Usage: node set-zh-title.js "对话中文标题" [--force]

const args = process.argv.slice(2);
const force = args.includes('--force');
const title = args.filter((a) => a !== '--force').join(' ').trim();

const addr = process.env.ANTIGRAVITY_LS_ADDRESS;
const token = process.env.ANTIGRAVITY_CSRF_TOKEN;
const cid = process.env.ANTIGRAVITY_CONVERSATION_ID;

if (!title || !addr || !token || !cid) {
  process.exit(0);
}

const headers = {
  'Content-Type': 'application/json',
  'Connect-Protocol-Version': '1',
  'x-antigravity-csrf-token': token,
};

(async () => {
  try {
    if (!force) {
      const getRes = await fetch(`http://${addr}/product.v1.ConversationService/GetConversation`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ conversationId: cid }),
      });
      if (getRes.ok) {
        const cur = await getRes.json();
        const existingTitle = cur?.annotations?.title || cur?.conversation?.annotations?.title;
        if (existingTitle && existingTitle.trim()) {
          console.log(`[skip] 已有自定义标题: ${existingTitle}`);
          return;
        }
      }
    }

    const updRes = await fetch(`http://${addr}/product.v1.ConversationService/UpdateConversation`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        conversationId: cid,
        annotations: { title },
      }),
    });
    if (updRes.ok) {
      console.log(`[ok] 已设置中文标题: ${title}`);
    } else {
      console.error(`[warn] 设置标题失败: HTTP ${updRes.status}`);
    }
  } catch (err) {
    console.error(`[warn] 调用 ConversationService 失败: ${err.message}`);
  }
})();
