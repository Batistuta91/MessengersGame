import * as W from 'three/webgpu';
import * as TSL from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';
window.THREE = Object.assign({}, W, { TSL, GLTFLoader, BufferGeometryUtils: BGU });
