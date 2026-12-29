import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export interface Car3DModelParts {
  /** Nhóm gốc của xe (đáy 4 bánh chạm đúng mặt phẳng y = 0, mũi xe hướng +Z) */
  group: THREE.Group
  /** Khối thân xe tách riêng để nhún nhẹ (bobbing) khi xe chạy */
  bodyGroup: THREE.Group
  /** 4 nhóm bánh xe tách riêng để xoay quanh trục X khi xe di chuyển */
  wheels: THREE.Group[]
  /** Bán kính bánh xe theo đơn vị cục bộ (dùng tính góc quay bánh theo quãng đường) */
  wheelRadius: number
}

/**
 * Dựng mô hình xe ô tô 3D hoạt hình phong cách toy/clay bo tròn bằng Three.js.
 * Quy ước trục cục bộ:
 *   +Y: Hướng lên trời (đáy bánh xe tại y = 0)
 *   +Z: Mũi xe phía trước (đèn pha & cản trước)
 *   ±X: Hai bên thân xe
 */
export function createCar3DModel(): Car3DModelParts {
  const group = new THREE.Group()
  group.name = 'CuteOrangeCar3D'

  const bodyGroup = new THREE.Group()
  bodyGroup.name = 'CarBodyGroup'
  group.add(bodyGroup)

  // --- Bảng vật liệu chuẩn toy/clay bóng ấm ---
  const lowerBodyMat = new THREE.MeshStandardMaterial({
    color: '#F97316',
    roughness: 0.3,
    metalness: 0.08,
  })

  const cabinMat = new THREE.MeshStandardMaterial({
    color: '#EA580C',
    roughness: 0.3,
    metalness: 0.08,
  })

  const glassMat = new THREE.MeshStandardMaterial({
    color: '#7DD3FC',
    roughness: 0.15,
    metalness: 0.25,
  })

  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#CBD5E1',
    emissive: '#E0F2FE',
    emissiveIntensity: 0.25,
    roughness: 0.18,
    metalness: 0.15,
  })

  const bumperMat = new THREE.MeshStandardMaterial({
    color: '#D97706',
    roughness: 0.35,
    metalness: 0.1,
  })

  const taillightMat = new THREE.MeshStandardMaterial({
    color: '#EF4444',
    emissive: '#FCA5A5',
    emissiveIntensity: 0.3,
    roughness: 0.25,
    metalness: 0.1,
  })

  const tireMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.85,
    metalness: 0.05,
  })

  const hubcapMat = new THREE.MeshStandardMaterial({
    color: '#D4A373',
    roughness: 0.35,
    metalness: 0.15,
  })

  const spokeDotMat = new THREE.MeshStandardMaterial({
    color: '#92400E',
    roughness: 0.5,
    metalness: 0.1,
  })

  // --- 0. Bóng tiếp xúc mềm dưới gầm xe (y = 0.02) ---
  const shadowGeo = new THREE.CircleGeometry(1.75, 28)
  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#0F172A',
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  })
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat)
  shadowMesh.rotation.x = -Math.PI / 2
  shadowMesh.scale.set(0.86, 1.16, 1)
  shadowMesh.position.set(0, 0.02, 0)
  group.add(shadowMesh)

  // --- 1. Thân xe dưới & nắp capo mập bo tròn (#F97316) ---
  const lowerBodyGeo = new RoundedBoxGeometry(2.14, 0.94, 3.24, 6, 0.36)
  const lowerBody = new THREE.Mesh(lowerBodyGeo, lowerBodyMat)
  lowerBody.position.set(0, 0.86, 0)
  bodyGroup.add(lowerBody)

  // Nắp capo bầu bĩnh phía trước (+Z)
  const hoodGeo = new RoundedBoxGeometry(1.94, 0.58, 1.1, 5, 0.24)
  const hood = new THREE.Mesh(hoodGeo, lowerBodyMat)
  hood.position.set(0, 0.94, 1.14)
  bodyGroup.add(hood)

  // --- 2. Cabin & mui xe phía trên bo cong mềm (#EA580C) ---
  const cabinGeo = new RoundedBoxGeometry(1.82, 0.92, 2.02, 6, 0.36)
  const cabin = new THREE.Mesh(cabinGeo, cabinMat)
  cabin.position.set(0, 1.58, -0.22)
  bodyGroup.add(cabin)

  // --- 3. Kính chắn gió trước, sau & 2 bên hông (#7DD3FC) ---
  const frontWindshieldGeo = new RoundedBoxGeometry(1.44, 0.62, 0.14, 4, 0.06)
  const frontWindshield = new THREE.Mesh(frontWindshieldGeo, glassMat)
  frontWindshield.position.set(0, 1.58, 0.74)
  frontWindshield.rotation.x = -0.2
  bodyGroup.add(frontWindshield)

  const rearWindshieldGeo = new RoundedBoxGeometry(1.38, 0.56, 0.14, 4, 0.06)
  const rearWindshield = new THREE.Mesh(rearWindshieldGeo, glassMat)
  rearWindshield.position.set(0, 1.58, -1.17)
  rearWindshield.rotation.x = 0.18
  bodyGroup.add(rearWindshield)

  const sideWinFrontGeo = new RoundedBoxGeometry(0.12, 0.54, 0.72, 4, 0.05)
  const sideWinRearGeo = new RoundedBoxGeometry(0.12, 0.52, 0.64, 4, 0.05)
  for (const side of [-1, 1] as const) {
    const winFront = new THREE.Mesh(sideWinFrontGeo, glassMat)
    winFront.position.set(side * 0.88, 1.58, 0.2)
    bodyGroup.add(winFront)

    const winRear = new THREE.Mesh(sideWinRearGeo, glassMat)
    winRear.position.set(side * 0.88, 1.58, -0.62)
    bodyGroup.add(winRear)
  }

  // --- 4. Gương chiếu hậu 2 bên bầu dục bo tròn (#EA580C) ---
  const mirrorHeadGeo = new THREE.SphereGeometry(0.18, 20, 16)
  const mirrorStemGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.22, 12)
  for (const side of [-1, 1] as const) {
    const mirrorHead = new THREE.Mesh(mirrorHeadGeo, cabinMat)
    mirrorHead.scale.set(1.25, 0.82, 0.88)
    mirrorHead.position.set(side * 1.15, 1.32, 0.58)
    bodyGroup.add(mirrorHead)

    const stem = new THREE.Mesh(mirrorStemGeo, cabinMat)
    stem.rotation.z = Math.PI / 2
    stem.position.set(side * 0.98, 1.3, 0.58)
    bodyGroup.add(stem)
  }

  // --- 5. Đôi đèn pha trước tròn lồi (#CBD5E1 + emissive #E0F2FE) ---
  const headlightGeo = new THREE.SphereGeometry(0.24, 24, 18)
  const headlightRimGeo = new THREE.TorusGeometry(0.23, 0.045, 12, 24)
  for (const side of [-1, 1] as const) {
    const headlight = new THREE.Mesh(headlightGeo, headlightMat)
    headlight.scale.set(1, 1, 0.62)
    headlight.position.set(side * 0.66, 1.0, 1.66)
    bodyGroup.add(headlight)

    const rim = new THREE.Mesh(headlightRimGeo, cabinMat)
    rim.position.set(side * 0.66, 1.0, 1.62)
    bodyGroup.add(rim)
  }

  // --- 6. Cản trước & 2 đèn xi-nhan ngang (#D97706) ---
  const frontBumperGeo = new RoundedBoxGeometry(0.88, 0.24, 0.18, 4, 0.07)
  const frontBumper = new THREE.Mesh(frontBumperGeo, bumperMat)
  frontBumper.position.set(0, 0.66, 1.67)
  bodyGroup.add(frontBumper)

  const turnSignalGeo = new RoundedBoxGeometry(0.36, 0.15, 0.14, 3, 0.05)
  for (const side of [-1, 1] as const) {
    const signal = new THREE.Mesh(turnSignalGeo, bumperMat)
    signal.position.set(side * 0.78, 0.66, 1.64)
    bodyGroup.add(signal)
  }

  // Cản sau & đèn hậu đỏ dễ thương để nhìn đẹp khi camera bám phía sau
  const rearBumperGeo = new RoundedBoxGeometry(1.12, 0.2, 0.16, 4, 0.06)
  const rearBumper = new THREE.Mesh(rearBumperGeo, bumperMat)
  rearBumper.position.set(0, 0.64, -1.62)
  bodyGroup.add(rearBumper)

  const taillightGeo = new RoundedBoxGeometry(0.34, 0.2, 0.14, 4, 0.06)
  for (const side of [-1, 1] as const) {
    const tail = new THREE.Mesh(taillightGeo, taillightMat)
    tail.position.set(side * 0.68, 0.96, -1.61)
    bodyGroup.add(tail)
  }

  // --- 7. 4 bánh xe tách riêng để quay mượt khi xe chạy ---
  const wheelRadius = 0.48
  const tireCylGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.36, 28)
  const tireTorusGeo = new THREE.TorusGeometry(0.37, 0.115, 14, 28)
  const hubCylGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.4, 24)
  const hubDomeGeo = new THREE.SphereGeometry(0.23, 18, 14)
  const spokeDotGeo = new THREE.SphereGeometry(0.055, 10, 10)

  const wheelPositions: Array<[number, number, number]> = [
    [-1.02, wheelRadius, 0.98], // Trước phải
    [1.02, wheelRadius, 0.98], // Trước trái
    [-1.02, wheelRadius, -0.98], // Sau phải
    [1.02, wheelRadius, -0.98], // Sau trái
  ]

  const wheels: THREE.Group[] = wheelPositions.map(([wx, wy, wz], idx) => {
    const wheelGroup = new THREE.Group()
    wheelGroup.name = `CarWheel_${idx + 1}`
    wheelGroup.position.set(wx, wy, wz)

    const sideSign = wx > 0 ? 1 : -1

    // Lốp xe dày bo tròn (#334155)
    const tireCore = new THREE.Mesh(tireCylGeo, tireMat)
    tireCore.rotation.z = Math.PI / 2
    wheelGroup.add(tireCore)

    const tireEdge = new THREE.Mesh(tireTorusGeo, tireMat)
    tireEdge.rotation.y = Math.PI / 2
    tireEdge.position.x = sideSign * 0.08
    wheelGroup.add(tireEdge)

    // Mâm xe tròn vàng kem (#D4A373)
    const hub = new THREE.Mesh(hubCylGeo, hubcapMat)
    hub.rotation.z = Math.PI / 2
    wheelGroup.add(hub)

    const dome = new THREE.Mesh(hubDomeGeo, hubcapMat)
    dome.scale.set(0.36, 1, 1)
    dome.position.x = sideSign * 0.19
    wheelGroup.add(dome)

    // 2 chấm nhỏ trên mâm để nhìn rõ bánh xe đang quay tròn
    for (const angle of [0, Math.PI]) {
      const dot = new THREE.Mesh(spokeDotGeo, spokeDotMat)
      dot.position.set(
        sideSign * 0.24,
        Math.cos(angle) * 0.14,
        Math.sin(angle) * 0.14
      )
      wheelGroup.add(dot)
    }

    group.add(wheelGroup)
    return wheelGroup
  })

  // Tắt frustumCulled để Three.js không cắt nhầm mesh khi zoom gần hoặc nghiêng 3D trên MapLibre
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.frustumCulled = false
    }
  })

  return {
    group,
    bodyGroup,
    wheels,
    wheelRadius,
  }
}
