import { describe, expect, it } from 'vitest'
import { ADDRESSES, href, readAddress } from '@/ui/kit/address'

describe('addresses', () => {
  it('reads back what it wrote, whatever stands in a name', () => {
    const odd = 'Café du Lac / 50 % #1 ?'
    expect(readAddress(href('/job/:id', { id: odd }))).toMatchObject({ address: '/job/:id', params: { id: odd } })
    expect(readAddress(href('/house/job/:id/:application', { id: odd, application: 'a-1' }))).toMatchObject({ address: '/house/job/:id/:application', params: { id: odd, application: 'a-1' } })
    expect(readAddress(href('/observatory'))).toMatchObject({ address: '/observatory', params: {} })
  })

  it('knows every address it lists', () => {
    for (const address of ADDRESSES) expect(readAddress(`#${address.replace(/:(\w+)/g, 'some-$1')}`).address).toBe(address)
  })

  it('opens the front door when nothing stands behind the #, and forgives a slash at the end', () => {
    for (const hash of ['', '#', '#/', '#//']) expect(readAddress(hash).address).toBe('/')
    expect(readAddress('#/jobs/')).toMatchObject({ address: '/jobs', path: '/jobs' })
  })

  it('says so when there is no page, and when a link was cut in the middle of a letter', () => {
    for (const hash of ['#/nowhere', '#/jobs/3', '#/job/', '#/apply/%E0%A4%A', '#jobs']) expect(readAddress(hash).address, hash).toBeNull()
  })
})
