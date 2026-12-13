import { useEffect, useRef, useState } from "react"
import { X } from "lucide-react"

const FORMATS = ["code_128", "code_39", "ean_13", "ean_8", "upc_a", "upc_e", "qr_code", "codabar", "itf"]

async function detectNative(video) {
  if (typeof window.BarcodeDetector !== "function") return ""
  const detector = new window.BarcodeDetector({ formats: FORMATS })
  const codes = await detector.detect(video)
  return codes[0]?.rawValue?.trim() || ""
}

export default function BarcodeScanner({ onDetect, onClose, title = "Scan a barcode" }) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const onDetectRef = useRef(onDetect)
  onDetectRef.current = onDetect
  const [error, setError] = useState("")
  const [manual, setManual] = useState("")

  useEffect(() => {
    let active = true
    let timer = 0
    const video = videoRef.current

    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        })
        if (!active) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        streamRef.current = stream
        if (video) {
          video.srcObject = stream
          await video.play()
        }
      } catch {
        if (active) setError("Camera access was blocked. Type the SKU instead, or allow the camera and try again.")
        return
      }

      async function tick() {
        if (!active || !videoRef.current) return
        try {
          const value = await detectNative(videoRef.current)
          if (value) {
            onDetectRef.current(value)
            return
          }
        } catch {
          /* keep scanning */
        }
        timer = window.setTimeout(tick, 280)
      }
      tick()
    }

    start()
    return () => {
      active = false
      window.clearTimeout(timer)
      streamRef.current?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  function submitManual(event) {
    event.preventDefault()
    const value = manual.trim()
    if (value) onDetect(value)
  }

  return (
    <div className="scanner-layer" role="dialog" aria-modal="true" aria-labelledby="scanner-title" onClick={(event) => event.stopPropagation()}>
      <div className="scanner-stage">
        <header className="scanner-bar">
          <h2 id="scanner-title">{title}</h2>
          <button type="button" className="icon-button" aria-label="Close scanner" onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <video ref={videoRef} className="scanner-video" playsInline muted autoPlay />
        <div className="scanner-reticle" aria-hidden="true" />
        {error ? <p className="scanner-error">{error}</p> : <p className="scanner-hint">Point the camera at a barcode or QR code.</p>}
        <form className="scanner-manual" onSubmit={submitManual}>
          <label className="sr-only" htmlFor="scanner-sku">SKU</label>
          <input id="scanner-sku" value={manual} autoComplete="off" placeholder="Or type a SKU" onChange={(event) => setManual(event.target.value)} />
          <button type="submit" className="btn btn-primary">Use SKU</button>
        </form>
      </div>
    </div>
  )
}
