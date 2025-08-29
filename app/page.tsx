"use client"

import { Canvas, useFrame } from "@react-three/fiber"
import { useRef, useMemo } from "react"
import * as THREE from "three"
import { OrbitControls } from "@react-three/drei"

// Custom shader material for the animated cube
function AnimatedCube() {
  const meshRef = useRef<THREE.Mesh>(null)

  const shaderMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor1: { value: new THREE.Color("#ff6b6b") },
        uColor2: { value: new THREE.Color("#4ecdc4") },
        uColor3: { value: new THREE.Color("#45b7d1") },
        uColor4: { value: new THREE.Color("#96ceb4") },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor1;
        uniform vec3 uColor2;
        uniform vec3 uColor3;
        uniform vec3 uColor4;
        varying vec2 vUv;

        float random(vec2 st) {
          return fract(sin(dot(st.xy, vec2(12.9898,78.233))) * 43758.5453123);
        }

        float wave(vec2 st, float freq, float amp, float speed) {
          return sin(st.x * freq + uTime * speed) * amp;
        }

        void main() {
          vec2 st = vUv * 10.0;
          float horizontal = wave(st, 4.0, 0.25, 1.0);
          float diagonal   = wave(st + vec2(1.0), 2.0, 0.25, 1.5);
          float radial     = sin(length(st - 0.5) * 12.0 - uTime * 2.0) * 0.2;

          float mixFactor = (horizontal + diagonal + radial) * 0.5 + 0.5;

          vec3 color = mix(uColor1, uColor2, mixFactor);
          color = mix(color, uColor3, smoothstep(0.2, 0.8, mixFactor));
          color = mix(color, uColor4, smoothstep(0.5, 1.0, mixFactor));

          gl_FragColor = vec4(color, 1.0);
        }
      `,
    })
  }, [])

  useFrame((state) => {
    if (meshRef.current) {
      shaderMaterial.uniforms.uTime.value = state.clock.elapsedTime
    }
  })

  return (
    <mesh ref={meshRef} material={shaderMaterial} position={[0, 0, 0]}>
      <boxGeometry args={[2, 2, 2]} />
    </mesh>
  )
}

function RefractionCylinders() {
  const glassColumnsRefs = useRef<(THREE.Mesh | null)[]>([])
  const thick = 0.1

  const glassMaterial = useMemo(() => {
    return new THREE.MeshPhysicalMaterial({
      transmission: 1.0,
      thickness: 0.5,
      roughness: 0,
      metalness: 0,
      clearcoat: 1.0,
      clearcoatRoughness: 0,
      ior: 1.5,
      transparent: true,
      opacity: 0.8,
    })
  }, [])

  return (
    <group>
      {new Array(100).fill(null).map((_, i) => (
        <mesh
          key={i}
          position={[(i - 50) * thick * 2, 0, 5]}
          ref={(el) => (glassColumnsRefs.current[i] = el)}
          material={glassMaterial}
        >
          <cylinderGeometry args={[thick, thick, 140, 40]} />
        </mesh>
      ))}
    </group>
  )
}

export default function RaycastEffect() {
  return (
    <div className="w-screen h-screen bg-white"
    style={{
      height: '100vh',
    }}
    >
      <Canvas
      // className="w-screen h-screen"
      camera={{ position: [0, 0, 8], fov: 50 }} gl={{ antialias: true,
      //  alpha: false
        }}>
        <ambientLight intensity={0.4} />
        <directionalLight position={[10, 10, 5]} intensity={1} />
        <pointLight position={[-5, 5, 5]} intensity={0.8} />

        <AnimatedCube />
        <RefractionCylinders />

        <OrbitControls />
      </Canvas>
    </div>
  )
}
