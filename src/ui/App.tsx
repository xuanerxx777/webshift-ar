import { asset } from '../ar/assets.ts'
import { useRef, useState, useEffect, type ReactNode } from 'react'
import {
  Camera,
  ChevronRight,
  CircleHelp,
  Focus,
  LoaderCircle,
  Maximize,
  Minimize,
  Pause,
  Play,
  ScanFace,
  Settings2,
  ShieldCheck,
  SwitchCamera,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { Session, Sound, initial, type Preferences, type Status } from '../ar/session'
import { actions, type Action } from '../ar/motion'
import { Title, CoverArt } from './Title'
import { HandArt } from './HandArt'

const guide = {
  weave: [
    '双手织网',
    '举起并张开双手',
    '让两只手都出现在肩膀上方。张开手掌，拉开或靠近双手，观察指尖之间的纤维变化。',
  ],
  suit: ['触发变身', '做出蛛丝手势', '掌心朝向镜头，弯曲中指和无名指，伸直食指和小指，保持片刻即可变身。'],
  fire: [
    '发射蛛网',
    '单手向上喷射',
    '先放松手指，再用单手做出蛛丝手势。从掌根向上喷射。手放在画面下半部效果更清楚，倾斜手腕可控制左右方向。',
  ],
  reset: ['解除变身', '单手握拳 1 秒', '让握紧的拳头保持在画面内。进度条走满时，战衣会自动解除。'],
} satisfies Record<Action, string[]>
type Mode = 'home' | 'pending' | 'live' | 'demo'
type Panel = 'settings' | 'help' | null
function IconButton({
  label,
  click,
  children,
  active,
}: {
  label: string
  click: () => void
  children: ReactNode
  active?: boolean
}) {
  return (
    <button
      className={'icon-button' + (active ? ' active' : '')}
      aria-label={label}
      title={label}
      onClick={click}
    >
      {children}
    </button>
  )
}
function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      aria-label={title}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-body">
        <div className="section-title">
          <i className="stripes" />
          <h2>{title}</h2>
          <IconButton label="关闭" click={close}>
            <X />
          </IconButton>
        </div>
        {children}
      </div>
    </dialog>
  )
}
function Toggle({
  label,
  desc,
  value,
  set,
}: {
  label: string
  desc: string
  value: boolean
  set: () => void
}) {
  return (
    <button className="toggle" role="switch" aria-checked={value} onClick={set}>
      <span>
        <b>{label}</b>
        <small>{desc}</small>
      </span>
      <i />
    </button>
  )
}
function Hint({ status: s }: { status: Status }) {
  if (s.load === 'loading') return <>正在加载本地追踪模型…</>
  if (s.load === 'failed') return <>追踪模型加载失败，请重新开启摄像头</>
  if (s.progress > 0) return <>继续握拳 · {Math.round(s.progress * 100)}%</>
  if (s.action || s.weaving) return <>{guide[s.weaving ? 'weave' : s.action!][0]}</>
  if (!s.pose && !s.face && !s.hands) return <>请将上半身和双手移入画面</>
  if (s.suited) return <>手放低，再做蛛丝手势向上发射 · 握拳 1 秒解除</>
  return <>举起双手织网 · 伸出食指和小指变身</>
}

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const session = useRef<Session | null>(null)
  const stage = useRef<HTMLElement>(null)
  const sound = useRef<Sound | null>(null)
  const [prefs, setPrefs] = useState<Preferences>({
    mirror: true,
    fx: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    sound: false,
  })
  const options = useRef({ ...prefs })
  const [mode, setMode] = useState<Mode>('home')
  const [status, setStatus] = useState(initial)
  const [panel, setPanel] = useState<Panel>(null)
  const [error, setError] = useState('')
  const [playing, setPlaying] = useState(true)
  const [full, setFull] = useState(false)
  const [fallback, setFallback] = useState(false)
  const active = mode === 'live' || mode === 'demo'
  const demo = mode === 'demo'

  useEffect(() => {
    const screen = () => setFull(!!document.fullscreenElement)
    const leave = () => {
      session.current?.close()
      setMode('home')
      setFallback(false)
    }
    document.addEventListener('fullscreenchange', screen)
    window.addEventListener('pagehide', leave)
    return () => {
      session.current?.close()
      sound.current?.close()
      document.removeEventListener('fullscreenchange', screen)
      window.removeEventListener('pagehide', leave)
    }
  }, [])
  function stop() {
    session.current?.close()
    session.current = null
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    setFallback(false)
    setMode('home')
    setPlaying(true)
    setStatus(initial)
    setError('')
  }
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && !panel && !document.fullscreenElement) {
        if (fallback) setFallback(false)
        else if (mode !== 'home' || error) stop()
      }
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [mode, panel, fallback, error])
  function toggle(key: keyof Preferences) {
    const p = { ...prefs, [key]: !prefs[key] }
    Object.assign(options.current, p)
    setPrefs(p)
    if (key === 'sound' && p.sound) {
      const audio = (sound.current ??= new Sound())
      audio.enable()
      audio.play('weave')
    }
  }
  async function fullscreen() {
    if (fallback) {
      setFallback(false)
      return
    }
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await (active ? stage.current! : document.documentElement).requestFullscreen()
    } catch {
      setFallback(true)
    }
  }
  function launch(kind: 'live' | 'demo', action: Action = 'weave') {
    if (!canvas.current) return
    setPanel(null)
    setPlaying(true)
    setError('')
    setStatus(initial)
    if (kind === 'demo' && demo && session.current) {
      session.current.select(action)
      return
    }
    session.current?.close()
    if (prefs.sound) sound.current?.enable()
    try {
      const runner = (session.current = new Session(canvas.current, options.current, {
        onReady: () => setMode('live'),
        onError: (msg) => {
          stop()
          setError(msg)
        },
        onStatus: setStatus,
        onAction: (a) => {
          if (options.current.sound) sound.current?.play(a)
        },
      }))
      if (kind === 'live') {
        setMode('pending')
        void runner.live()
      } else {
        setMode('demo')
        runner.demo(action)
      }
      if (stage.current && stage.current.getBoundingClientRect().top < 0)
        stage.current.scrollIntoView({ block: 'start', behavior: 'smooth' })
    } catch {
      setError('此浏览器暂时无法绘制 AR 画面，请换用 Chrome 或 Safari。')
      setMode('home')
    }
  }
  function save() {
    canvas.current?.toBlob((b) => {
      if (!b) return
      const url = URL.createObjectURL(b),
        a = document.createElement('a')
      a.download = 'WebShift-' + Date.now() + '.png'
      a.href = url
      a.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 5000)
    })
  }
  const expanded = full || fallback
  const selected = active && (status.weaving ? 'weave' : status.action)
  const soundButton = (
    <IconButton
      label={prefs.sound ? '关闭音效' : '开启音效'}
      click={() => toggle('sound')}
      active={prefs.sound}
    >
      {prefs.sound ? <Volume2 /> : <VolumeX />}
    </IconButton>
  )
  const expandButton = (
    <IconButton label={expanded ? '退出全屏' : '全屏'} click={fullscreen}>
      {expanded ? <Minimize /> : <Maximize />}
    </IconButton>
  )
  return (
    <main className={fallback && !active ? 'site-full' : ''}>
      <header className="top">
        <button className="brand" onClick={stop} aria-label="Webverse AR 主页">
          <img src={asset('mark.svg')} alt="" />
          <span>WEBVERSE</span>
          <b>AR</b>
        </button>
        <nav aria-label="体验选项">
          {soundButton}
          <IconButton label="设置" click={() => setPanel('settings')}>
            <Settings2 />
          </IconButton>
          <i />
          {expandButton}
        </nav>
      </header>
      <section
        ref={stage}
        className={'stage ' + mode + ' ' + (active ? 'on ' : '') + (fallback && active ? 'expanded' : '')}
        aria-label="AR 体验区"
      >
        <canvas ref={canvas} aria-label={demo ? 'AR 特效演示' : '本地摄像头合成画面'} />
        {!active ? (
          <div className="cover">
            <CoverArt />
            <div className="cover-copy" inert={mode === 'pending' || !!error}>
              <div className="eyebrow">
                <i className="stripes" />
                蛛网觉醒 <span>/</span> AR 变身体验
              </div>
              <Title />
              <p>举手织网，穿上战衣，从掌心向上发射。</p>
              <div className="cta">
                <button className="primary" onClick={() => launch('live')}>
                  <Video strokeWidth={2.35} />
                  开启摄像头
                </button>
                <button className="secondary" onClick={() => launch('demo')}>
                  <Play fill="currentColor" />
                  预览特效
                </button>
              </div>
            </div>
            {(mode === 'pending' || error) && (
              <div className="message" role="alert">
                {error ? <Video size={32} /> : <LoaderCircle size={32} className="spinner" />}
                <strong>{error ? '摄像头未启动' : '等待摄像头授权'}</strong>
                <p>{error || '请在浏览器中允许访问摄像头。视频仅在本机处理。'}</p>
                <div className="cta">
                  {error && (
                    <button className="primary" onClick={() => launch('live')}>
                      重新尝试
                    </button>
                  )}
                  <button className="secondary" onClick={() => launch('demo')}>
                    预览特效
                  </button>
                  <button className="back" onClick={stop}>
                    返回
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="live-head">
              <div className="badge">
                <i />
                {demo ? '特效演示' : status.suited ? '已变身' : '实时画面'}
              </div>
              {!demo && status.load === 'ready' && (
                <div className="readings">
                  <span className={status.face ? 'seen' : ''}>人脸</span>
                  <span className={status.pose ? 'seen' : ''}>人体</span>
                  <span className={status.hands ? 'seen' : ''}>手部 {status.hands}/2</span>
                </div>
              )}
              <div className="live-tools">
                {expanded && soundButton}
                {!demo && (
                  <IconButton
                    label={prefs.mirror ? '关闭镜像' : '开启镜像'}
                    click={() => toggle('mirror')}
                    active={prefs.mirror}
                  >
                    <SwitchCamera />
                  </IconButton>
                )}
                <IconButton label="保存画面" click={save}>
                  <Camera />
                </IconButton>
                {expandButton}
                <IconButton label="退出体验" click={stop}>
                  <X />
                </IconButton>
              </div>
            </div>
            <div className="live-bottom">
              {demo ? (
                <div className="player">
                  <IconButton
                    label={playing ? '暂停' : '继续播放'}
                    click={() => setPlaying(session.current?.toggle() ?? true)}
                  >
                    {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
                  </IconButton>
                  <span>{guide[status.action ?? 'weave'][0]}</span>
                  <IconButton
                    label="下一动作"
                    click={() => launch('demo', actions[(actions.indexOf(status.action ?? 'weave') + 1) % 4])}
                  >
                    <ChevronRight />
                  </IconButton>
                  <button onClick={() => launch('live')}>
                    <Video />
                    开启摄像头
                  </button>
                </div>
              ) : (
                <div className="hint">
                  <Focus size={17} />
                  <Hint status={status} />
                </div>
              )}
              {status.progress > 0 && <progress max={1} value={status.progress} />}
            </div>
          </>
        )}
      </section>
      <section className="guide">
        <div className="section-title">
          <i className="stripes" />
          <h2>手势指南</h2>
          <span>GESTURE GUIDE</span>
          <div className="rule" />
          <button className="help" onClick={() => setPanel('help')}>
            <CircleHelp />
            使用帮助
          </button>
        </div>
        <div className="cards">
          {actions.map((id, i) => (
            <button
              key={id}
              className={'guide-card ' + (id === selected ? 'chosen' : '')}
              aria-label={guide[id][0] + (mode === 'live' ? '说明' : '演示')}
              onClick={() => (mode === 'live' ? setPanel('help') : launch('demo', id))}
            >
              <HandArt action={id} />
              <span className="card-content">
                <em>0{i + 1}</em>
                <strong>{guide[id][0]}</strong>
                <small>{guide[id][1]}</small>
              </span>
              <Play className="mini-play" size={14} />
            </button>
          ))}
        </div>
      </section>
      <footer>
        <ShieldCheck />
        摄像头画面仅在本地处理，不会上传或存储
      </footer>
      {panel === 'settings' && (
        <Dialog title="体验设置" close={() => setPanel(null)}>
          <Toggle
            label="镜像画面"
            desc="让画面和动作方向与照镜子时一致"
            value={prefs.mirror}
            set={() => toggle('mirror')}
          />
          <Toggle
            label="特效音效"
            desc="织网、变身和发射时播放声音"
            value={prefs.sound}
            set={() => toggle('sound')}
          />
          <Toggle
            label="粒子与故障效果"
            desc="关闭可减少闪烁与画面抖动"
            value={prefs.fx}
            set={() => toggle('fx')}
          />
        </Dialog>
      )}
      {panel === 'help' && (
        <Dialog title="使用帮助" close={() => setPanel(null)}>
          <div className="setup">
            <ScanFace />
            正对镜头，保持光线充足，让头部、肩膀和双手同时入镜。
          </div>
          {actions.map((id) => (
            <div key={id} className="instruction">
              <HandArt action={id} />
              <div>
                <b>{guide[id][0]}</b>
                <p>{guide[id][2]}</p>
              </div>
            </div>
          ))}
          <div className="footnote">
            <ShieldCheck />
            仅请求摄像头权限，不使用麦克风。退出体验后即关闭摄像头。
          </div>
        </Dialog>
      )}
    </main>
  )
}
