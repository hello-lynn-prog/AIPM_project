import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderPublicArticle } from '../packages/collectors/browser-render.js';
import type { assertPublicUrl, fetchText } from '../packages/collectors/network.js';

test('in-process browser renders a same-origin article and blocks private subrequests', async () => {
  const url='https://news.example.test/article';
  const html='<html><head></head><body><article id="story"></article><script>document.querySelector("#story").textContent="官方通报："+"明确的新闻正文。".repeat(140);fetch("http://127.0.0.1:1/private").catch(()=>{});</script></body></html>';
  const calls:string[]=[];
  const fetcher=(async (target:string) => {calls.push(target);return{text:html,url:target,headers:{'content-type':'text/html; charset=utf-8'}};}) as typeof fetchText;
  const validate=(async (target:string) => ({url:new URL(target),addresses:[{address:'93.184.215.14',family:4}]})) as typeof assertPublicUrl;
  const rendered=await renderPublicArticle(url,AbortSignal.timeout(15000),fetcher,validate);
  assert.match(rendered.html,/明确的新闻正文/);
  assert.deepEqual(calls,[url]);
  assert.equal(rendered.requests,1);
  assert.ok(rendered.blocked>=1);
});
