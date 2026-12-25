import { useMemo } from 'react'
import { flagSpots } from '../map/terrain.js'

export function useFlags(roles) {
  return useMemo(() => {
    if (!roles) return []
    const spots = flagSpots(roles)
    return roles.map((role) => ({ slug: role.slug, name: role.name, ...spots[role.slug] }))
  }, [roles])
}
