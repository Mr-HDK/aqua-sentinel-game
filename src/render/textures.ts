import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

function textureFromCanvas(size: number, draw: (context: CanvasRenderingContext2D, size: number) => void): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas textures are not supported by this browser.");
  draw(context, size);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function seededNoise(x: number, y: number): number {
  const value = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

export const grassTexture = (): CanvasTexture => textureFromCanvas(256, (context, size) => {
  context.fillStyle = "#496d3e";
  context.fillRect(0, 0, size, size);
  for (let index = 0; index < 5000; index += 1) {
    const x = seededNoise(index, 1) * size;
    const y = seededNoise(index, 2) * size;
    const light = Math.floor(48 + seededNoise(index, 3) * 38);
    context.fillStyle = `rgba(${42 + light / 3},${75 + light},${38 + light / 4},.35)`;
    context.fillRect(x, y, 1, 2 + seededNoise(index, 4) * 3);
  }
});

export const soilTexture = (): CanvasTexture => textureFromCanvas(256, (context, size) => {
  context.fillStyle = "#604b35";
  context.fillRect(0, 0, size, size);
  for (let index = 0; index < 1700; index += 1) {
    const x = seededNoise(index, 5) * size;
    const y = seededNoise(index, 6) * size;
    const radius = 1 + seededNoise(index, 7) * 3;
    context.fillStyle = seededNoise(index, 8) > .5 ? "rgba(42,27,18,.28)" : "rgba(172,132,74,.18)";
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }
});

export const pavingTexture = (): CanvasTexture => textureFromCanvas(256, (context, size) => {
  context.fillStyle = "#69736f";
  context.fillRect(0, 0, size, size);
  context.strokeStyle = "rgba(28,42,39,.45)";
  context.lineWidth = 2;
  const cell = 32;
  for (let y = 0; y <= size; y += cell) {
    context.beginPath(); context.moveTo(0, y); context.lineTo(size, y); context.stroke();
  }
  for (let x = 0; x <= size; x += cell) {
    context.beginPath(); context.moveTo(x, 0); context.lineTo(x, size); context.stroke();
  }
  for (let index = 0; index < 280; index += 1) {
    context.fillStyle = "rgba(255,255,255,.06)";
    context.fillRect(seededNoise(index, 9) * size, seededNoise(index, 10) * size, 2, 2);
  }
});

export const roadTexture = (): CanvasTexture => textureFromCanvas(256, (context, size) => {
  context.fillStyle = "#384341";
  context.fillRect(0, 0, size, size);
  for (let index = 0; index < 1800; index += 1) {
    const shade = 40 + Math.floor(seededNoise(index, 11) * 55);
    context.fillStyle = `rgba(${shade},${shade + 5},${shade + 4},.16)`;
    context.fillRect(seededNoise(index, 12) * size, seededNoise(index, 13) * size, 1.5, 1.5);
  }
  context.strokeStyle = "rgba(238,202,98,.5)";
  context.lineWidth = 4;
  context.setLineDash([18, 14]);
  context.beginPath(); context.moveTo(size / 2, 0); context.lineTo(size / 2, size); context.stroke();
});

export const waterNormalTexture = (): CanvasTexture => textureFromCanvas(256, (context, size) => {
  context.fillStyle = "#7f7fff";
  context.fillRect(0, 0, size, size);
  context.strokeStyle = "rgba(120,160,255,.34)";
  for (let row = 0; row < 28; row += 1) {
    context.beginPath();
    for (let x = 0; x < size; x += 4) {
      const y = row * 10 + Math.sin(x * .08 + row) * 4;
      if (x === 0) context.moveTo(x, y); else context.lineTo(x, y);
    }
    context.stroke();
  }
});

export function labelTexture(title: string, subtitle: string, accent = "#63e1ce"): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 180;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas labels are not supported.");
  context.fillStyle = "rgba(4,16,14,.88)";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = accent;
  context.fillRect(0, 0, 9, canvas.height);
  context.fillStyle = "#eef8f4";
  context.font = "700 48px Arial";
  context.fillText(title.toUpperCase(), 40, 78);
  context.fillStyle = "#9bb7ae";
  context.font = "500 25px Arial";
  context.fillText(subtitle, 40, 126);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
