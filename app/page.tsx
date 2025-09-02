"use client"

import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { useRef, useMemo } from "react"
import * as THREE from "three"
import { MeshTransmissionMaterial, MeshTransmissionMaterialProps, OrbitControls, PerspectiveCamera, Stats, Text, useFBO } from "@react-three/drei"
import { Bloom, BrightnessContrast, ChromaticAberration, DepthOfField, EffectComposer, HueSaturation, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import { folder, useControls } from "leva";
import { useGLTF } from '@react-three/drei'
import { GLTF } from 'three-stdlib'
import { forwardRef } from "react"

interface ShadesProps extends THREE.Mesh { }

type GLTFResult = GLTF & {
  nodes: {
    model: THREE.Mesh
  }
  materials: {
    model: THREE.MeshStandardMaterial
  }
}

export const Shades = forwardRef<THREE.Mesh, ShadesProps>(function Shades(props, ref) {
  const { nodes } = useGLTF('/shades-compressed.glb') as any as GLTFResult

  //  moves the geometry so its center of bounding box is at the local origin.
  nodes.model.geometry.center()

  return (
    <group {...props} dispose={null}>
      <mesh
        ref={ref}
        castShadow
        receiveShadow
        geometry={nodes.model.geometry}
        material={props.material}
      />
    </group>
  )
})

useGLTF.preload('/shades-compressed.glb')


// Custom shader material for the animated model
interface AnimatedModelProps {
  modelPosition: THREE.Vector3Like
  modelScale: number;
}

function AnimatedModel({ modelPosition, modelScale }: AnimatedModelProps) {
  const meshRef = useRef<THREE.Mesh>(null)

  const { color1, color2, color3, color4, speed, size } = useControls('Model Shader', {
    color1: { value: '#030303' },
    color2: { value: '#f2f2f2' },
    color3: { value: '#b0b0b0' },
    color4: { value: '#444444' },
    speed: { value: 1.0 },
    size: { value: 10.0, min: 1.0, max: 50.0, step: 0.1 }
  })

  const shaderMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor1: { value: new THREE.Color(color1) },
        uColor2: { value: new THREE.Color(color2) },
        uColor3: { value: new THREE.Color(color3) },
        uColor4: { value: new THREE.Color(color4) },
        uSpeed: { value: speed },
        uSize: { value: size },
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
      uniform float uSpeed;
      uniform float uSize;
      uniform vec3 uColor1;
      uniform vec3 uColor2;
      uniform vec3 uColor3;
      uniform vec3 uColor4;
      varying vec2 vUv;

      float random(vec2 st) {
        return fract(sin(dot(st.xy, vec2(12.9898,78.233))) * 43758.5453123);
      }

      float wave(vec2 st, float freq, float amp, float speed) {
        return sin(st.x * freq + uTime * speed * uSpeed) * amp;
      }

      void main() {
        vec2 st = vUv * uSize;
        float horizontal = wave(st, 4.0, 0.25, 1.0);
        float diagonal   = wave(st + vec2(1.0), 2.0, 0.25, 1.5);
        float radial     = sin(length(st - 0.5 * uSize) * 12.0 - uTime * 2.0 * uSpeed) * 0.2;

        float mixFactor = (horizontal + diagonal + radial) * 0.5 + 0.5;

        vec3 color = mix(uColor1, uColor2, mixFactor);
        color = mix(color, uColor3, smoothstep(0.2, 0.8, mixFactor));
        color = mix(color, uColor4, smoothstep(0.5, 1.0, mixFactor));

        gl_FragColor = vec4(color, 1.0);
      }
      `,
    })
  }, [
    color1,
    color2,
    color3,
    color4,
    speed,
    size
  ])

  useFrame((state) => {
    if (meshRef.current) {
      shaderMaterial.uniforms.uTime.value = state.clock.elapsedTime

      // Make the model follow the cursor
      const { mouse } = state
      // const lerpFactor = 0.1
      // const lerpFactor = 0.05
      const lerpFactor = 0.005
      const mouseFactor = 4
      // Smoothly interpolate (lerp) the model's position towards the mouse
      meshRef.current.position.x += ((mouse.x * mouseFactor) - meshRef.current.position.x) * lerpFactor
      meshRef.current.position.y += ((mouse.y * mouseFactor) - meshRef.current.position.y) * lerpFactor
      // Rotate the model based on mouse movement
      meshRef.current.rotation.x += ((mouse.y * Math.PI) - meshRef.current.rotation.x) * lerpFactor
      meshRef.current.rotation.y += ((mouse.x * Math.PI) - meshRef.current.rotation.y) * lerpFactor

      meshRef.current.rotation.z -= state.clock.elapsedTime * 0.0001
    }
  })

  return (
    <Shades
      // GlassBox
      ref={meshRef}
      position={[modelPosition.x, modelPosition.y, modelPosition.z]}
      material={shaderMaterial}
      // scale={0.01}
      scale={modelScale}
    />
  )

  // return (
  //   <mesh ref={meshRef}
  //     position={[modelPosition.x, modelPosition.y, modelPosition.z]}
  //     material={shaderMaterial}
  //   >
  //     <boxGeometry args={[5, 5, 5]} />
  //     {/* <meshStandardMaterial color="red" color="#f2f2f2" /> */}
  //   </mesh>
  // )
}

interface RefractionCylindersProps {
  glassRotation: number
  glassPosition: THREE.Vector3Like

}
function RefractionCylinders({ glassRotation, glassPosition }: RefractionCylindersProps) {
  const glassColumnsRefs = useRef<(THREE.Mesh | null)[]>([]);

  // Leva controls for MeshTransmissionMaterial
  const {
    enabled,
    transmissionSamplerEnabled,
    ...transmissionMaterialControls
  } = useControls("Glass", {
    enabled: { value: true },
    thickness: { value: 0.4, min: 0, max: 10, step: 0.1 },
    roughness: { value: 0.35, min: 0, max: 1 },
    specularIntensity: { value: 0.0, min: 0, max: 1, step: 0.01 },
    anisotropicBlur: { value: 15.0, min: 0, max: 300 },
    ior: { value: 1.31, min: 1, max: 2.5 },
    reflectivity: { value: 0.5, min: 0, max: 1 },
    chromaticAberration: { value: 0.03, min: 0, max: 1, step: 0.01 },
    resolution: { value: 32, min: 8, max: 256, step: 1 },
    transmission: { value: 1, min: 0, max: 1, step: 0.01 },
    distortion: { value: 0, min: 0, max: 1, step: 0.01 },
    distortionScale: { value: 1, min: 0, max: 2 },
    temporalDistortion: { value: 1, min: 1, max: 8, step: 1 },
    transmissionSamplerEnabled: { value: true },
    samples: { value: 6, min: 0, max: 100, step: 1 },
  });

  const {
    count: cylinderCount,
    radius: cylinderRadius,
    height: cylinderHeight,
    subdivision,
  } = useControls("Cylinder", {
    count: { value: 64, min: 1, max: 128, step: 1 },
    radius: { value: 0.3, min: 0.1, max: 5, step: 0.01 },
    height: { value: 12, min: 1, max: 100, step: 1 },
    subdivision: { value: 40, min: 3, max: 128, step: 1 },
  });

  return (
    <group rotation={[0, 0, glassRotation]}>
      {Array.from({ length: cylinderCount }).map((_, i) => (
        <mesh
          key={i}
          position={
            [
              ((i - cylinderCount / 2) * (2 * cylinderRadius)),
              glassPosition.y,
              glassPosition.z,
            ]
          }
          ref={(el) => (glassColumnsRefs.current[i] = el)}
        >
          <cylinderGeometry args={[cylinderRadius, cylinderRadius, cylinderHeight,
            subdivision, 1
          ]} />
          {enabled && (
            <MeshTransmissionMaterial
              transmissionSampler={transmissionSamplerEnabled}
              {...transmissionMaterialControls}

            />
          )}
        </mesh>
      ))}
    </group>
  );
}


export default function RefractionGlassEffect() {
  const {
    backgroundEnabled,
    background,
    glassRotation,
    cameraZ,
    modelPosition,
    modelScale,
    glassPosition,
  } = useControls("Scene", {
    backgroundEnabled: { value: true },
    background: { value: "#020202" },
    modelPosition: {
      value: {
        x: 0,
        y: 0,
        z: -9,
      },
      step: 1
    },
    modelScale: {
      value: 12,
      // value: 5,
      min: 1,
      max: 50,
      step: 1
    },
    glassPosition: {
      value: {
        x: 0,
        y: 0,
        z: 0
      },
      step: 1
    },
    glassRotation: {
      value: 0,
      min: -Math.PI,
      max: Math.PI,
      step: 0.01
    },
    cameraZ: { value: 16, step: 1 },
  });

  const { postProcessingEnabled, adjustementEnabled, ...values } = useControls("Post Processing", {
    postProcessingEnabled: { value: false },
    'Adjustements': folder({
      adjustementEnabled: { value: false },
      brightness: { value: 0, min: -1, max: 1, step: 0.01 },
      contrast: { value: 0, min: -1, max: 1, step: 0.01 },
      hue: { value: 0, min: -1, max: 1, step: 0.01 },
      saturation: { value: 0, min: -1, max: 1, step: 0.01 },
      noise: { value: 0.1, min: 0, max: 1, step: 0.01 },
    })
  })
  const contrastValues = {
    brightness: values.brightness,
    contrast: values.contrast,
  }
  const hueValues = {
    hue: values.hue,
    saturation: values.saturation,
  }
  const noiseValues = {
    noise: values.noise,
  }

  return (
    <div className="w-screen h-screen bg-white"
      style={{
        height: '100vh',
      }}
    >
      <Canvas
        // className="w-screen h-screen"
        gl={{
          antialias: true,
          //  alpha: false
        }}
      // dpr={1}
      >
        <PerspectiveCamera makeDefault
          position={[0, 0, cameraZ]}
          fov={35}
        />
        {backgroundEnabled && <color attach="background" args={[background]} />}
        {/* <ambientLight intensity={0.4} />
        <directionalLight position={[10, 10, 5]} intensity={1} />
        <pointLight position={[-5, 5, 5]} intensity={0.8} /> */}
        <ambientLight intensity={0.2} />
        <pointLight position={[0, 0, -8]} intensity={1} />
        <directionalLight
          position={[-10, 0, 0]}
          target-position={[0, 0, -9]}
          intensity={1}
        />


        <AnimatedModel
          modelPosition={modelPosition}
          modelScale={modelScale}
        />
        <RefractionCylinders
          glassRotation={glassRotation}
          glassPosition={glassPosition}
        />

        {/* <OrbitControls /> */}
        <Stats />
        <EffectComposer
          enabled={postProcessingEnabled}
        >
          {
            adjustementEnabled ? <>
              <BrightnessContrast {...contrastValues} />
              <HueSaturation {...hueValues} />
            </>
              : <></>
          }
          {noiseValues.noise > 0 ? <Noise {...noiseValues} /> : <></>}
        </EffectComposer>
      </Canvas>
    </div>
  )
}
