/**
 * Reads VTOP's text captcha in the browser. Same method and weights as the
 * API's solver (`src/app/api/login/solveCaptcha.ts` in amazecc-api).
 */
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const WIDTH = 200;

export interface CaptchaWeights {
  weights: number[][];
  biases: number[];
}

/** `pixels` is RGBA for the 200x40 image. */
export function readCaptcha(pixels: ArrayLike<number>, { weights, biases }: CaptchaWeights): string {
  const saturation: number[] = [];
  for (let i = 0; i < pixels.length; i += 4) {
    const max = Math.max(pixels[i], pixels[i + 1], pixels[i + 2]);
    const min = Math.min(pixels[i], pixels[i + 1], pixels[i + 2]);
    saturation.push(max === 0 ? 0 : Math.round(((max - min) * 255) / max));
  }

  let answer = "";
  for (let k = 0; k < 6; k++) {
    const block: number[] = [];
    for (let y = 8 + 5 * (k % 2); y < 35 - 5 * ((k + 1) % 2); y++) {
      for (let x = (k + 1) * 25 + 2; x < (k + 2) * 25 + 1; x++) block.push(saturation[y * WIDTH + x] ?? 0);
    }
    const average = block.reduce((sum, value) => sum + value, 0) / block.length;
    const scores = [...biases];
    block.forEach((value, i) => {
      if (value > average) weights[i]?.forEach((weight, j) => (scores[j] += weight));
    });
    answer += LETTERS[scores.indexOf(Math.max(...scores))];
  }
  return answer;
}

export async function solveCaptcha(dataUrl: string): Promise<string> {
  const { default: weights } = await import("./captchaWeights.json");
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  return readCaptcha(context.getImageData(0, 0, canvas.width, canvas.height).data, weights);
}
