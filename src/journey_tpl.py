# turns the Explore page into the darshan journey: a black start screen with Begin (and Begin in VR), the title, Skip, the knock prompt
import re, json
CSS = """
  #ui, #places, #light, #loading, #credit{display:none!important} body:not(.free) #help, body:not(.free) #mhelp, body:not(.free) #cross{display:none!important}
  #help{bottom:22px}
  #jblack{position:fixed;inset:0;background:#000;opacity:1;pointer-events:none;z-index:6}
  #jtitle{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;opacity:0;pointer-events:none;z-index:7;color:#fff;text-shadow:0 2px 18px rgba(40,20,0,.6)}
  #jtitle h2{margin:0;font:600 clamp(40px,7vw,84px)/1.05 Georgia,'Times New Roman',serif;letter-spacing:.01em}
  #jtitle p{margin:14px 0 0;font:400 clamp(20px,2.8vw,32px)/1 Georgia,'Times New Roman',serif;letter-spacing:.06em}
  #jstart{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;z-index:8;color:#e9dfd2;transition:opacity .8s}
  #jstart.gone{opacity:0;pointer-events:none}
  #jload{display:flex;flex-direction:column;align-items:center;gap:16px;font:400 15px/1.4 Georgia,'Times New Roman',serif;letter-spacing:.04em;color:#e9dfd2}
  #jload[hidden]{display:none} #jstage{display:block;margin-top:2px;font:400 12px/1.4 system-ui,sans-serif;letter-spacing:0;opacity:.55;max-width:80vw;text-align:center}
  .jdots{display:flex;gap:9px} .jdots i{width:7px;height:7px;border-radius:50%;background:#d9a46a;opacity:.25;animation:jdot 1.4s infinite ease-in-out}
  .jdots i:nth-child(2){animation-delay:.2s} .jdots i:nth-child(3){animation-delay:.4s}
  @keyframes jdot{0%,100%{opacity:.25;transform:scale(.8)}40%{opacity:1;transform:scale(1.15)}}
  #jbtns button{animation:jfade .8s ease both;transition:transform .12s,background .2s} #jbtns button:active,#jbtns button.pressed{transform:scale(.94);background:#c45a2c} @keyframes jfade{from{opacity:0;transform:translateY(6px)}}
  #jbtns{display:flex;gap:12px} #jbtns[hidden]{display:none}
  #jbtns button{padding:13px 26px;border-radius:999px;font-size:15px;font-weight:600;background:#a94823;color:#fff}
  #jbtns button#jvr{background:rgba(255,255,255,.14);color:#fff;border:1px solid rgba(255,255,255,.35)}
  #jbtns button[hidden]{display:none}
  #jskip{position:fixed;right:20px;bottom:calc(20px + env(safe-area-inset-bottom));z-index:9;padding:10px 18px;border-radius:999px;background:rgba(20,12,6,.42);color:#fff;font-size:13px;border:1px solid rgba(255,255,255,.3);opacity:0;pointer-events:none;transition:opacity .6s}
  #jskip.on{opacity:1;pointer-events:auto}
  .jmsg{position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:9;padding:11px 20px;border-radius:999px;background:rgba(20,12,6,.45);color:#fff;font-size:14px;text-align:center;opacity:0;pointer-events:none;transition:opacity .8s;white-space:nowrap}
  .jmsg.on{opacity:1}
  #jctl{position:fixed;right:18px;top:calc(18px + env(safe-area-inset-top));z-index:9;display:flex;gap:6px;padding:5px;border-radius:999px;background:rgba(20,12,6,.38);backdrop-filter:blur(6px);opacity:0;pointer-events:none;transition:opacity .8s}
  #jctl.on{opacity:1;pointer-events:auto}
  #jctl button{display:flex;align-items:center;gap:7px;padding:8px 13px;border-radius:999px;color:#fff;font-size:12.5px}
  #jctl button:hover{background:rgba(255,255,255,.14)} #jctl button[hidden]{display:none}
  #jctl svg{width:16px;height:16px;fill:none;stroke:#fff;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  #jmute .off{display:none} #jmute.on .off{display:inline} #jmute.on .onI{display:none}
  @media (max-width:700px){ #jctl button span{display:none} #jctl button{padding:9px} }
  body.free #places{opacity:0;animation:jin 1.2s 1s forwards} @keyframes jin{to{opacity:1}}
"""
HTML = ('<div id="jblack"></div><div id="jtitle"><h2>Shree Mandira</h2><p>Puri</p></div>'
        '<div id="jstart"><div id="jload"><div class="jdots"><i></i><i></i><i></i></div>Preparing the temple for your darshan<small id="jstage"></small></div>'
        '<div id="jbtns" hidden><button id="jgo">Begin</button><button id="jvr" hidden>Begin in VR</button></div></div>'
        '<div id="jctl">'
        '<button id="jmute" title="Mute"><svg class="onI" viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg><svg class="off" viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9.5l5 5M22 9.5l-5 5"/></svg><span>Sound</span></button>'
        '<button id="jrestart" title="Start again"><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/></svg><span>Restart</span></button>'
        '<button id="jfs" title="Full screen"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg><span>Full screen</span></button>'
        '</div>'
        '<button id="jskip">Skip to the darshan</button><div class="jmsg" id="jprompt"></div>'
        '<div class="jmsg" id="jfree">You are free to walk. W A S D or the left stick to move.</div>')
def adapt(t):
    t = t.replace('<title>Explore Sri Mandir</title>', '<title>Darshan: Shree Mandira, Puri</title>')
    t = t.replace('</style>', CSS + '</style>', 1)
    t = t.replace('<div id="labels" hidden></div>', '<div id="labels" hidden></div>' + HTML, 1)
    t = __import__('re').sub(r'<div id="ui"><h1>.*?</h1><p>.*?</p></div>', '<div id="ui"><h1>Shree Mandira, Puri</h1><p>Walk anywhere you like. Pick a place below to go straight there.</p></div>', t, flags=__import__('re').S)
    return t
def code():
    import os
    bk = open('baked_path.json').read() if os.path.exists('baked_path.json') else 'null'
    return open('journey.js').read().replace('__GREEN__', open('green.json').read()).replace('__BAKED__', bk)
