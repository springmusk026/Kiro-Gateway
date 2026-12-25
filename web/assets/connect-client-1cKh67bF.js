import{t as e}from"./useRouterState-Ck0e_O65.js";import{E as t,i as n,k as r,w as i}from"./createLucideIcon-BT5Jbqx8.js";import{t as a}from"./code-block-BUDGGrPa.js";import{I as o,dt as s,et as c,ht as l}from"./index-YtAAOqqI.js";import{t as u}from"./input-_HzOUEFh.js";import{t as d}from"./label-DlUW3t6-.js";import{a as f,i as p,n as m,r as h,t as g}from"./select-C95_5ofR.js";import{t as _}from"./switch-CoBPrrf_.js";import{i as v,n as y,r as b,t as x}from"./tabs-DbJWj0j2.js";import{n as S,t as C}from"./toggle-group-CuxYevoV.js";import{r as w}from"./queries-Dm15tdhu.js";import{r as T}from"./endpoints-wyockwPK.js";var E=r(t(),1);function D({base:e,key:t,model:n,fast:r,think:i}){return{ccShell:`export ANTHROPIC_BASE_URL="${e}"
export ANTHROPIC_AUTH_TOKEN="${t}"
export ANTHROPIC_MODEL="${n}"
export ANTHROPIC_SMALL_FAST_MODEL="${r}"${i?`
export MAX_THINKING_TOKENS=16000`:``}
claude`,ccJson:JSON.stringify({env:{ANTHROPIC_BASE_URL:e,ANTHROPIC_AUTH_TOKEN:t,ANTHROPIC_MODEL:n,ANTHROPIC_SMALL_FAST_MODEL:r,...i?{MAX_THINKING_TOKENS:`16000`}:{}}},null,2),codexToml:`# ~/.codex/config.toml
model = "${n}"
model_provider = "kiro"${i?`
model_reasoning_effort = "medium"`:``}

[model_providers.kiro]
name = "Kiro Gateway"
base_url = "${e}/v1"
env_key = "KIRO_API_KEY"
wire_api = "responses"`,codexEnv:`export KIRO_API_KEY="${t}"
codex`,py:`from openai import OpenAI

client = OpenAI(base_url="${e}/v1", api_key="${t}")

resp = client.chat.completions.create(
    model="${n}",
    messages=[{"role": "user", "content": "Hello!"}],${i?`
    reasoning_effort="medium",`:``}
)
print(resp.choices[0].message.content)`,ts:`import OpenAI from 'openai'

const client = new OpenAI({ baseURL: '${e}/v1', apiKey: '${t}' })

const resp = await client.chat.completions.create({
  model: '${n}',
  messages: [{ role: 'user', content: 'Hello!' }],${i?`
  reasoning_effort: 'medium',`:``}
})
console.log(resp.choices[0].message.content)`,curlOpenai:`curl ${e}/v1/chat/completions \\
  -H "Authorization: Bearer ${t}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${n}",${i?`
    "reasoning_effort": "medium",`:``}
    "messages": [{"role": "user", "content": "Hello!"}]
  }'`,curlAnthropic:`curl ${e}/v1/messages \\
  -H "x-api-key: ${t}" \\
  -H "anthropic-version: 2023-06-01" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${n}",
    "max_tokens": ${i?`16000`:`1024`},${i?`
    "thinking": {"type": "enabled", "budget_tokens": 8000},`:``}
    "messages": [{"role": "user", "content": "Hello!"}]
  }'`,curlResponses:`curl ${e}/v1/responses \\
  -H "Authorization: Bearer ${t}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${n}",${i?`
    "reasoning": {"effort": "medium"},`:``}
    "input": "Hello!"
  }'`}}var O=i(),k=`sk-your-gateway-key`;function A(e,...t){for(let n of t){let t=e.find(e=>e.includes(n));if(t)return t}return e[0]}function j({id:e,label:t,value:n,onChange:r,ids:i}){return(0,O.jsxs)(`div`,{className:`space-y-2`,children:[(0,O.jsx)(d,{htmlFor:e,children:t}),(0,O.jsxs)(g,{value:n,onValueChange:r,children:[(0,O.jsx)(p,{id:e,className:`w-full font-mono text-[13px]`,children:(0,O.jsx)(f,{})}),(0,O.jsx)(m,{children:i.map(e=>(0,O.jsx)(h,{value:e,className:`font-mono text-[13px]`,children:e},e))})]})]})}function M({value:e,onChange:t,options:r}){let{t:i}=n();return(0,O.jsx)(C,{type:`single`,value:e,onValueChange:e=>e&&t(e),"aria-label":i(`keys.variant`),className:`scroll-strip max-w-full`,children:r.map(e=>(0,O.jsx)(S,{value:e.id,children:e.label},e.id))})}var N=({children:e})=>(0,O.jsx)(`p`,{className:`text-xs leading-relaxed text-muted-foreground`,children:e});function P({sessionKey:t}){let{t:r}=n(),i=w(),a=c(),u=(0,E.useRef)(null),d=e({select:e=>e.location.hash===`connect`}),f=o().isLoading;(0,E.useEffect)(()=>{d&&!f&&u.current?.scrollIntoView()},[d,f]);let p=(0,E.useMemo)(()=>(i.data?.models??[]).filter(e=>e.enabled).map(e=>e.id),[i.data]);return(0,O.jsxs)(`section`,{ref:u,id:`connect`,className:`scroll-mt-20 space-y-5`,children:[(0,O.jsx)(s,{title:r(`keys.connect`),description:r(`keys.connectDesc`)}),(0,O.jsx)(l,{className:`p-4 sm:p-6`,children:(0,O.jsx)(I,{ids:p,sessionKey:t,keyHint:a.data&&!a.data.requireApiKey?r(`keys.snippetKeyOpen`):r(`keys.snippetKeyHint`)})})]})}var F=[`claude-sonnet-4.5`,`claude-haiku-4.5`];function I({ids:e,sessionKey:t=``,keyHint:r}){let{t:i}=n(),o=e.length?e:F,[s,c]=(0,E.useState)(`claude-code`),[l,f]=(0,E.useState)(``),[p,m]=(0,E.useState)(``),[h,g]=(0,E.useState)(!1),[S,C]=(0,E.useState)(``),[w,P]=(0,E.useState)(`shell`),[I,L]=(0,E.useState)(`python`),[R,z]=(0,E.useState)(`openai`);(0,E.useEffect)(()=>{t&&C(t)},[t]),(0,E.useEffect)(()=>{o.includes(l)||f(A(o,`sonnet`,`claude`)??``),o.includes(p)||m(A(o,`haiku`,`sonnet`)??``)},[o,l,p]);let B=D({base:T(),key:S.trim()||k,model:l,fast:p,think:h}),V=t&&S===t?i(`keys.snippetKeyFilled`):r;return(0,O.jsxs)(x,{value:s,onValueChange:c,className:`gap-6`,children:[(0,O.jsxs)(`div`,{className:`flex flex-wrap items-center justify-between gap-3`,children:[(0,O.jsxs)(b,{className:`scroll-strip max-w-full justify-start max-sm:*:px-2`,"aria-label":i(`keys.client`),children:[(0,O.jsx)(v,{value:`claude-code`,children:`Claude Code`}),(0,O.jsx)(v,{value:`codex`,children:`Codex CLI`}),(0,O.jsx)(v,{value:`sdk`,children:`OpenAI SDK`}),(0,O.jsx)(v,{value:`curl`,children:`curl`})]}),s===`claude-code`&&(0,O.jsx)(M,{value:w,onChange:P,options:[{id:`shell`,label:i(`keys.ccShell`)},{id:`json`,label:i(`keys.ccFile`)}]}),s===`sdk`&&(0,O.jsx)(M,{value:I,onChange:L,options:[{id:`python`,label:`Python`},{id:`ts`,label:`TypeScript`}]}),s===`curl`&&(0,O.jsx)(M,{value:R,onChange:z,options:[{id:`openai`,label:i(`keys.epChat`)},{id:`anthropic`,label:i(`keys.epMessages`)},{id:`responses`,label:i(`keys.epResponses`)}]})]}),(0,O.jsxs)(`div`,{className:`grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)]`,children:[(0,O.jsxs)(`div`,{className:`space-y-5`,children:[(0,O.jsxs)(`div`,{className:`space-y-2`,children:[(0,O.jsx)(d,{htmlFor:`cx-key`,children:i(`keys.snippetKey`)}),(0,O.jsx)(u,{id:`cx-key`,className:`font-mono md:text-[13px]`,placeholder:k,value:S,autoComplete:`off`,spellCheck:!1,"aria-describedby":`cx-key-hint`,onChange:e=>C(e.target.value)}),(0,O.jsx)(`p`,{id:`cx-key-hint`,className:`text-xs leading-relaxed text-muted-foreground`,children:V})]}),(0,O.jsx)(j,{id:`cx-model`,label:i(`keys.snippetModel`),value:l,onChange:f,ids:o}),s===`claude-code`&&(0,O.jsx)(j,{id:`cx-fast`,label:i(`keys.snippetFast`),value:p,onChange:m,ids:o}),(0,O.jsxs)(`div`,{className:`flex items-start justify-between gap-4`,children:[(0,O.jsxs)(`div`,{className:`space-y-1`,children:[(0,O.jsx)(d,{htmlFor:`cx-think`,children:i(`keys.snippetThinking`)}),(0,O.jsx)(`p`,{id:`cx-think-hint`,className:`text-xs leading-relaxed text-muted-foreground`,children:i(`keys.snippetThinkingHint`)})]}),(0,O.jsx)(_,{id:`cx-think`,className:`mt-0.5`,checked:h,onCheckedChange:g,"aria-describedby":`cx-think-hint`})]})]}),(0,O.jsxs)(`div`,{className:`min-w-0`,children:[(0,O.jsxs)(y,{value:`claude-code`,className:`space-y-3`,children:[w===`shell`?(0,O.jsx)(a,{code:B.ccShell}):(0,O.jsx)(a,{title:`~/.claude/settings.json`,code:B.ccJson}),(0,O.jsx)(N,{children:i(w===`shell`?`keys.ccHint`:`keys.ccFileHint`)})]}),(0,O.jsxs)(y,{value:`codex`,className:`space-y-3`,children:[(0,O.jsx)(a,{title:`~/.codex/config.toml`,code:B.codexToml}),(0,O.jsx)(a,{code:B.codexEnv}),(0,O.jsx)(N,{children:i(`keys.codexHint`)})]}),(0,O.jsxs)(y,{value:`sdk`,className:`space-y-3`,children:[(0,O.jsx)(a,{title:I===`python`?`python`:`typescript`,code:I===`python`?B.py:B.ts}),(0,O.jsxs)(N,{children:[i(`keys.sdkInstall`),` `,(0,O.jsx)(`code`,{className:`font-mono text-foreground`,children:I===`python`?`pip install openai`:`npm install openai`})]})]}),(0,O.jsx)(y,{value:`curl`,children:(0,O.jsx)(a,{code:R===`openai`?B.curlOpenai:R===`anthropic`?B.curlAnthropic:B.curlResponses})})]})]})]})}export{P as n,I as t};