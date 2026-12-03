import { db } from '../models/db.js'

// Reset wipes all data, so it is disabled unless explicitly enabled for demos.
export function resetAll(req, res) {
  if (process.env.ALLOW_DEMO_RESET !== 'true') {
    return res.status(403).json({ success: false, error: 'Reset is disabled on this server' })
  }
  try {
    const data = db.reset()
    res.json({
      success: true,
      message: 'Database reset to initial demo state successfully',
      data
    })
  } catch (error) {
    res.status(500).json({ success: false, error: error.message })
  }
}
