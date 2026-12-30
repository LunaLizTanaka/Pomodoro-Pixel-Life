import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { ParsedGeom } from './geom';

export class GeomPreview {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private mesh: THREE.Mesh;
  private observer: ResizeObserver;
  private frame = 0;

  constructor(canvas: HTMLCanvasElement, data: ParsedGeom) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setClearColor(0xf4edf2, 1);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf4edf2);
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.01, 1000);
    this.camera.position.set(0, 1.3, 3.2);

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8f7b8d, 2.0));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(3, 5, 4);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.9);
    fill.position.set(-4, 1, -3);
    this.scene.add(fill);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    if (data.normals) geometry.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
    if (data.uvs) geometry.setAttribute('uv', new THREE.BufferAttribute(data.uvs, 2));
    geometry.setIndex(new THREE.BufferAttribute(data.indices, 1));
    if (!data.normals) geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();

    const material = new THREE.MeshStandardMaterial({
      color: 0xc7a6bd,
      roughness: 0.78,
      metalness: 0.02,
      side: THREE.DoubleSide
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.scene.add(this.mesh);

    const box = geometry.boundingBox;
    const center = box?.getCenter(new THREE.Vector3()) ?? new THREE.Vector3();
    const size = box?.getSize(new THREE.Vector3()) ?? new THREE.Vector3(1, 1, 1);
    this.mesh.position.sub(center);
    const maxDimension = Math.max(size.x, size.y, size.z, 0.1);
    const distance = maxDimension * 2.6;
    this.camera.position.set(distance * 0.85, distance * 0.55, distance);
    this.camera.near = Math.max(0.001, distance / 1000);
    this.camera.far = distance * 100;
    this.camera.updateProjectionMatrix();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(0, 0, 0);
    this.controls.minDistance = maxDimension * 0.35;
    this.controls.maxDistance = maxDimension * 12;
    this.controls.update();

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas.parentElement ?? canvas);
    this.resize();
    this.animate();
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.controls.dispose();
    this.mesh.geometry.dispose();
    const material = this.mesh.material;
    if (Array.isArray(material)) material.forEach(item => item.dispose());
    else material.dispose();
    this.renderer.dispose();
  }

  private resize(): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  private animate = (): void => {
    this.frame = requestAnimationFrame(this.animate);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };
}
