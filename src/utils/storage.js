import { createSampleState } from "../data/sampleData.js"

const STORAGE_KEY = "stockpilot.v1"

export function loadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createSampleState()
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed?.products) || !Array.isArray(parsed?.categories) || !Array.isArray(parsed?.movements) || !parsed?.settings) {
      return createSampleState()
    }
    return parsed
  } catch {
    return createSampleState()
  }
}

export function saveLocalState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    return ""
  } catch {
    return "This browser could not save your inventory. The changes are on screen until you refresh."
  }
}
