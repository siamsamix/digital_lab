// Zoom commands from the toolbar and the keyboard. The workspace handles them, because it knows what is on screen.
export const ZOOM_EVENT = 'lab-zoom'
export const MIN_ZOOM = 0.4
export const MAX_ZOOM = 4
/** 1.25 zooms in, 0.8 zooms out, 0 goes back to fitting the window. */
export const zoomBy = (factor: number) => window.dispatchEvent(new CustomEvent(ZOOM_EVENT, { detail: factor }))
