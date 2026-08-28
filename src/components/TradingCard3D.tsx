"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { buildCardMesh, createCardCamera, createCardLights } from "./vault/cardMesh";

type TradingCard3DProps = {
  className?: string;
  scrollDriven?: boolean;
  /** Textura da frente. Por omissão usa a imagem local. */
  frontSrc?: string;
  /** Textura do verso. Por omissão usa a imagem local. */
  backSrc?: string;
  /** Quando definido (radianos), comanda a rotação Y em vez do scroll global.
   *  É isto que permite ao rail do vault controlar a carta. */
  rotationY?: number | null;
};

export default function TradingCard3D({
  className = "",
  scrollDriven = true,
  frontSrc = "/cards/prestianni-front.png",
  backSrc = "/cards/prestianni-back.png",
  rotationY = null,
}: TradingCard3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  // rotação externa lida no loop sem remontar a cena
  const externalRotation = useRef<number | null>(rotationY);
  externalRotation.current = rotationY;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scene = new THREE.Scene();
    const camera = createCardCamera(1);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
      premultipliedAlpha: true,
    });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.className = "three-card-canvas";
    renderer.domElement.setAttribute(
      "aria-label",
      "Carta tridimensional de Gianluca Prestianni. Arrasta para a rodar.",
    );
    renderer.domElement.setAttribute("role", "img");
    host.appendChild(renderer.domElement);

    const card = new THREE.Group();
    scene.add(card);

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    const cardMesh = buildCardMesh({ loader, maxAnisotropy, frontSrc, backSrc });
    card.add(cardMesh.group);

    const { key: keyLight } = createCardLights(scene);

    let width = 1;
    let height = 1;
    const resize = () => {
      const bounds = host.getBoundingClientRect();
      width = Math.max(1, bounds.width);
      height = Math.max(1, bounds.height);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();

      const portraitScale = Math.min(1.12, Math.max(0.78, width / 620));
      card.scale.setScalar(portraitScale);
      camera.position.z = width < 620 ? 8.8 : 8.2;
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    resize();

    let dragging = false;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let manualRotationY = 0;
    let manualRotationX = -0.035;
    let dragVelocityY = 0;
    let hoverX = 0;
    let hoverY = 0;
    let lastInteractionAt = 0;

    const onPointerDown = (event: PointerEvent) => {
      dragging = true;
      lastPointerX = event.clientX;
      lastPointerY = event.clientY;
      dragVelocityY = 0;
      lastInteractionAt = performance.now();
      renderer.domElement.setPointerCapture(event.pointerId);
      renderer.domElement.classList.add("is-dragging");
    };

    const onPointerMove = (event: PointerEvent) => {
      const bounds = renderer.domElement.getBoundingClientRect();
      hoverX = ((event.clientX - bounds.left) / Math.max(bounds.width, 1) - 0.5) * 2;
      hoverY = ((event.clientY - bounds.top) / Math.max(bounds.height, 1) - 0.5) * 2;

      if (!dragging) return;
      const deltaX = event.clientX - lastPointerX;
      const deltaY = event.clientY - lastPointerY;
      manualRotationY += deltaX * 0.011;
      manualRotationX = THREE.MathUtils.clamp(manualRotationX + deltaY * 0.006, -0.42, 0.42);
      dragVelocityY = deltaX * 0.0018;
      lastPointerX = event.clientX;
      lastPointerY = event.clientY;
      lastInteractionAt = performance.now();
    };

    const releasePointer = (event: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      lastInteractionAt = performance.now();
      renderer.domElement.classList.remove("is-dragging");
      if (renderer.domElement.hasPointerCapture(event.pointerId)) {
        renderer.domElement.releasePointerCapture(event.pointerId);
      }
    };

    const onPointerLeave = () => {
      if (!dragging) {
        hoverX = 0;
        hoverY = 0;
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", releasePointer);
    renderer.domElement.addEventListener("pointercancel", releasePointer);
    renderer.domElement.addEventListener("pointerleave", onPointerLeave);

    const clock = new THREE.Clock();
    let animationFrame = 0;
    let smoothedScrollRotation = 0;

    const animate = () => {
      const elapsed = clock.getElapsedTime();

      // rotação base: externa (rail do vault) tem prioridade sobre o scroll global
      let baseRotation: number;
      if (externalRotation.current !== null) {
        baseRotation = externalRotation.current;
      } else {
        const scrollRange = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const scrollProgress = THREE.MathUtils.clamp(window.scrollY / scrollRange, 0, 1);
        baseRotation = scrollDriven ? scrollProgress * Math.PI * 2 : 0;
      }
      smoothedScrollRotation = THREE.MathUtils.lerp(smoothedScrollRotation, baseRotation, 0.07);

      if (!dragging) {
        manualRotationY += dragVelocityY;
        dragVelocityY *= 0.93;
      }

      const inactiveFor = performance.now() - lastInteractionAt;
      const idleSpin =
        externalRotation.current === null && !scrollDriven && inactiveFor > 1200 && !reducedMotion;
      // giro lento e contemplativo quando a peça está parada
      const idleRotation = idleSpin ? elapsed * 0.09 : 0;
      const hoverRotationY = dragging ? 0 : hoverX * 0.075;
      const targetY = smoothedScrollRotation + manualRotationY + idleRotation + hoverRotationY;
      const targetX = manualRotationX - (dragging ? 0 : hoverY * 0.055);

      card.rotation.y = THREE.MathUtils.lerp(card.rotation.y, targetY, dragging ? 0.34 : 0.095);
      card.rotation.x = THREE.MathUtils.lerp(card.rotation.x, targetX, 0.09);
      card.rotation.z = THREE.MathUtils.lerp(card.rotation.z, dragging ? 0 : -hoverX * 0.012, 0.07);
      card.position.y = reducedMotion ? 0 : Math.sin(elapsed * 0.72) * 0.055;

      keyLight.position.x = 4.8 + hoverX * 1.4;
      keyLight.position.y = 6.2 - hoverY * 1.1;

      renderer.render(scene, camera);
      animationFrame = window.requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", releasePointer);
      renderer.domElement.removeEventListener("pointercancel", releasePointer);
      renderer.domElement.removeEventListener("pointerleave", onPointerLeave);
      cardMesh.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [scrollDriven, frontSrc, backSrc]);

  return <div ref={hostRef} className={`three-card-host ${className}`} />;
}
