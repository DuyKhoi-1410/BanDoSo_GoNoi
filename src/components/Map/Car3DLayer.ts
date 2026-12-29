import {
  type CustomLayerInterface,
  type CustomRenderMethodInput,
  type Map as MapLibreMap,
  MercatorCoordinate,
} from 'maplibre-gl'
import * as THREE from 'three'
import type { TravelMode } from '../../utils/routing'
import { type Car3DModelParts, createCar3DModel } from './car3dModel'

interface PathSegment {
  start: [number, number]
  end: [number, number]
  cumStartMeters: number
  lengthMeters: number
  bearingRad: number
}

interface LocalPoint {
  x: number // East meters from route origin
  y: number // North meters from route origin
}

export interface Car3DPositionState {
  lng: number
  lat: number
  bearingDeg: number
}

const EARTH_RADIUS_M = 6_371_000
const CIRCLE_SEGMENTS = 10

function computeMetersAndBearing(
  start: [number, number],
  end: [number, number]
): { lengthMeters: number; bearingRad: number } {
  const lat1 = (start[1] * Math.PI) / 180
  const lat2 = (end[1] * Math.PI) / 180
  const dLat = lat2 - lat1
  const dLng = ((end[0] - start[0]) * Math.PI) / 180
  const avgLat = (lat1 + lat2) * 0.5

  const eastM = dLng * Math.cos(avgLat) * EARTH_RADIUS_M
  const northM = dLat * EARTH_RADIUS_M
  const lengthMeters = Math.hypot(eastM, northM)
  const bearingRad = Math.atan2(eastM, northM)
  return { lengthMeters, bearingRad }
}

function lerpAngleRad(from: number, to: number, alpha: number): number {
  let diff = (to - from) % (Math.PI * 2)
  if (diff > Math.PI) diff -= Math.PI * 2
  if (diff < -Math.PI) diff += Math.PI * 2
  return from + diff * alpha
}

/**
 * Tạo hình học dải tuyến đường (ribbon) có đầu tròn & góc bo tròn mượt
 * trong hệ tọa độ mét cục bộ (East = +X, North = +Y, Z = 0).
 */
function buildRouteRibbonGeometry(points: LocalPoint[], halfWidth: number): THREE.BufferGeometry {
  const positions: number[] = []

  // Vẽ hình chữ nhật cho từng đoạn đường
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]
    const b = points[i + 1]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = Math.hypot(dx, dy)
    if (len < 1e-4) continue

    const nx = (-dy / len) * halfWidth
    const ny = (dx / len) * halfWidth

    const ax1 = a.x + nx
    const ay1 = a.y + ny
    const ax2 = a.x - nx
    const ay2 = a.y - ny
    const bx1 = b.x + nx
    const by1 = b.y + ny
    const bx2 = b.x - nx
    const by2 = b.y - ny

    positions.push(
      ax1, ay1, 0,
      ax2, ay2, 0,
      bx1, by1, 0,
      bx1, by1, 0,
      ax2, ay2, 0,
      bx2, by2, 0
    )
  }

  // Bo tròn đầu mút & các điểm rẽ gấp
  for (let i = 0; i < points.length; i++) {
    const p = points[i]
    for (let s = 0; s < CIRCLE_SEGMENTS; s++) {
      const a0 = (s / CIRCLE_SEGMENTS) * Math.PI * 2
      const a1 = ((s + 1) / CIRCLE_SEGMENTS) * Math.PI * 2
      positions.push(
        p.x, p.y, 0,
        p.x + Math.cos(a0) * halfWidth, p.y + Math.sin(a0) * halfWidth, 0,
        p.x + Math.cos(a1) * halfWidth, p.y + Math.sin(a1) * halfWidth, 0
      )
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  return geometry
}

/**
 * Custom WebGL Layer (MapLibre GL JS + Three.js):
 * - Pass 1: Vẽ tuyến đường chỉ đường màu xanh đậm có viền sắc nét trực tiếp bằng WebGL (không phụ thuộc GeoJSON Worker).
 * - Pass 2: Vẽ mô hình xe ô tô 3D hoạt hình chạy mượt trên tuyến, xoay đúng hướng rẽ và quay 4 bánh.
 */
export class Car3DLayer implements CustomLayerInterface {
  readonly id = 'car-3d-tour-layer'
  readonly type = 'custom' as const
  readonly renderingMode = '3d' as const

  private map: MapLibreMap | null = null
  private renderer: THREE.WebGLRenderer | null = null

  // Scene 1: Tuyến đường đậm (render nằm sát mặt bản đồ dưới bánh xe)
  private routeScene: THREE.Scene
  private routeCamera: THREE.Camera
  private routeBorderMesh: THREE.Mesh | null = null
  private routeCoreMesh: THREE.Mesh | null = null
  private routeBorderMat: THREE.MeshBasicMaterial
  private routeCoreMat: THREE.MeshBasicMaterial
  private routeOriginLng = 108.202
  private routeOriginLat = 15.84
  private routeLocalPoints: LocalPoint[] = []
  private lastRouteBuiltZoom = -1

  // Scene 2: Mô hình xe ô tô 3D (render nằm trên tuyến đường với depth test thật)
  private carScene: THREE.Scene
  private carCamera: THREE.Camera
  private carParts: Car3DModelParts

  private visible = false
  private showCar = true
  private playing = false
  private followCamera = false
  private loopPath = false
  private routeMode: TravelMode = 'driving'

  private segments: PathSegment[] = []
  private totalLengthMeters = 0
  private traveledMeters = 0
  private currentLng = 108.202
  private currentLat = 15.84
  private currentBearingRad = Math.PI / 2

  private lastFrameTimeMs: number | null = null
  private lastCameraSyncMs = 0
  private bobPhase = 0
  private speedMetersPerSec = 260

  // Reusable math matrices cho 60fps
  private readonly mapMatrix = new THREE.Matrix4()
  private readonly routeModelMatrix = new THREE.Matrix4()
  private readonly carModelMatrix = new THREE.Matrix4()
  private readonly rotXMatrix = new THREE.Matrix4().makeRotationAxis(
    new THREE.Vector3(1, 0, 0),
    Math.PI / 2
  )
  private readonly rotZMatrix = new THREE.Matrix4()
  private readonly scaleVec = new THREE.Vector3()
  private readonly zAxis = new THREE.Vector3(0, 0, 1)

  constructor() {
    // Khởi tạo scene tuyến đường
    this.routeScene = new THREE.Scene()
    this.routeCamera = new THREE.Camera()

    this.routeBorderMat = new THREE.MeshBasicMaterial({
      color: '#180E73',
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
    })
    this.routeCoreMat = new THREE.MeshBasicMaterial({
      color: '#3B1AF5',
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
    })

    // Khởi tạo scene xe 3D
    this.carScene = new THREE.Scene()
    this.carCamera = new THREE.Camera()

    const ambient = new THREE.AmbientLight(0xffffff, 1.2)
    this.carScene.add(ambient)

    const hemi = new THREE.HemisphereLight(0xfff7ed, 0x334155, 0.7)
    this.carScene.add(hemi)

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.75)
    keyLight.position.set(1.8, 2.2, 2.8).normalize()
    this.carScene.add(keyLight)

    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 0.7)
    rimLight.position.set(-1.6, 1.5, -1.8).normalize()
    this.carScene.add(rimLight)

    this.carParts = createCar3DModel()
    this.carScene.add(this.carParts.group)
  }

  onAdd(map: MapLibreMap, gl: WebGL2RenderingContext): void {
    this.map = map
    this.renderer = new THREE.WebGLRenderer({
      canvas: map.getCanvas(),
      context: gl,
      antialias: true,
    })
    this.renderer.autoClear = false
  }

  onRemove(): void {
    this.disposeRouteMeshes()
    this.routeBorderMat.dispose()
    this.routeCoreMat.dispose()

    this.carScene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose()
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose())
        } else {
          obj.material.dispose()
        }
      }
    })
    this.renderer?.dispose()
    this.renderer = null
    this.map = null
  }

  private disposeRouteMeshes(): void {
    if (this.routeBorderMesh) {
      this.routeScene.remove(this.routeBorderMesh)
      this.routeBorderMesh.geometry.dispose()
      this.routeBorderMesh = null
    }
    if (this.routeCoreMesh) {
      this.routeScene.remove(this.routeCoreMesh)
      this.routeCoreMesh.geometry.dispose()
      this.routeCoreMesh = null
    }
  }

  private rebuildRouteMeshes(zoom: number): void {
    this.disposeRouteMeshes()
    if (this.routeLocalPoints.length < 2) return

    // Tính số mét tương ứng 1 pixel CSS ở mức zoom hiện tại để đường luôn dày đậm đồng nhất
    const latRad = (this.routeOriginLat * Math.PI) / 180
    const metersPerCssPx = (78271.51696 * Math.cos(latRad)) / Math.pow(2, zoom)

    const borderHalfWidth = Math.max(2.5, metersPerCssPx * 6.5) // viền tổng ~13px
    const coreHalfWidth = Math.max(1.6, metersPerCssPx * 4.4) // lõi xanh đậm tổng ~8.8px

    const borderGeo = buildRouteRibbonGeometry(this.routeLocalPoints, borderHalfWidth)
    const coreGeo = buildRouteRibbonGeometry(this.routeLocalPoints, coreHalfWidth)

    this.routeBorderMesh = new THREE.Mesh(borderGeo, this.routeBorderMat)
    this.routeBorderMesh.frustumCulled = false
    this.routeBorderMesh.renderOrder = 1

    this.routeCoreMesh = new THREE.Mesh(coreGeo, this.routeCoreMat)
    this.routeCoreMesh.frustumCulled = false
    this.routeCoreMesh.renderOrder = 2

    this.routeScene.add(this.routeBorderMesh)
    this.routeScene.add(this.routeCoreMesh)
    this.lastRouteBuiltZoom = zoom
  }

  setVisible(visible: boolean): void {
    this.visible = visible
    if (!visible) {
      this.lastFrameTimeMs = null
    }
    this.map?.triggerRepaint()
  }

  setShowCar(show: boolean): void {
    this.showCar = show
    this.map?.triggerRepaint()
  }

  setRouteMode(mode: TravelMode): void {
    this.routeMode = mode
    if (mode === 'foot') {
      this.routeBorderMat.color.set('#064E3B')
      this.routeCoreMat.color.set('#16A34A')
    } else {
      // Màu xanh tím đậm nổi bật giống ảnh mẫu Google Maps
      this.routeBorderMat.color.set('#180E73')
      this.routeCoreMat.color.set('#3B1AF5')
    }
    this.map?.triggerRepaint()
  }

  setPlaying(playing: boolean): void {
    this.playing = playing
    this.lastFrameTimeMs = null
    this.map?.triggerRepaint()
  }

  replay(): void {
    if (this.segments.length === 0) return
    this.traveledMeters = 0
    this.currentLng = this.segments[0].start[0]
    this.currentLat = this.segments[0].start[1]
    this.currentBearingRad = this.segments[0].bearingRad
    this.lastFrameTimeMs = null
    this.playing = true
    this.map?.triggerRepaint()
  }

  setFollowCamera(follow: boolean): void {
    this.followCamera = follow
    if (follow && this.map && this.visible && this.showCar) {
      this.map.easeTo({
        center: [this.currentLng, this.currentLat],
        zoom: 16,
        pitch: 50,
        duration: 850,
        essential: true,
      })
    }
  }

  setPath(
    coordinates: [number, number][],
    options?: { loop?: boolean; speedMps?: number; mode?: TravelMode }
  ): void {
    if (options?.mode) {
      this.setRouteMode(options.mode)
    }

    const nextSegments: PathSegment[] = []
    let total = 0

    for (let i = 0; i < coordinates.length - 1; i++) {
      const start = coordinates[i]
      const end = coordinates[i + 1]
      const { lengthMeters, bearingRad } = computeMetersAndBearing(start, end)
      if (lengthMeters < 0.2) continue

      nextSegments.push({
        start,
        end,
        cumStartMeters: total,
        lengthMeters,
        bearingRad,
      })
      total += lengthMeters
    }

    this.segments = nextSegments
    this.totalLengthMeters = total
    this.traveledMeters = 0
    this.lastFrameTimeMs = null
    this.loopPath = options?.loop ?? false

    // Chuyển toàn bộ tọa độ tuyến sang hệ mét cục bộ quanh điểm giữa tuyến để không lệch float32
    if (coordinates.length >= 2) {
      const mid = coordinates[Math.floor(coordinates.length / 2)]
      this.routeOriginLng = mid[0]
      this.routeOriginLat = mid[1]
      const cosLat = Math.cos((this.routeOriginLat * Math.PI) / 180)
      const degToRad = Math.PI / 180

      const localPts: LocalPoint[] = []
      for (const [lng, lat] of coordinates) {
        const x = (lng - this.routeOriginLng) * degToRad * cosLat * EARTH_RADIUS_M
        const y = (lat - this.routeOriginLat) * degToRad * EARTH_RADIUS_M
        const prev = localPts[localPts.length - 1]
        if (!prev || Math.hypot(x - prev.x, y - prev.y) >= 0.5) {
          localPts.push({ x, y })
        }
      }
      this.routeLocalPoints = localPts
      this.lastRouteBuiltZoom = -1
    } else {
      this.routeLocalPoints = []
      this.disposeRouteMeshes()
    }

    if (options?.speedMps) {
      this.speedMetersPerSec = options.speedMps
    } else if (total > 0) {
      this.speedMetersPerSec = Math.min(3500, Math.max(260, total / 8))
    }

    if (nextSegments.length > 0) {
      this.currentLng = nextSegments[0].start[0]
      this.currentLat = nextSegments[0].start[1]
      this.currentBearingRad = nextSegments[0].bearingRad
    } else if (coordinates.length === 1) {
      this.currentLng = coordinates[0][0]
      this.currentLat = coordinates[0][1]
    }

    this.map?.triggerRepaint()
  }

  getCurrentPosition(): Car3DPositionState {
    return {
      lng: this.currentLng,
      lat: this.currentLat,
      bearingDeg: ((this.currentBearingRad * 180) / Math.PI + 360) % 360,
    }
  }

  private sampleAlongPath(distanceMeters: number): {
    lng: number
    lat: number
    bearingRad: number
  } | null {
    if (this.segments.length === 0) return null

    const clamped = Math.min(this.totalLengthMeters, Math.max(0, distanceMeters))
    let lo = 0
    let hi = this.segments.length - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (this.segments[mid].cumStartMeters <= clamped) {
        lo = mid
      } else {
        hi = mid - 1
      }
    }

    const seg = this.segments[lo]
    const t =
      seg.lengthMeters > 0
        ? Math.min(1, Math.max(0, (clamped - seg.cumStartMeters) / seg.lengthMeters))
        : 0

    return {
      lng: seg.start[0] + (seg.end[0] - seg.start[0]) * t,
      lat: seg.start[1] + (seg.end[1] - seg.start[1]) * t,
      bearingRad: seg.bearingRad,
    }
  }

  render(gl: WebGL2RenderingContext, options: CustomRenderMethodInput): void {
    if (!this.visible || !this.renderer || !this.map) return

    const zoom = this.map.getZoom()
    this.mapMatrix.fromArray(options.defaultProjectionData.mainMatrix)

    // --- PASS 1: Vẽ đường chỉ đường xanh đậm sắc nét trực tiếp bằng WebGL ---
    if (this.routeLocalPoints.length >= 2) {
      if (Math.abs(zoom - this.lastRouteBuiltZoom) > 0.08 || !this.routeCoreMesh) {
        this.rebuildRouteMeshes(zoom)
      }

      const originMerc = MercatorCoordinate.fromLngLat(
        [this.routeOriginLng, this.routeOriginLat],
        0
      )
      const originMeterScale = originMerc.meterInMercatorCoordinateUnits()
      this.scaleVec.set(originMeterScale, -originMeterScale, originMeterScale)
      this.routeModelMatrix
        .makeTranslation(originMerc.x, originMerc.y, originMerc.z ?? 0)
        .scale(this.scaleVec)

      this.routeCamera.projectionMatrix.copy(this.mapMatrix).multiply(this.routeModelMatrix)
      this.renderer.resetState()
      this.renderer.render(this.routeScene, this.routeCamera)
    }

    if (!this.showCar) return

    // --- Cập nhật chuyển động xe ô tô 3D ---
    const now = performance.now()
    let deltaSec = 0
    if (this.playing && this.segments.length > 0 && this.totalLengthMeters > 0) {
      if (this.lastFrameTimeMs !== null) {
        deltaSec = Math.min(0.08, Math.max(0, (now - this.lastFrameTimeMs) / 1000))
      }
      this.lastFrameTimeMs = now

      const stepMeters = this.speedMetersPerSec * deltaSec
      this.traveledMeters += stepMeters

      if (this.traveledMeters >= this.totalLengthMeters) {
        if (this.loopPath) {
          this.traveledMeters = this.traveledMeters % this.totalLengthMeters
        } else {
          this.traveledMeters = this.totalLengthMeters
          const endSample = this.sampleAlongPath(this.totalLengthMeters)
          if (endSample) {
            this.currentLng = endSample.lng
            this.currentLat = endSample.lat
            this.currentBearingRad = endSample.bearingRad
          }
          this.playing = false
          this.lastFrameTimeMs = null
          this.carParts.bodyGroup.position.y = 0
          this.carParts.bodyGroup.rotation.z = 0
        }
      }

      if (this.playing) {
        const sampled = this.sampleAlongPath(this.traveledMeters)
        if (sampled) {
          this.currentLng = sampled.lng
          this.currentLat = sampled.lat
          this.currentBearingRad = lerpAngleRad(
            this.currentBearingRad,
            sampled.bearingRad,
            Math.min(1, deltaSec * 9 + 0.12)
          )
        }

        const wheelSpinRad = deltaSec * 14
        for (const wheel of this.carParts.wheels) {
          wheel.rotation.x += wheelSpinRad
        }

        this.bobPhase += deltaSec * 13
        this.carParts.bodyGroup.position.y = Math.abs(Math.sin(this.bobPhase)) * 0.055
        this.carParts.bodyGroup.rotation.z = Math.sin(this.bobPhase * 0.5) * 0.025

        if (this.followCamera && now - this.lastCameraSyncMs > 40) {
          this.lastCameraSyncMs = now
          this.map.jumpTo({
            center: [this.currentLng, this.currentLat],
            pitch: 50,
          })
        }
      }
    } else {
      this.lastFrameTimeMs = null
      this.carParts.bodyGroup.position.y = 0
      this.carParts.bodyGroup.rotation.z = 0
    }

    // --- PASS 2: Vẽ mô hình xe 3D nổi rõ phía trên đường xanh ---
    const carMerc = MercatorCoordinate.fromLngLat([this.currentLng, this.currentLat], 0)
    const meterInMercator = carMerc.meterInMercatorCoordinateUnits()
    const baseMetersPerUnit = 21
    const zoomAdapt = Math.min(28, Math.max(1.0, Math.pow(2, (16 - zoom) * 0.85)))
    const carScale = meterInMercator * baseMetersPerUnit * zoomAdapt

    this.rotZMatrix.makeRotationAxis(this.zAxis, Math.PI - this.currentBearingRad)
    this.scaleVec.set(carScale, -carScale, carScale)

    this.carModelMatrix
      .makeTranslation(carMerc.x, carMerc.y, carMerc.z ?? 0)
      .scale(this.scaleVec)
      .multiply(this.rotZMatrix)
      .multiply(this.rotXMatrix)

    this.carCamera.projectionMatrix.copy(this.mapMatrix).multiply(this.carModelMatrix)

    gl.clear(gl.DEPTH_BUFFER_BIT)
    this.renderer.resetState()
    this.renderer.render(this.carScene, this.carCamera)

    if (this.playing && this.segments.length > 0 && this.routeMode === 'driving') {
      this.map.triggerRepaint()
    }
  }
}
