'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'

const treatmentOptions = ['braces', 'aligners'] as const

type TreatmentOption = (typeof treatmentOptions)[number]

type StageMovement = {
  tooth: string
  translation_mm: [number, number, number]
  rotation_deg: [number, number, number]
  intrusion_mm: number
  extrusion_mm: number
  active: boolean
}

const fdiNotation = (index: number) => {
  const brackets = [11, 12, 13, 14, 15, 16, 17, 18, 21, 22, 23, 24, 25, 26, 27, 28]
  return brackets[index % brackets.length].toString()
}

const buildStageMovements = (treatment: TreatmentOption, stage: number): StageMovement[] => {
  const stageFactor = stage / 8
  return Array.from({ length: 16 }, (_, i) => {
    const motion = treatment === 'braces' ? 0.08 : 0.14
    const translation = [
      Number((Math.sin((i + stage) / 3) * motion * stageFactor).toFixed(3)),
      Number((Math.cos((i + stage) / 5) * motion * 0.5 * stageFactor).toFixed(3)),
      Number((Math.sin((i + stage) / 4) * motion * 0.6 * stageFactor).toFixed(3)),
    ] as [number, number, number]

    return {
      tooth: fdiNotation(i),
      translation_mm: translation,
      rotation_deg: [Number((Math.sin((i + stage) / 2) * 1.2).toFixed(2)), 0, 0],
      intrusion_mm: Number((Math.abs(Math.sin(i + stage)) * 0.02 * stageFactor).toFixed(3)),
      extrusion_mm: Number((Math.abs(Math.cos(i + stage)) * 0.015 * stageFactor).toFixed(3)),
      active: Math.abs(translation[0]) > 0.04 || Math.abs(translation[1]) > 0.04 || Math.abs(translation[2]) > 0.04,
    }
  })
}

const buildStageSummary = (treatment: TreatmentOption, stage: number) => {
  return treatment === 'braces'
    ? `Continuous archwire progression with gentle root control for stage ${stage}.`
    : `Discrete aligner stage ${stage} with stepwise safe movements.`
}

export default function ViewerPage() {
  const canvasRef = useRef<HTMLDivElement | null>(null)
  const [treatment, setTreatment] = useState<TreatmentOption>('aligners')
  const [stage, setStage] = useState(1)
  const [exportStatus, setExportStatus] = useState('')

  const stageMovements = useMemo(() => buildStageMovements(treatment, stage), [treatment, stage])
  const activeTeeth = useMemo(() => stageMovements.filter(m => m.active).map(m => m.tooth), [stageMovements])
  const summaryText = useMemo(() => buildStageSummary(treatment, stage), [treatment, stage])

  useEffect(() => {
    if (!canvasRef.current) return

    const width = canvasRef.current.clientWidth
    const height = canvasRef.current.clientHeight
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(52, width / height, 0.1, 1000)
    camera.position.set(0, 0.9, 3.5)

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(width, height)
    renderer.setPixelRatio(window.devicePixelRatio)
    canvasRef.current.innerHTML = ''
    canvasRef.current.appendChild(renderer.domElement)

    scene.add(new THREE.AmbientLight(0xffffff, 0.78))
    const directional = new THREE.DirectionalLight(0xffffff, 0.6)
    directional.position.set(6, 8, 5)
    scene.add(directional)

    const buildArch = (archOffsetY: number, startIndex: number) => {
      const archGroup = new THREE.Group()
      for (let i = 0; i < 8; i++) {
        const toothIndex = startIndex + i
        const movement = stageMovements[toothIndex]
        const material = new THREE.MeshStandardMaterial({
          color: activeTeeth.includes(movement.tooth) ? 0xffb56b : 0xe5f6ff,
          metalness: 0.18,
          roughness: 0.35,
        })
        const geometry = new THREE.BoxGeometry(0.18, 0.28, 0.16)
        const tooth = new THREE.Mesh(geometry, material)
        const angle = ((i - 3.5) / 7) * Math.PI * 0.7
        const radius = 1.05
        tooth.position.set(
          Math.sin(angle) * radius + movement.translation_mm[0],
          archOffsetY + movement.translation_mm[1],
          Math.cos(angle) * radius + movement.translation_mm[2]
        )
        tooth.rotation.y = angle
        archGroup.add(tooth)

        if (movement.active) {
          const arrowMaterial = new THREE.LineBasicMaterial({ color: 0x7fd1ff })
          const arrowGeometry = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(tooth.position.x, tooth.position.y + 0.1, tooth.position.z),
            new THREE.Vector3(
              tooth.position.x + movement.translation_mm[0] * 1.5,
              tooth.position.y + 0.1 + movement.translation_mm[1],
              tooth.position.z + movement.translation_mm[2] * 1.5
            ),
          ])
          archGroup.add(new THREE.Line(arrowGeometry, arrowMaterial))
        }
      }
      return archGroup
    }

    scene.add(buildArch(0.14, 0))
    scene.add(buildArch(-0.8, 8))

    const wireColor = treatment === 'braces' ? 0xffc870 : 0x7fe8ff
    const wire = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-1.05, 0.2, 1.05),
        new THREE.Vector3(-0.25, 0.1, 0.12),
        new THREE.Vector3(0.25, 0.12, -0.12),
        new THREE.Vector3(1.05, 0.18, -1.05),
      ]),
      new THREE.LineBasicMaterial({ color: wireColor, linewidth: 2 })
    )
    scene.add(wire)

    const controls = { rotation: 0 }
    const animate = () => {
      controls.rotation += 0.003
      scene.rotation.y = controls.rotation
      renderer.render(scene, camera)
      requestAnimationFrame(animate)
    }
    animate()

    const handleResize = () => {
      if (!canvasRef.current) return
      const newWidth = canvasRef.current.clientWidth
      const newHeight = canvasRef.current.clientHeight
      renderer.setSize(newWidth, newHeight)
      camera.aspect = newWidth / newHeight
      camera.updateProjectionMatrix()
    }

    window.addEventListener('resize', handleResize)
    return () => {
      window.removeEventListener('resize', handleResize)
      renderer.dispose()
      scene.clear()
    }
  }, [treatment, stage, stageMovements, activeTeeth])

  const downloadTextFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.click()
    URL.revokeObjectURL(url)
    setExportStatus(`Downloaded ${filename}`)
  }

  const handleExport = (format: 'stl' | 'obj') => {
    const label = treatment === 'braces' ? 'BracesStage' : 'AlignerStage'
    const content = `# Mock ${label} ${format.toUpperCase()}\n# Stage ${stage}\n# Active teeth: ${activeTeeth.join(', ')}`
    downloadTextFile(`${label}_${stage}.${format}`, content)
  }

  return (
    <main className="page-shell">
      <section className="card">
        <h1>3D Treatment Simulation</h1>
        <p>Interactive stage-by-stage simulation with treatment-type toggles, active tooth highlights, and motion vectors.</p>
        <div className="viewer-controls">
          <div className="toggle-group">
            {treatmentOptions.map(option => (
              <button
                key={option}
                className={`button secondary ${treatment === option ? 'active' : ''}`}
                onClick={() => setTreatment(option)}
              >
                {option === 'braces' ? 'Braces' : 'Aligners'}
              </button>
            ))}
          </div>
          <div className="slider-row">
            <label>Stage {stage}</label>
            <input type="range" min="1" max="8" value={stage} onChange={e => setStage(Number(e.target.value))} />
          </div>
        </div>
      </section>

      <section className="card viewer-card">
        <div ref={canvasRef} className="viewer-canvas" />
      </section>

      <section className="card">
        <div className="stage-summary">
          <div>
            <h2>Stage Summary</h2>
            <p>{summaryText}</p>
          </div>
          <div>
            <p><strong>Active teeth:</strong> {activeTeeth.length} / 16</p>
            <p><strong>Highlighted teeth:</strong> {activeTeeth.slice(0, 6).join(', ')}{activeTeeth.length > 6 ? ', ...' : ''}</p>
          </div>
        </div>
      </section>

      <section className="card">
        <h2>Movement Vector Details</h2>
        <div className="vectors-grid">
          {stageMovements.map(movement => (
            <div key={movement.tooth} className={`vector-item ${movement.active ? 'active-tooth' : ''}`}>
              <strong>Tooth {movement.tooth}</strong>
              <span>Δx {movement.translation_mm[0].toFixed(3)}</span>
              <span>Δy {movement.translation_mm[1].toFixed(3)}</span>
              <span>Δz {movement.translation_mm[2].toFixed(3)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Export 3D Stage Model</h2>
        <div className="hero-actions">
          <button className="button primary" onClick={() => handleExport('stl')}>Export STL</button>
          <button className="button secondary" onClick={() => handleExport('obj')}>Export OBJ</button>
        </div>
        <div className="status-chip">{exportStatus || 'Export the current stage model for review.'}</div>
      </section>
    </main>
  )
}
