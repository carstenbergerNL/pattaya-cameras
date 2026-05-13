import { useEffect, useRef, useState } from 'react'

const BASE          = '/livestream'
const MAX_RETRIES   = 3
const STALL_TIMEOUT = 15000  // ms of no timeupdate before declaring stall

export default function CameraStream({ camera }) {
  const videoRef = useRef(null)
  const wrapRef  = useRef(null)
  const pcRef    = useRef(null)

  // attempt = { camId, n } — n increments on each (re)try
  const stallTimerRef = useRef(null)

  const [attempt,     setAttempt]     = useState({ camId: camera.id, n: 0 })
  const [status,      setStatus]      = useState('connecting')
  const [error,       setError]       = useState(null)
  const [muted,       setMuted]       = useState(true)
  const [isFullscreen, setIsFullscreen] = useState(false)

  // Reset attempt counter when camera switches
  useEffect(() => {
    clearTimeout(stallTimerRef.current)
    setAttempt({ camId: camera.id, n: 0 })
  }, [camera.id])

  useEffect(() => {
    const onChange = () => setIsFullscreen(
      !!document.fullscreenElement || !!document.webkitFullscreenElement
    )
    document.addEventListener('fullscreenchange',       onChange)
    document.addEventListener('webkitfullscreenchange', onChange)
    return () => {
      document.removeEventListener('fullscreenchange',       onChange)
      document.removeEventListener('webkitfullscreenchange', onChange)
    }
  }, [])

  // Stall watchdog — resets on every timeupdate; fires reconnect if silent for STALL_TIMEOUT
  useEffect(() => {
    const video = videoRef.current
    if (!video || status !== 'playing') return

    function resetTimer() {
      clearTimeout(stallTimerRef.current)
      stallTimerRef.current = setTimeout(() => {
        setAttempt(a => ({ ...a, n: Math.min(a.n + 1, MAX_RETRIES) }))
      }, STALL_TIMEOUT)
    }

    resetTimer()
    video.addEventListener('timeupdate', resetTimer)
    return () => {
      video.removeEventListener('timeupdate', resetTimer)
      clearTimeout(stallTimerRef.current)
    }
  }, [status])

  // WebRTC connection — reruns on every new attempt
  useEffect(() => {
    if (attempt.camId !== camera.id) return  // stale attempt from previous camera
    let cancelled = false
    let retryTimer = null

    setStatus(attempt.n > 0 ? 'reconnecting' : 'connecting')
    setError(null)

    async function connect() {
      try {
        const apiPath  = new URL(camera.streamApiUrl).pathname
        const streamRes = await fetch(apiPath)
        const streamData = await streamRes.json()
        if (cancelled) return

        if (!streamData.details?.playUrl) throw new Error('No stream URL returned')

        const pc = new RTCPeerConnection({
          iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' },
          ],
        })
        pcRef.current = pc

        pc.ontrack = (e) => {
          if (videoRef.current && e.streams[0]) {
            videoRef.current.srcObject = e.streams[0]
            setStatus('playing')
          }
        }

        pc.addTransceiver('video', { direction: 'recvonly' })
        pc.addTransceiver('audio', { direction: 'recvonly' })

        const offer = await pc.createOffer()
        await pc.setLocalDescription(offer)

        await new Promise((resolve, reject) => {
          if (pc.iceGatheringState === 'complete') { resolve(); return }
          const t = setTimeout(() => reject(new Error('ICE gathering timed out')), 12000)
          pc.onicegatheringstatechange = () => {
            if (pc.iceGatheringState === 'complete') { clearTimeout(t); resolve() }
          }
        })
        if (cancelled) { pc.close(); return }

        const res  = await fetch(`${BASE}${streamData.details.playUrl}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/sdp' },
          body: pc.localDescription.sdp,
        })
        const json = await res.json()
        if (cancelled) { pc.close(); return }

        if (json.code !== 0 || !json.sdp) throw new Error(json.msg || 'Server rejected the offer')

        await pc.setRemoteDescription({ type: 'answer', sdp: json.sdp })
      } catch (err) {
        if (!cancelled) {
          if (attempt.n < MAX_RETRIES) {
            setStatus('reconnecting')
            retryTimer = setTimeout(() => {
              if (!cancelled) setAttempt(a => ({ ...a, n: a.n + 1 }))
            }, 3000)
          } else {
            setError(err.message)
            setStatus('error')
          }
        }
      }
    }

    connect()

    return () => {
      cancelled = true
      clearTimeout(retryTimer)
      if (pcRef.current) { pcRef.current.close(); pcRef.current = null }
      if (videoRef.current) videoRef.current.srcObject = null
    }
  }, [attempt])

  function toggleFullscreen() {
    const isFs = document.fullscreenElement || document.webkitFullscreenElement
    if (isFs) {
      ;(document.exitFullscreen || document.webkitExitFullscreen).call(document)
      return
    }
    const video = videoRef.current
    const wrap  = wrapRef.current
    // iOS Safari only supports fullscreen on <video> directly
    if (video?.webkitEnterFullscreen) { video.webkitEnterFullscreen(); return }
    if (wrap?.requestFullscreen)        wrap.requestFullscreen()
    else if (wrap?.webkitRequestFullscreen) wrap.webkitRequestFullscreen()
  }

  function takeSnapshot() {
    const video = videoRef.current
    if (!video) return
    const canvas = document.createElement('canvas')
    canvas.width  = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d').drawImage(video, 0, 0)
    const a = document.createElement('a')
    a.download = `${camera.name}-${Date.now()}.png`
    a.href = canvas.toDataURL('image/png')
    a.click()
  }

  function handleRetry() {
    setAttempt({ camId: camera.id, n: 0 })
  }

  const isConnecting = status === 'connecting' || status === 'reconnecting'

  return (
    <div className="stream-wrap" ref={wrapRef}>
      <video
        ref={videoRef}
        autoPlay
        muted={muted}
        playsInline
        className="stream-video"
        style={{ display: status === 'playing' ? 'block' : 'none' }}
      />

      {status === 'playing' && (
        <div className="stream-controls">
          <button className="ctrl-btn" onClick={() => setMuted(m => !m)} title={muted ? 'Unmute' : 'Mute'}>
            {muted
              ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>
              : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>
            }
          </button>
          <div className="ctrl-right">
            <button className="ctrl-btn" onClick={takeSnapshot} title="Save snapshot">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
            </button>
            <button className="ctrl-btn" onClick={toggleFullscreen} title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}>
              {isFullscreen
                ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/></svg>
                : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>
              }
            </button>
          </div>
        </div>
      )}

      {isConnecting && (
        <div className="stream-overlay">
          <span className="spinner" />
          {status === 'reconnecting'
            ? `Reconnecting… (${attempt.n} / ${MAX_RETRIES})`
            : 'Connecting…'}
        </div>
      )}

      {status === 'error' && (
        <div className="stream-overlay error">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          <span>{error}</span>
          <button className="ctrl-btn retry-btn" onClick={handleRetry}>↺ Retry</button>
          <a href={camera.viewerUrl} target="_blank" rel="noopener noreferrer">Open in browser ↗</a>
        </div>
      )}
    </div>
  )
}
