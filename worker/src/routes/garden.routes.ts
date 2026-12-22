import { Router } from 'express'
import { GardenError } from '../../../shared/garden.ts'
import { db } from '../config/db'
import { requireAuth } from '../middleware/auth'
import { GardenStore } from '../models/garden.model'
import { gardenAction } from '../services/garden.service'

const store = new GardenStore(db)
export const gardenRoutes = Router()

gardenRoutes.post('/', requireAuth, async (req, res) => {
  try {
    res.json(await gardenAction(store, res.locals.user.id, req.body))
  } catch (error) {
    if (!(error instanceof GardenError)) throw error
    const conflict = ['ALREADY_OWNED', 'LOW_BALANCE', 'PRICE_CHANGED', 'REOPEN'].includes(error.message)
    res.status(conflict ? 409 : 400).json({ code: error.message, error: 'Garden action rejected' })
  }
})
