import { useEffect, useRef, useState } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import type { Project } from "../model/types"
import { buildScene, disposeGroup } from "./buildScene"

interface Ctx {
  scene: THREE.Scene
  fit: (bounds: ReturnType<typeof buildScene>["bounds"]) => void
  group: THREE.Group | null
  built: Project | null
}

// THREE.Color can't parse oklch(), so let a canvas resolve the CSS value to sRGB.
function backgroundColor(): THREE.Color {
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--background").trim()
  try {
    const g = document.createElement("canvas").getContext("2d")
    if (g && raw) {
      g.fillStyle = "#010203"
      g.fillStyle = raw
      if (g.fillStyle !== "#010203") {
        g.fillRect(0, 0, 1, 1)
        const [r, gr, b] = g.getImageData(0, 0, 1, 1).data
        return new THREE.Color().setRGB(r / 255, gr / 255, b / 255)
      }
    }
  } catch {
    /* fall back below */
  }
  return new THREE.Color(document.documentElement.classList.contains("dark") ? "#242424" : "#ffffff")
}

export default function Scene3D({ project }: { project: Project }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const ctxRef = useRef<Ctx | null>(null)
  const projectRef = useRef(project)
  projectRef.current = project
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true })
    } catch {
      setFailed(true)
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.domElement.style.display = "block"
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.background = backgroundColor()
    scene.add(new THREE.HemisphereLight(0xffffff, 0x888899, 1.2))
    const sun = new THREE.DirectionalLight(0xffffff, 1.5)
    sun.position.set(5, 10, 7)
    scene.add(sun)

    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1000)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.maxPolarAngle = Math.PI / 2 - 0.02

    const ctx: Ctx = {
      scene,
      group: null,
      built: null,
      fit: (bounds) => {
        const min = bounds ? { x: bounds.min.x / 100, z: bounds.min.y / 100 } : { x: 0, z: 0 }
        const max = bounds ? { x: bounds.max.x / 100, z: bounds.max.y / 100 } : { x: 10, z: 10 }
        const center = new THREE.Vector3((min.x + max.x) / 2, 0, (min.z + max.z) / 2)
        const size = Math.max(max.x - min.x, max.z - min.z, 1)
        camera.position.set(center.x + size, size * 0.9, center.z + size)
        controls.target.copy(center)
        controls.update()
      },
    }
    ctxRef.current = ctx
    const first = rebuild(ctx, projectRef.current)
    ctx.fit(first)

    const resize = () => {
      const w = host.clientWidth
      const h = host.clientHeight
      if (!w || !h) return
      renderer.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    resize()
    let ro: ResizeObserver | undefined
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(resize)
      ro.observe(host)
    }

    const mo = new MutationObserver(() => {
      scene.background = backgroundColor()
    })
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })

    let raf = 0
    const loop = () => {
      raf = requestAnimationFrame(loop)
      controls.update()
      renderer.render(scene, camera)
    }
    loop()

    return () => {
      cancelAnimationFrame(raf)
      ro?.disconnect()
      mo.disconnect()
      controls.dispose()
      if (ctx.group) {
        scene.remove(ctx.group)
        disposeGroup(ctx.group)
      }
      renderer.dispose()
      renderer.domElement.remove()
      ctxRef.current = null
    }
  }, [])

  useEffect(() => {
    const ctx = ctxRef.current
    if (ctx && ctx.built !== project) rebuild(ctx, project)
  }, [project])

  if (failed) return <p role="alert" className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted-foreground">3D view isn't available on this device</p>
  return <div ref={hostRef} className="absolute inset-0" />
}

function rebuild(ctx: Ctx, project: Project) {
  if (ctx.group) {
    ctx.scene.remove(ctx.group)
    disposeGroup(ctx.group)
  }
  const { group, bounds } = buildScene(project)
  ctx.built = project
  ctx.scene.add(group)
  ctx.group = group
  return bounds
}
