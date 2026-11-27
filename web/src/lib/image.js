export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read that image."));
    img.src = src;
  });
}

const DISPLAY = { Autistic: "Autistic", Non_Autistic: "Non-autistic" };
export const displayName = (name) => DISPLAY[name] || name.replace(/_/g, " ");
export const pct = (x, digits = 1) => `${(x * 100).toFixed(digits)}%`;
