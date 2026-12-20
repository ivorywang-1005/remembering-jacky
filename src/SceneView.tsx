import { Suspense, useMemo } from 'react'
import { Canvas, useLoader } from '@react-three/fiber'
import { Billboard, Html, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { MemorialEvent } from './types'

const R = 6 // distance from the viewer to the sketched figures

// Placeholder panorama: an ink-wash horizon on tinted paper, until a 360° photo is added.
function useWashTexture(tint: string, seed: string) {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 2048
    c.height = 1024
    const g = c.getContext('2d')!
    g.fillStyle = tint
    g.fillRect(0, 0, c.width, c.height)
    let s = [...seed].reduce((a, ch) => a + ch.charCodeAt(0), 7)
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
    const horizon = 560
    for (let layer = 0; layer < 3; layer++) {
      g.beginPath()
      g.moveTo(0, horizon)
      for (let x = 0; x <= c.width; x += 64) {
        const h = 40 + rnd() * (110 - layer * 30)
        g.lineTo(x, horizon - h + layer * 26)
      }
      g.lineTo(c.width, horizon)
      g.closePath()
      g.fillStyle = `rgba(31,27,22,${0.05 + layer * 0.03})`
      g.filter = 'blur(6px)'
      g.fill()
    }
    g.filter = 'none'
    g.fillStyle = 'rgba(31,27,22,0.07)'
    g.fillRect(0, horizon, c.width, c.height - horizon)
    g.strokeStyle = 'rgba(31,27,22,0.35)'
    g.lineWidth = 2
    g.beginPath()
    g.moveTo(0, horizon)
    g.lineTo(c.width, horizon)
    g.stroke()
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [tint, seed])
}

function Panorama({ ev }: { ev: MemorialEvent }) {
  const wash = useWashTexture(ev.scene!.tint, ev.id)
  return (
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[40, 64, 32]} />
      <meshBasicMaterial map={wash} side={THREE.BackSide} />
    </mesh>
  )
}

function PhotoPanorama({ url }: { url: string }) {
  const tex = useLoader(THREE.TextureLoader, url)
  tex.colorSpace = THREE.SRGBColorSpace
  return (
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[40, 64, 32]} />
      <meshBasicMaterial map={tex} side={THREE.BackSide} />
    </mesh>
  )
}

function Sprite({ url, angle, label, height = 3.4, y = -1.5 }: { url: string; angle: number; label?: string; height?: number; y?: number }) {
  const tex = useLoader(THREE.TextureLoader, url)
  tex.colorSpace = THREE.SRGBColorSpace
  const a = (angle * Math.PI) / 180
  const w = height * (360 / 420)
  const pos: [number, number, number] = [Math.sin(a) * R, y + height / 2, -Math.cos(a) * R]
  return (
    <group position={pos}>
      <Billboard>
        <mesh>
          <planeGeometry args={[w, height]} />
          <meshBasicMaterial map={tex} transparent alphaTest={0.02} />
        </mesh>
      </Billboard>
      <mesh position={[0, -height / 2 + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.7, 32]} />
        <meshBasicMaterial color="#1F1B16" transparent opacity={0.12} />
      </mesh>
      {label && (
        <Html position={[0, -height / 2 - 0.15, 0]} center className="fig-label">
          {label}
        </Html>
      )}
    </group>
  )
}

const CANDLE = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 420"><path d="M180 150C160 190 200 190 180 150Z" fill="#E7B65A"/><rect x="160" y="200" width="40" height="200" rx="4" fill="#FBF8F2" stroke="#2B2520" stroke-width="4"/></svg>')
const SEAT = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 420"><g stroke="#2B2520" stroke-width="5" fill="#FBF8F2"><path d="M70 410V170C70 130 100 110 140 110H220C260 110 290 130 290 170V410Z"/><path d="M110 115V60C110 45 125 40 145 40H215C235 40 250 45 250 60V115" fill="none"/><path d="M60 330H300V370H60Z"/></g></svg>')

export default function SceneView({ ev }: { ev: MemorialEvent }) {
  const sc = ev.scene!
  const base = import.meta.env.BASE_URL
  return (
    <Canvas camera={{ fov: 72, position: [0, 0, 0.01] }} dpr={[1, 2]} className="scene-canvas">
      <Suspense fallback={null}>
        {sc.panorama ? <PhotoPanorama url={base + sc.panorama} /> : <Panorama ev={ev} />}
        {sc.figures.map((f) => (
          <Sprite key={f.src + f.angle} url={`${base}figures/${f.src}.svg`} angle={f.angle} label={f.label} height={f.height} />
        ))}
        {sc.emptySeat && <Sprite url={SEAT} angle={4} label="his empty seat" />}
        {sc.memorial && sc.figures.length === 0 && [-14, -7, 0, 7, 14].map((a, i) => <Sprite key={a} url={CANDLE} angle={a} height={1.1 + (i % 2) * 0.3} y={-1.5} />)}
      </Suspense>
      <OrbitControls enableZoom={false} enablePan={false} rotateSpeed={-0.35} target={[0, 0, -0.01]} />
    </Canvas>
  )
}
