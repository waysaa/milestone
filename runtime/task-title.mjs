/** Extract human request text before applying any title length limit. */
export function taskRequest(prompt){
 let text=typeof prompt==='string'?prompt.trim():'';
 text=text.replace(/<(external_browser_tabs|in-app-browser-context|external_codex_apps_\w+)\b[^>]*>[\s\S]*?<\/\1>/g,'').trim();
 if(!text)return '';
 if(/^<send_user_message_question_reply>/.test(text)){
  try{const body=text.match(/<send_user_message_question_reply>\s*([\s\S]*?)\s*<\/send_user_message_question_reply>/)?.[1],replies=JSON.parse(body);return Array.isArray(replies)?replies.map(r=>r?.answer).filter(a=>typeof a==='string').join('；').trim():'';}catch{return '';}
 }
 if(/^<codex_internal_context\b/.test(text))return '继续推进当前目标';
 if(/^This is an app-generated request/.test(text))return '后续工作建议';
 if(/^(?:# AGENTS\.md instructions\b|<environment_context>|<external_codex_apps_|<turn_aborted>)/.test(text))return '';
 const request=text.match(/(?:^|\n)#{1,3}\s*My request\s*:\s*\n?([\s\S]*)/i);
 if(request&&/^(?:#\s*Files mentioned by the user\b|#{1,3}\s*My request\s*:)/i.test(text))text=request[1];
 else if(/^#\s*Files mentioned by the user\b/i.test(text))return '';
 return text.replace(/<image\b[^>]*>[\s\S]*?<\/image>/gi,'').replace(/<\/?image\b[^>]*>/gi,'').trim().slice(0,65536);
}

export function taskTitle(prompt){
 if(!prompt?.trim())return '未记录任务标题';
 if(/^\s*<send_user_message_question_reply>/.test(prompt))return taskRequest(prompt)||'继续上一项工作';
 return taskRequest(prompt)||'任务内容待读取';
}
