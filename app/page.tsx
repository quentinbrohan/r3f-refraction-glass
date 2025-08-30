"use client"

import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { useRef, useMemo } from "react"
import * as THREE from "three"
import { OrbitControls, PerspectiveCamera, Stats, useFBO } from "@react-three/drei"
import { Bloom, ChromaticAberration, DepthOfField, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import { useControls } from "leva";

// Custom shader material for the animated cube
function AnimatedCube() {
  const meshRef = useRef<THREE.Mesh>(null)

  const shaderMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor1: { value: new THREE.Color("#030303") },   // black
        uColor2: { value: new THREE.Color("#f2f2f2") },   // white
        uColor3: { value: new THREE.Color("#b0b0b0") },   // light grey
        uColor4: { value: new THREE.Color("#444444") },   // dark grey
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

      // Make the cube follow the cursor
      const { mouse } = state
      // const lerpFactor = 0.1
      const lerpFactor = 0.005
      // Smoothly interpolate (lerp) the cube's position towards the mouse
      meshRef.current.position.x += ((mouse.x * 4) - meshRef.current.position.x) * lerpFactor
      meshRef.current.position.y += ((mouse.y * 2) - meshRef.current.position.y) * lerpFactor
    }
  })

  return (
    <mesh ref={meshRef}
      material={shaderMaterial}
      position={[0, 0, -9]}
    >
      {/* <boxGeometry args={[2, 2, 2]} /> */}
      <sphereGeometry args={[5, 32, 32]} />
      {/* <meshStandardMaterial color="red" transparent opacity={0.1} /> */}
    </mesh>

  )
}

function RefractionCylinders() {
  const glassColumnsRefs = useRef<(THREE.Mesh | null)[]>([]);

  // Leva controls (optional)
  const {
    roughness,
    metalness,
    transparent,
    opacity,
    ior,
    transmission,
    thickness,
    attenuationDistance,
    attenuationColor,
    specularIntensity,
    specularColor,
    color,
    emissive,
    clearcoat,
    clearcoatRoughness,
    scaleFactor,
  } = useControls("Glass Material", {
    roughness: { value: 0.35, min: 0, max: 1 },
    metalness: { value: 0, min: 0, max: 1 },
    transparent: { value: true },
    opacity: { value: 1, min: 0, max: 1 },
    ior: { value: 1.31, min: 1, max: 2.5 },  // Specter.js value
    transmission: { value: 1, min: 0, max: 1 },
    thickness: { value: 0.4, min: 0, max: 10 },  // base value before scale
    attenuationDistance: { value: 0.1, min: 0, max: 10 }, // Specter.js 0
    attenuationColor: { value: "#ffffff" },
    specularIntensity: { value: 0, min: 0, max: 1 },
    specularColor: { value: "#ffffff" },
    color: { value: "#ffffff" },
    emissive: { value: "#000000" },
    clearcoat: { value: 0, min: 0, max: 1 },
    clearcoatRoughness: { value: 0, min: 0, max: 1 },
    scaleFactor: { value: 20, min: 0.1, max: 50 }, // tuned to cylinder height 20
  });

  const glassMaterial = useMemo(() => {
    return new THREE.MeshPhysicalMaterial({
      roughness,
      metalness,
      transparent,
      opacity,
      ior,
      transmission,
      thickness: thickness * scaleFactor,          // scaled by cylinder height
      attenuationDistance: attenuationDistance * scaleFactor, // usually 0
      attenuationColor: new THREE.Color(attenuationColor),
      specularIntensity,
      specularColor: new THREE.Color(specularColor),
      color: new THREE.Color(color),
      emissive: new THREE.Color(emissive),
      clearcoat,
      clearcoatRoughness,
      // dithering: true,
      // side: THREE.FrontSide, // avoid double blur
    });
  }, [
    roughness,
    metalness,
    transparent,
    opacity,
    ior,
    transmission,
    thickness,
    attenuationDistance,
    attenuationColor,
    specularIntensity,
    specularColor,
    color,
    emissive,
    clearcoat,
    clearcoatRoughness,
    scaleFactor,
  ]);

  const count = 16;
  // const spacing = 0.2; // horizontal spacing between cylinders
  const spacing = 0.2; // horizontal spacing between cylinders
  const height = 20;   // cylinder height

  const minX = -(count / 2)
  const maxX = count / 2

  const pos = Array.from({ length: count }).map((_, i) => [
    minX + i, // step by 1
    0,
    0,
  ])
  const radius = 0.5;

  console.log({ pos });



  return (
    <group
      rotation={[0, 0, Math.PI / 4]}
    >
      {Array.from({ length: count }).map((_, i) => (
        <mesh
          key={i}
          // position={[(i - count / 2) * spacing, 0, 0]}
          position={pos[i]}
          ref={(el) => (glassColumnsRefs.current[i] = el)}
          material={glassMaterial}
        >
          <cylinderGeometry args={[radius, radius, height, 40, 1]} />
        </mesh>
      ))}
    </group>
  );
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
        camera={{ position: [0, 0, 16], fov: 35 }} gl={{
          antialias: true,
          //  alpha: false
        }}>
        {/* <color attach="background" args={["#020202"]} /> */}
        {/* <ambientLight intensity={0.4} />
        <directionalLight position={[10, 10, 5]} intensity={1} />
        <pointLight position={[-5, 5, 5]} intensity={0.8} /> */}
        <ambientLight intensity={0.2} />
        <pointLight position={[10, 10, 10]} intensity={1} />

        <AnimatedCube />
        <RefractionCylinders />

        <OrbitControls />
        <Stats />
        <EffectComposer
          enabled={false}

        >
          <Noise opacity={0.1} />
          <ChromaticAberration offset={[0.001, 0.001]} />
          <Bloom luminanceThreshold={0} luminanceSmoothing={0.9} intensity={0.1} />
        </EffectComposer>
      </Canvas>
    </div>
  )
}
