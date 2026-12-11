const files = import.meta.glob("../../assets/sprites/*.png", { eager: true, import: "default" })
export function sprite(name) {
  return files[`../../assets/sprites/${name}.png`]
}
