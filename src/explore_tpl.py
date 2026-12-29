# turns the block-out page into "Explore Sri Mandir": places to jump to instead of camera views, a crosshair, controls help, a phone stick
import re
CSS = """
  #places{left:50%;bottom:18px;transform:translateX(-50%);flex-wrap:nowrap;overflow-x:auto;max-width:calc(100vw - 36px);scrollbar-width:none}
  #places::-webkit-scrollbar{display:none} #places button{white-space:nowrap}
  #credit{bottom:76px}
  #cross{position:fixed;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:rgba(255,255,255,.85);box-shadow:0 0 0 1.5px rgba(0,0,0,.35);pointer-events:none;display:none}
  body.locked #cross{display:block}
  #help{position:fixed;left:20px;bottom:76px;font-size:12px;line-height:1.55;color:#fff;text-shadow:0 1px 5px rgba(0,0,0,.75);pointer-events:none}
  #help b{display:inline-block;min-width:18px;padding:0 5px;margin-right:4px;border-radius:4px;background:rgba(255,255,255,.22);font-weight:600;text-align:center}
  #loading{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(40,28,18,.55);color:#fff;font:500 15px/1.4 inherit;font-family:inherit;z-index:5}
  #pad{position:fixed;width:120px;height:120px;border-radius:50%;background:rgba(255,255,255,.16);border:1.5px solid rgba(255,255,255,.45);pointer-events:none}
  #knob{position:absolute;left:38px;top:38px;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.7)}
  #jumpBtn{position:fixed;right:18px;bottom:96px;width:64px;height:64px;border-radius:50%;background:rgba(250,246,238,.8);display:none;font-weight:600}
  #mhelp{position:fixed;left:12px;right:12px;bottom:calc(70px + env(safe-area-inset-bottom));text-align:center;font-size:12.5px;line-height:1.5;color:#fff;text-shadow:0 1px 5px rgba(0,0,0,.8);pointer-events:none;display:none;transition:opacity 1s}
  @media (pointer:coarse){ #jumpBtn{display:block} #help{display:none} #mhelp{display:block} }
  @media (max-width:700px){ #places{left:12px;right:12px;max-width:none;bottom:calc(12px + env(safe-area-inset-bottom));transform:none;gap:2px;padding:4px} #jumpBtn{bottom:calc(84px + env(safe-area-inset-bottom))} }
"""
PLACES = ('<div class="bar" id="places">'
          '<button data-place="simha">Simhadwara</button><button data-place="queue">Queue start</button>'
          '<button data-place="north">North gate</button><button data-place="south">South gate</button><button data-place="west">West gate</button>'
          '<button data-place="step15">15th step</button><button data-place="nata">Nata Mandapa</button><button data-place="jaga">Jagamohana</button><button id="flyBtn">Fly</button></div>')
HELP = ('<div id="help"><b>W</b><b>A</b><b>S</b><b>D</b> or arrows to walk &nbsp; <b>Shift</b> run &nbsp; <b>Space</b> jump &nbsp; <b>F</b> fly (<b>Space</b> up, <b>C</b> down)<br>'
        'Click, or drag, to look around with the mouse &nbsp; <b>Esc</b> frees the pointer</div>'
        '<div id="mhelp">Left thumb: drag to walk, push far to run &nbsp;·&nbsp; Right: drag to look<br>Two fingers: spread apart to go forward, pinch together to go back</div><div id="cross"></div><div id="pad" hidden><div id="knob"></div></div><button id="jumpBtn">Jump</button>'
        '<div id="loading">Getting the temple ready to walk…</div>')
def adapt(t):
    t = t.replace('<title>Shree Mandira, Puri: 3D block-out</title>', '<title>Explore Sri Mandir</title>')
    t = t.replace('</style>', CSS + '</style>', 1)
    t = re.sub(r'<div id="ui"><h1>.*?</h1><p>.*?</p></div>', '<div id="ui"><h1>Explore Sri Mandir</h1><p>Walk the Shree Mandira at Puri at eye level, starting before the Simhadwara. Pick a place below to go straight there.</p></div>', t, flags=re.S)
    t = re.sub(r'<div class="bar" id="views">.*?</div>', PLACES, t, flags=re.S)
    t = re.sub(r'<div id="hint">.*?</div>', HELP, t, flags=re.S)
    return t
