import * as THREE from "three";
import {
  GlassConfig,
  CylinderConfig,
  CubeShaderConfig,
  CubeInteractionConfig,
  SceneConfig,
  PostProcessingConfig,
} from "./R3FScene"; // adjust path

export const defaultGlassConfig: GlassConfig = {
  animateDistortion: true,
  samples: 32,
  mobileSamples: 8,
  resolution: 512,
};

export const defaultCylinderConfig: CylinderConfig = {
  radius: 0.5,
  height: 2,
  count: 5,
  subdivisions: 16,
};

export const defaultCubeShaderConfig: CubeShaderConfig = {
  speed: 1.0,
  size: 1.0,
  color1: new THREE.Color(0xff0000),
  color2: new THREE.Color(0x00ff00),
  color3: new THREE.Color(0x0000ff),
  color4: new THREE.Color(0xffff00),
};

export const defaultCubeInteraction: CubeInteractionConfig = {
  enabled: true,
  rotationInfluence: 0.5,
};

export const defaultSceneConfig: SceneConfig = {
  cubeY: 0,
  cubeZ: 0,
  cameraZ: 10,
  backgroundEnabled: true,
  backgroundColor: new THREE.Color(0x111111),
  monitorPerf: false,
  dpr: 1,
  glassZ: 0,
  glassRotation: 0,
};

export const defaultPostProcessing: PostProcessingConfig = {
  enabled: true,
  invertDither: false,
  colorThreshold: 256,
  matrixSize: 4,
  ditherScale: 1,
  useColor: true,
};

// Complete default config
export const defaultR3FConfig = {
  scene: defaultSceneConfig,
  glass: defaultGlassConfig,
  cylinder: defaultCylinderConfig,
  cubeShader: defaultCubeShaderConfig,
  cubeInteraction: defaultCubeInteraction,
  postProcessing: {
    dithering: defaultPostProcessing,
    enabled: true,
    invertDither: false,
  },
};
