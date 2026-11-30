// Vite inlines a file's text with the ?raw suffix (used for CHANGELOG.md).
declare module '*?raw' {
  const text: string
  export default text
}
