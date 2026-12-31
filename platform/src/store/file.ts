/** A file ready to be saved with `saveFile` of ui/kit/take.tsx. Nothing is saved by itself: the person presses a button. */
export interface SavedFile {
  name: string
  type: 'application/json' | 'application/octet-stream'
  content: string | Uint8Array<ArrayBuffer>
}
