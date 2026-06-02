// service-worker.js — Background service worker
'use strict';

chrome.runtime.onInstalled.addListener(() => {
  console.log('[LingNote] Extension installed');
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('[LingNote] SW received:', message);
  return true;
});
