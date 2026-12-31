import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { Address, Params } from '@/ui/kit/address'

/**
 * Which page stands at which address. A page is the default export of its file and receives what is
 * filled into its address as properties: the page at '/job/:id' is a component of { id: string }.
 *
 * Every page is loaded when somebody first goes there, so a House never waits for the world.
 */
export const PAGES: { readonly [A in Address]: LazyExoticComponent<ComponentType<Params<A>>> } = {
  '/': lazy(() => import('./routes/front')),
  '/play': lazy(() => import('./routes/play')),
  '/jobs': lazy(() => import('@/ui/player/Jobs')),
  '/job/:id': lazy(() => import('@/ui/player/Job')),
  '/q/:code': lazy(() => import('@/ui/player/JobLink')),
  '/apply/:application': lazy(() => import('@/ui/player/Apply')),
  '/me': lazy(() => import('@/ui/player/Me')),
  '/me/:part': lazy(() => import('@/ui/player/Me')),
  '/house': lazy(() => import('@/ui/house/House')),
  '/house/:part': lazy(() => import('@/ui/house/House')),
  '/house/job/:id': lazy(() => import('@/ui/house/HouseJob')),
  '/house/job/:id/:application': lazy(() => import('@/ui/house/ReadApplication')),
  '/observatory': lazy(() => import('@/ui/observatory/Observatory')),
  '/observatory/:part': lazy(() => import('@/ui/observatory/Observatory')),
}
